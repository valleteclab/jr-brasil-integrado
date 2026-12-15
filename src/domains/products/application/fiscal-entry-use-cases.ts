import { createHash } from "node:crypto";
import type { FinalidadeEntrada, Prisma, RegimeTributario, TipoTributo } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { TenantScope } from "@/lib/auth/dev-session";
import { scopedByTenantCompany, scopedByTenantCompanyAmbiente } from "@/lib/auth/dev-session";
import { createAuditLog } from "@/lib/audit/audit-service";
import { publishRealtime } from "@/lib/realtime/broker";
import { notificarChegadaPecas } from "@/domains/service-order/application/service-order-use-cases";
import { parseNfeXml } from "@/domains/products/xml/nfe-server-parser";
import type { ParsedNfeItem } from "@/domains/products/xml/nfe-server-parser";
import { callOpenRouter } from "@/domains/ai/openrouter-service";
import { cfopIndicaSt, isSubstituicaoTributaria } from "@/domains/fiscal/cfop";
import { grupoMonofasicoDoNcm } from "@/domains/fiscal/simples/monofasico-ncm";
import { avaliarMatchPorSku } from "./match-produto-regras";
import { cfopVendaPadrao, creditoPorFinalidade, finalidadeEhInsumo, finalidadeMovimentaEstoque, isFinalidadeEntrada, notaEhDevolucao, resolveCfopEntrada } from "@/domains/fiscal/finalidade-entrada";
import { loadFinalidadeRules, resolveFinalidadeForItem } from "@/domains/fiscal/application/finalidade-regra-use-cases";
import { sugerirClassificacaoEntrada } from "@/domains/finance/application/classificacao-use-cases";
import { sugerirCategoriasEntrada } from "./ai-enrichment-use-cases";
import { criarGeradorSkuAutomatico } from "./product-use-cases";
import { mesmaPosicaoNcm, sugestaoVinculoPlausivel } from "./vinculo-divergente";
import { depositoDaEntrada, transferirEstoqueDoItem } from "./estoque-ajuste";
import { lancarCompraNoCartao } from "@/domains/finance/application/fatura-cartao-use-cases";

const FISCAL_TRANSACTION_OPTIONS = {
  maxWait: 10000,
  timeout: 30000
};

// Importação e processamento de NF-e percorrem TODOS os itens da nota dentro de uma transação
// (classificação, produtos, estoque, impostos). Notas com muitos itens passam dos 30s padrão —
// timeout maior evita "Transaction already closed". As demais operações fiscais seguem em 30s.
const FISCAL_BATCH_TRANSACTION_OPTIONS = {
  maxWait: 15000,
  timeout: 120000
};

function nfeChecksum(xmlText: string) {
  return createHash("sha256").update(xmlText).digest("hex");
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" }).format(value);
}

type FiscalEntryDraftSource = {
  id: string;
  numero: string | null;
  serie: string | null;
  modelo: string | null;
  chaveAcesso: string | null;
  cfopPrincipal: string | null;
  emitidaEm: Date | null;
  recebidaEm: Date | null;
  status: string;
  totalProdutos: Prisma.Decimal;
  totalNota: Prisma.Decimal;
  valorFrete: Prisma.Decimal;
  valorSeguro: Prisma.Decimal;
  valorDesconto: Prisma.Decimal;
  outrasDespesas: Prisma.Decimal;
  informacoesComplementares?: string | null;
  fornecedor: {
    documento: string;
    razaoSocial: string;
  } | null;
  xmlImportacao: {
    xmlOriginal: string | null;
  } | null;
  parcelas?: Array<{
    numero: string;
    vencimento: Date;
    valor: Prisma.Decimal;
    formaPagamento: string | null;
    origem: string;
  }>;
  itens: Array<{
    id: string;
    produtoId: string | null;
    codigoFornecedor: string;
    descricaoFornecedor: string;
    gtin: string | null;
    ncm: string | null;
    cest: string | null;
    cfop: string | null;
    unidade: string;
    quantidade: Prisma.Decimal;
    valorUnitario: Prisma.Decimal;
    valorTotal: Prisma.Decimal;
    fatorConversao: Prisma.Decimal;
    unidadeVenda: string | null;
    precoVendaDefinido: Prisma.Decimal | null;
    precoVendaPrazoDefinido: Prisma.Decimal | null;
    precoMinimoDefinido: Prisma.Decimal | null;
    marcaDefinida: string | null;
    confiancaVinculo: Prisma.Decimal | null;
    revisarVinculo: boolean;
    finalidade: FinalidadeEntrada | null;
    finalidadeOrigem: string | null;
    cfopEntradaDerivado: string | null;
    movimentaEstoque: boolean;
    impostos?: Array<{
      tributo: TipoTributo;
      cst: string | null;
      csosn: string | null;
      baseCalculo: Prisma.Decimal | null;
      aliquota: Prisma.Decimal | null;
      valor: Prisma.Decimal | null;
      aliquotaCredSn?: Prisma.Decimal | null;
      valorCredSn?: Prisma.Decimal | null;
    }>;
  }>;
};

type FiscalEntryInstallmentInput = {
  number?: string;
  dueDate?: string | null;
  value?: number;
  paymentMethod?: string | null;
  /** Conta financeira do cadastro (banco/caixa/cartão) por onde a parcela será paga. */
  contaBancariaId?: string | null;
  /** Parcela JÁ PAGA antes do lançamento (boleto quitado etc.): entra baixada no contas a pagar. */
  pago?: boolean;
  /** Data do pagamento quando pago=true (default: hoje). */
  pagoEm?: string | null;
};

function buildFiscalEntryDraft(entrada: FiscalEntryDraftSource) {
  let installments: Array<{ number: string; dueDate: string | null; value: number }> =
    entrada.parcelas?.map((parcela) => ({
      number: parcela.numero,
      dueDate: parcela.vencimento.toISOString(),
      value: Number(parcela.valor)
    })) ?? [];

  if (!installments.length && entrada.xmlImportacao?.xmlOriginal) {
    try {
      const parsed = parseNfeXml(entrada.xmlImportacao.xmlOriginal);
      installments = parsed.installments.map((installment, index) => ({
        number: installment.number || String(index + 1),
        dueDate: installment.dueDate?.toISOString() ?? null,
        value: installment.value
      }));
    } catch {
      installments = [];
    }
  }

  return {
    id: entrada.id,
    invoice: entrada.numero ?? undefined,
    supplier: entrada.fornecedor?.razaoSocial,
    accessKey: entrada.chaveAcesso ?? undefined,
    series: entrada.serie ?? undefined,
    model: entrada.modelo ?? undefined,
    issuedAt: entrada.emitidaEm?.toISOString() ?? null,
    supplierDocument: entrada.fornecedor?.documento,
    mainCfop: entrada.cfopPrincipal ?? undefined,
    totals: {
      products: Number(entrada.totalProdutos),
      invoice: Number(entrada.totalNota),
      freight: Number(entrada.valorFrete),
      insurance: Number(entrada.valorSeguro),
      discount: Number(entrada.valorDesconto),
      otherExpenses: Number(entrada.outrasDespesas)
    },
    installments,
    status: entrada.status,
    receivedAt: entrada.recebidaEm?.toISOString() ?? new Date().toISOString(),
    // Informações complementares do XML — aqui costuma vir o crédito de ICMS do Simples (LC 123).
    infCpl: entrada.informacoesComplementares ?? undefined,
    items: entrada.itens.map((item) => ({
      id: item.id,
      importedProduct: {
        id: item.produtoId ?? `entrada-${item.id}`,
        sku: item.codigoFornecedor.toUpperCase(),
        name: item.descricaoFornecedor,
        brand: item.marcaDefinida ?? "",
        category: "Importado XML",
        price: item.precoVendaDefinido ? formatCurrency(Number(item.precoVendaDefinido)) : "",
        availableStock: Number(item.quantidade),
        minimumStock: 1,
        status: Number(item.quantidade) > 0 ? "Em estoque" : "Zerado",
        ecommerceVisible: false,
        originalCode: item.codigoFornecedor,
        barcode: item.gtin || "",
        unit: item.unidade,
        type: "Peça",
        shortDescription: item.descricaoFornecedor,
        technicalDescription: `Importado da NF-e ${entrada.numero || ""}`.trim(),
        ncm: item.ncm || "",
        cest: item.cest || "",
        origin: "",
        cfopInState: item.cfop || "",
        cfopOutState: "",
        icmsCst: "",
        icmsRate: "",
        ipiCst: "",
        ipiRate: "",
        pisCst: "",
        pisRate: "",
        cofinsCst: "",
        cofinsRate: "",
        costValue: formatCurrency(Number(item.valorUnitario)),
        lastCost: formatCurrency(Number(item.valorUnitario)),
        minimumPrice: item.precoMinimoDefinido ? formatCurrency(Number(item.precoMinimoDefinido)) : "",
        maxDiscount: "10",
        warehouse: "Galpão LEM-1 · Estoque geral",
        location: "",
        reservedStock: "0",
        maxStock: String(Math.ceil(Math.max(Number(item.quantidade) * 2, 1))),
        allowNegativeStock: false,
        allowBackorder: false,
        supplier: entrada.fornecedor?.razaoSocial || "",
        supplierCode: item.codigoFornecedor,
        purchaseUnit: item.unidade,
        purchaseConversion: String(Number(item.fatorConversao ?? 1)),
        leadTime: "",
        minimumPurchase: "1",
        storeTitle: item.descricaoFornecedor,
        storeDescription: "",
        showPrice: false,
        showStock: false,
        allowOnlineSale: false,
        allowQuote: true,
        seoSlug: slugify(`${item.codigoFornecedor}-${item.descricaoFornecedor}`),
        applications: ""
      },
      matchedProductId: item.produtoId ?? undefined,
      action: item.produtoId ? "update" as const : "create" as const,
      confidence: Number(item.confiancaVinculo ?? 0),
      review: item.revisarVinculo,
      fatorConversao: Number(item.fatorConversao ?? 1),
      unidadeVenda: item.unidadeVenda ?? item.unidade,
      salePrice: item.precoVendaDefinido ? String(Number(item.precoVendaDefinido)).replace(".", ",") : "",
      salePriceTerm: item.precoVendaPrazoDefinido ? String(Number(item.precoVendaPrazoDefinido)).replace(".", ",") : "",
      minimumPrice: item.precoMinimoDefinido ? String(Number(item.precoMinimoDefinido)).replace(".", ",") : "",
      brand: item.marcaDefinida ?? "",
      finalidade: item.finalidade ?? undefined,
      finalidadeOrigem: item.finalidadeOrigem ?? undefined,
      cfopEntradaDerivado: item.cfopEntradaDerivado ?? undefined,
      movimentaEstoque: item.movimentaEstoque,
      // Impostos lidos do XML da NF-e (conferência da tributação que veio do fornecedor).
      impostos: (item.impostos ?? []).map((imp) => ({
        tributo: imp.tributo,
        cst: imp.cst,
        csosn: imp.csosn,
        base: Number(imp.baseCalculo ?? 0),
        aliquota: Number(imp.aliquota ?? 0),
        valor: Number(imp.valor ?? 0),
        // Crédito de ICMS de fornecedor do Simples (LC 123, art. 23).
        credSnAliquota: Number(imp.aliquotaCredSn ?? 0),
        credSnValor: Number(imp.valorCredSn ?? 0)
      }))
    }))
  };
}

function normalizeInstallments(input: FiscalEntryInstallmentInput[] | undefined, totalNota: number) {
  const installments = (input ?? [])
    .map((installment, index) => ({
      number: String(installment.number || index + 1),
      dueDate: installment.dueDate ? new Date(`${installment.dueDate.slice(0, 10)}T12:00:00.000Z`) : null,
      value: Number(installment.value ?? 0),
      paymentMethod: installment.paymentMethod?.trim() || null,
      contaBancariaId: installment.contaBancariaId?.trim() || null,
      pago: installment.pago === true,
      pagoEm: installment.pago === true
        ? (installment.pagoEm ? new Date(`${installment.pagoEm.slice(0, 10)}T12:00:00.000Z`) : new Date())
        : null,
      origin: installment.paymentMethod === "Conforme XML" ? "XML" : "MANUAL"
    }))
    .filter((installment) => installment.value > 0);

  if (!installments.length) {
    throw new Error("Informe ao menos uma parcela financeira antes de confirmar o lançamento.");
  }

  const invalidDueDate = installments.find((installment) => !installment.dueDate || Number.isNaN(installment.dueDate.getTime()));

  if (invalidDueDate) {
    throw new Error(`Informe um vencimento válido para a parcela ${invalidDueDate.number}.`);
  }

  const totalInstallments = installments.reduce((total, installment) => total + installment.value, 0);

  if (Math.abs(totalInstallments - totalNota) > 0.05) {
    throw new Error(`O total das parcelas (${formatCurrency(totalInstallments)}) deve fechar com o total da NF-e (${formatCurrency(totalNota)}).`);
  }

  const pagamentoInvalido = installments.find((i) => i.pago && i.pagoEm && Number.isNaN(i.pagoEm.getTime()));
  if (pagamentoInvalido) {
    throw new Error(`Informe uma data de pagamento válida para a parcela ${pagamentoInvalido.number}.`);
  }

  return installments.map((installment) => ({
    number: installment.number,
    dueDate: installment.dueDate as Date,
    value: installment.value,
    paymentMethod: installment.paymentMethod,
    contaBancariaId: installment.contaBancariaId,
    pago: installment.pago,
    pagoEm: installment.pagoEm,
    origin: installment.origin
  }));
}

async function upsertProductFiscalFromEntryItem(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  produtoId: string,
  item: { ncm: string | null; cest: string | null; finalidade?: FinalidadeEntrada | null; st?: boolean; monofasico?: boolean }
) {
  if (!item.ncm) {
    return;
  }

  // Memoriza a finalidade e as marcas de ST e de PIS/COFINS MONOFÁSICO no perfil fiscal do produto
  // para que próximas entradas — e a emissão/apuração — herdem a classificação automaticamente.
  // ST/monofásico só são marcados (nunca desmarcados aqui): basta uma entrada substituída/monofásica.
  // Mesma regra do cadastro do produto: o NCM do XML só substitui o do perfil fiscal se estiver
  // vazio ou for da mesma posição (4 primeiros dígitos). Um vínculo errado não contamina mais o
  // NCM usado na emissão e no SPED.
  const atual = await tx.produtoFiscal.findUnique({ where: { produtoId }, select: { ncm: true } });
  const aceitaNcm = !atual?.ncm || mesmaPosicaoNcm(atual.ncm, item.ncm);
  await tx.produtoFiscal.upsert({
    where: { produtoId },
    update: {
      ...(aceitaNcm ? { ncm: item.ncm, cest: item.cest || null } : {}),
      regraTributariaId: undefined,
      ...(item.finalidade ? { finalidadePadrao: item.finalidade } : {}),
      ...(item.st ? { icmsSt: true } : {}),
      ...(item.monofasico ? { pisCofinsMonofasico: true } : {})
    },
    create: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      produtoId,
      ncm: item.ncm,
      cest: item.cest || null,
      finalidadePadrao: item.finalidade ?? null,
      icmsSt: item.st ?? false,
      pisCofinsMonofasico: item.monofasico ?? false
    }
  });
}

async function resolveFornecedor(tx: Prisma.TransactionClient, scope: TenantScope, document?: string, name?: string, uf?: string) {
  if (!document) {
    return null;
  }

  // Grava a UF do fornecedor (do XML): é ela vs a UF da empresa que define interno x interestadual
  // ao derivar/recalcular o CFOP de entrada — de forma robusta, independente de overrides manuais.
  const ufNorm = uf?.trim().toUpperCase() || undefined;

  return tx.fornecedor.upsert({
    where: {
      tenantId_empresaId_documento: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        documento: document
      }
    },
    update: {
      razaoSocial: name || document,
      nomeFantasia: name || undefined,
      uf: ufNorm
    },
    create: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      documento: document,
      razaoSocial: name || document,
      nomeFantasia: name || undefined,
      uf: ufNorm
    }
  });
}

async function matchProduct(tx: Prisma.TransactionClient, scope: TenantScope, fornecedorId: string | undefined, item: ParsedNfeItem) {
  const escopo = { tenantId: scope.tenantId, empresaId: scope.empresaId };

  // 1) MEMÓRIA DO FORNECEDOR — o mais confiável: o código é específico daquele fornecedor e
  // alguém já confirmou o vínculo antes.
  if (fornecedorId) {
    const bySupplierCode = await tx.produtoFornecedor.findFirst({
      where: { ...escopo, fornecedorId, codigoFornecedor: item.supplierCode, ativo: true },
      include: { produto: true }
    });
    if (bySupplierCode) {
      // A memória guarda o que alguém confirmou — inclusive os enganos. "Mini CPU" ligada à BRITA
      // uma vez virava "este código = BRITA" para sempre, e a nota seguinte repetia sozinha.
      // Memória que aponta para outro tipo de mercadoria sem nenhuma palavra em comum não vale:
      // o item chega sem vínculo na conferência e alguém decide.
      const plaus = sugestaoVinculoPlausivel(
        { descricao: item.description, ncm: item.ncm ?? null, gtin: item.gtin ?? null },
        { nome: bySupplierCode.produto.nome, ncm: bySupplierCode.produto.ncm, gtin: bySupplierCode.produto.gtin }
      );
      if (plaus.plausivel) {
        return { product: bySupplierCode.produto, confidence: 98, review: false };
      }
    }
  }

  // 2) GTIN — código de barras é global e único por natureza.
  if (item.gtin) {
    const byGtin = await tx.produto.findFirst({ where: { ...escopo, gtin: item.gtin, ativo: true } });
    if (byGtin) {
      return { product: byGtin, confidence: 92, review: false };
    }
  }

  // 3) SKU igual ao código do fornecedor — o critério MAIS FRÁGIL, e o que vinculou "mini pc" a
  // "brita": código de fornecedor não é único no mundo, e produtos criados por entrada nascem
  // com esse código virando SKU. Só aceita quando o código é específico o bastante e o produto
  // não pertence a outro fornecedor.
  const sku = item.supplierCode.toUpperCase();
  const bySku = await tx.produto.findFirst({ where: { ...escopo, sku, ativo: true } });
  if (bySku) {
    const vinculoDeOutro = await tx.produtoFornecedor.findFirst({
      where: {
        ...escopo,
        produtoId: bySku.id,
        ativo: true,
        ...(fornecedorId ? { fornecedorId: { not: fornecedorId } } : {})
      },
      select: { id: true }
    });
    const avaliacao = avaliarMatchPorSku({
      codigoFornecedor: item.supplierCode,
      vinculadoAOutroFornecedor: Boolean(vinculoDeOutro)
    });
    const plausSku = sugestaoVinculoPlausivel(
      { descricao: item.description, ncm: item.ncm ?? null, gtin: item.gtin ?? null },
      { nome: bySku.nome, ncm: bySku.ncm, gtin: bySku.gtin }
    );
    if (avaliacao.aceitar && plausSku.plausivel) {
      return { product: bySku, confidence: avaliacao.confianca, review: avaliacao.revisar };
    }
    // Recusado de propósito: melhor o item chegar sem vínculo na conferência do que entrar
    // no estoque do produto errado.
  }

  return { product: null, confidence: 0, review: true };
}

export async function importNfeXml(scope: TenantScope, xmlText: string) {
  return prisma.$transaction((tx) => importNfeXmlTx(tx, scope, xmlText), FISCAL_BATCH_TRANSACTION_OPTIONS);
}

/**
 * Corpo da importação dentro de uma transação recebida. Separado para o modo "só observar" do
 * agente operador, que roda exatamente esta análise (vínculo, finalidade, CFOP) numa transação
 * que é desfeita no fim — sem gravar nada na empresa.
 */
export async function importNfeXmlTx(tx: Prisma.TransactionClient, scope: TenantScope, xmlText: string) {
  const parsed = parseNfeXml(xmlText);
  const checksum = nfeChecksum(xmlText);

  {
    const fornecedor = await resolveFornecedor(tx, scope, parsed.supplierDocument, parsed.supplierName, parsed.supplierUf);
    // UF e regime da empresa: necessários para derivar CFOP de entrada (interno x interestadual)
    // e o direito a crédito por finalidade. Fallbacks seguros se não configurados.
    const empresa = await tx.empresa.findUnique({
      where: { id: scope.empresaId },
      select: { enderecoUf: true, regimeTributario: true }
    });
    const empresaUf = empresa?.enderecoUf?.trim().toUpperCase() || null;
    const regime = empresa?.regimeTributario ?? "SIMPLES_NACIONAL";
    const agora = new Date();
    const xmlImportacao = await tx.xmlImportacao.upsert({
      where: {
        tenantId_empresaId_checksum: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          checksum
        }
      },
      update: {
        status: "VALIDADO",
        mensagemErro: null
      },
      create: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        chaveAcesso: parsed.accessKey,
        numero: parsed.number,
        serie: parsed.series,
        emitidaEm: parsed.issuedAt,
        emitenteDocumento: parsed.supplierDocument,
        emitenteNome: parsed.supplierName,
        status: "VALIDADO",
        checksum,
        xmlOriginal: xmlText
      }
    });

    const entradasEmConferencia = await tx.entradaFiscal.findMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        xmlImportacaoId: xmlImportacao.id,
        status: "AGUARDANDO_CONFERENCIA"
      },
      select: { id: true }
    });
    const entradaIds = entradasEmConferencia.map((entrada) => entrada.id);

    if (entradaIds.length) {
      const itensEmConferencia = await tx.entradaFiscalItem.findMany({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalId: { in: entradaIds }
        },
        select: { id: true }
      });
      const itemIds = itensEmConferencia.map((item) => item.id);

      if (itemIds.length) {
        await tx.entradaFiscalItemImposto.deleteMany({
          where: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            entradaFiscalItemId: { in: itemIds }
          }
        });
        await tx.entradaFiscalItem.deleteMany({
          where: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            id: { in: itemIds }
          }
        });
      }

      await tx.entradaFiscalParcela.deleteMany({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalId: { in: entradaIds }
        }
      });

      await tx.entradaFiscal.deleteMany({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          id: { in: entradaIds }
        }
      });
    }

    // Duplicidade: a mesma NF-e (chave de acesso) não pode ser lançada duas vezes. Aviso claro ANTES
    // do erro de constraint do banco, para o usuário entender (e não relançar achando que não lançou).
    if (parsed.accessKey) {
      const jaLancada = await tx.entradaFiscal.findFirst({
        where: { tenantId: scope.tenantId, empresaId: scope.empresaId, chaveAcesso: parsed.accessKey },
        select: { id: true, numero: true }
      });
      if (jaLancada) {
        throw new Error(`Esta NF-e já foi lançada nesta empresa (nº ${jaLancada.numero ?? "—"}). Não é necessário lançar de novo — ela está em Notas de Entrada.`);
      }
    }

    // Devolução de COMPRA: uma devolução emitida pelo FORNECEDOR não pode entrar como nova nota de
    // entrada — isso duplicaria estoque e crédito de ICMS. O correto é estornar a compra (a empresa só
    // escritura a devolução se ela própria a emitir, como saída). Dois sinais, do mais preciso ao
    // heurístico (espelha o aviso do Bling, que olha o emitente):
    //   1) a nota referencia (NFref/refNFe) uma COMPRA nossa; ou
    //   2) o emitente já é um FORNECEDOR de quem compramos e NÃO é nosso cliente (sem venda para ele).
    // Devolução de VENDA (cliente devolveu nossa venda) referencia/parte de um CLIENTE — não cai aqui.
    if (notaEhDevolucao(parsed.mainCfop, parsed.naturezaOperacao)) {
      const refsDevolucao = parsed.referencedKeys.filter((chave) => chave.length === 44);

      // Sinal 1 — a devolução referencia uma compra nossa pela chave de acesso.
      const compraReferenciada = refsDevolucao.length
        ? await tx.entradaFiscal.findFirst({
            where: { tenantId: scope.tenantId, empresaId: scope.empresaId, chaveAcesso: { in: refsDevolucao } },
            select: { numero: true }
          })
        : null;

      // Sinal 2 — o emitente é fornecedor de quem já compramos e não há venda nossa para ele (logo é
      // devolução de compra, não de venda). Cobre o XML que não traz a referência NFref.
      let compraDoEmitente: { numero: string | null } | null = null;
      if (!compraReferenciada && fornecedor?.id) {
        const compra = await tx.entradaFiscal.findFirst({
          where: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            fornecedorId: fornecedor.id,
            status: { in: ["CONFERIDA", "ESTOQUE_PROCESSADO"] }
          },
          select: { numero: true }
        });
        const docDigitos = (parsed.supplierDocument ?? "").replace(/\D/g, "");
        if (compra && docDigitos) {
          // Comparação por dígitos (destinatarioDocumento pode estar com máscara).
          const vendaParaEmitente = await tx.$queryRaw<Array<{ um: number }>>`
            SELECT 1 AS um FROM "NotaFiscal"
             WHERE "tenantId" = ${scope.tenantId} AND "empresaId" = ${scope.empresaId}
               AND regexp_replace(coalesce("destinatarioDocumento", ''), '[^0-9]', '', 'g') = ${docDigitos}
             LIMIT 1`;
          if (vendaParaEmitente.length === 0) compraDoEmitente = compra;
        }
      }

      const compra = compraReferenciada ?? compraDoEmitente;
      if (compra) {
        const numCompra = compra.numero ?? "—";
        const emit = parsed.supplierName ?? "o fornecedor";
        const origem = compraReferenciada
          ? `referente à sua compra nº ${numCompra}`
          : `e você tem a compra nº ${numCompra} desse fornecedor`;
        throw new Error(
          `Atenção: esta nota parece ser uma DEVOLUÇÃO de compra (emitente "${emit}", ${origem}) e não pode ` +
          `ser lançada como nota de entrada — isso duplicaria o estoque e o crédito de ICMS. Quando o fornecedor ` +
          `emite a devolução, o correto é ESTORNAR a compra nº ${numCompra} em Notas de Entrada (não escriturar a ` +
          `devolução). Só lance como entrada se a devolução tiver sido emitida pela SUA empresa.`
        );
      }
    }

    const entrada = await tx.entradaFiscal.create({
      data: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        ambiente: scope.ambiente ?? "HOMOLOGACAO",
        fornecedorId: fornecedor?.id,
        xmlImportacaoId: xmlImportacao.id,
        chaveAcesso: parsed.accessKey,
        numero: parsed.number,
        serie: parsed.series,
        modelo: parsed.model,
        cfopPrincipal: parsed.mainCfop,
        status: "AGUARDANDO_CONFERENCIA",
        emitidaEm: parsed.issuedAt,
        recebidaEm: new Date(),
        totalProdutos: parsed.totalProducts,
        totalNota: parsed.totalInvoice,
        valorFrete: parsed.freightValue,
        valorSeguro: parsed.insuranceValue,
        valorDesconto: parsed.discountValue,
        outrasDespesas: parsed.otherExpenses,
        informacoesComplementares: parsed.infCpl ?? null
      }
    });

    const responseItems = [];
    // Regras De/Para de finalidade: carregadas UMA vez para todos os itens (evita N queries
    // idênticas dentro da transação, principal causa de timeout em notas com muitos itens).
    const regrasFinalidade = await loadFinalidadeRules(tx, scope, agora);
    // Rateio do crédito do Simples informado só no TEXTO (infCpl) — apenas quando NENHUM item
    // trouxe os campos estruturados (pCredSN/vCredICMSSN).
    const temCredSnEstruturado = parsed.items.some((i) => i.taxes.some((t) => (t.credSnValue ?? 0) > 0));
    const credSnDoItem = (tax: (typeof parsed.items)[number]["taxes"][number], itemTotal: number): number | null =>
      tax.credSnValue ??
      (tax.tax === "ICMS" && !temCredSnEstruturado && parsed.creditoSimplesInfCpl > 0 && parsed.totalProducts > 0
        ? Math.round(((itemTotal / parsed.totalProducts) * parsed.creditoSimplesInfCpl + Number.EPSILON) * 100) / 100
        : null);

    for (const item of parsed.items) {
      const match = await matchProduct(tx, scope, fornecedor?.id, item);

      // Finalidade do item (memória do produto → regra De/Para → heurística) e seus efeitos:
      // CFOP de entrada correto, se movimenta estoque e quais tributos são recuperáveis.
      const finalidadeRes = await resolveFinalidadeForItem(
        tx,
        scope,
        { ncm: item.ncm, cfopOrigem: item.cfop, descricao: item.description, produtoId: match.product?.id },
        fornecedor?.id ?? null,
        agora,
        regrasFinalidade
      );
      const icms = item.taxes.find((tax) => tax.tax === "ICMS");
      // ST detectada pelo CST/CSOSN OU pelo CFOP do XML (ex.: 5403/5405 = revenda com ST) —
      // o CFOP cobre o caso em que o CST do XML vem fora do padrão.
      const st = isSubstituicaoTributaria({ cstIcms: icms?.cst ?? null, csosn: icms?.csosn ?? null }) || cfopIndicaSt(item.cfop);
      const interestadual = Boolean(empresaUf && parsed.supplierUf && empresaUf !== parsed.supplierUf);
      const cfopEntrada = resolveCfopEntrada(finalidadeRes.finalidade, { interestadual, st });
      const movimentaEstoque = finalidadeMovimentaEstoque(finalidadeRes.finalidade);

      const createdItem = await tx.entradaFiscalItem.create({
        data: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalId: entrada.id,
          produtoId: match.product?.id,
          itemNumero: item.itemNumber,
          codigoFornecedor: item.supplierCode,
          descricaoFornecedor: item.description,
          gtin: item.gtin,
          ncm: item.ncm,
          cest: item.cest,
          cfop: item.cfop,
          unidade: item.unit,
          quantidade: item.quantity,
          valorUnitario: item.unitValue,
          valorTotal: item.totalValue,
          valorDesconto: item.discountValue,
          valorIcmsSt: item.taxes.find((t) => t.tax === "ICMS")?.stValue ?? 0,
          valorFcpSt: item.taxes.find((t) => t.tax === "ICMS")?.fcpStValue ?? 0,
          // Conversão de embalagem sugerida pelo XML (qTrib/qCom); editável na conferência.
          fatorConversao: item.suggestedConversion && item.suggestedConversion > 0 ? item.suggestedConversion : 1,
          unidadeVenda: item.suggestedConversion && item.suggestedConversion > 1 ? (item.taxableUnit ?? null) : null,
          produtoVinculadoAutomaticamente: Boolean(match.product),
          confiancaVinculo: match.confidence,
          revisarVinculo: match.review,
          finalidade: finalidadeRes.finalidade,
          finalidadeSugerida: finalidadeRes.finalidade,
          finalidadeOrigem: finalidadeRes.origem,
          cfopEntradaDerivado: cfopEntrada,
          movimentaEstoque
        }
      });

      if (item.taxes.length) {
        await tx.entradaFiscalItemImposto.createMany({
          data: item.taxes.map((tax) => ({
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            entradaFiscalItemId: createdItem.id,
            tributo: tax.tax,
            cst: tax.cst,
            csosn: tax.csosn,
            baseCalculo: tax.base,
            aliquota: tax.rate,
            valor: tax.value,
            recuperavel: creditoPorFinalidade(finalidadeRes.finalidade, regime, tax.tax, { st }).recuperavel,
            // Crédito do Simples (LC 123): campos próprios do XML ou, sem eles, rateio do
            // valor mencionado no texto das informações complementares.
            aliquotaCredSn: tax.credSnRate ?? null,
            valorCredSn: credSnDoItem(tax, item.totalValue),
            dadosOriginais: tax.raw as Prisma.InputJsonValue
          }))
        });
      }

      responseItems.push({
        id: createdItem.id,
        importedProduct: {
          id: match.product?.id ?? `entrada-${createdItem.id}`,
          sku: item.supplierCode.toUpperCase(),
          name: item.description,
          brand: "",
          category: "Importado XML",
          price: "",
          availableStock: item.quantity,
          minimumStock: 1,
          status: item.quantity > 0 ? "Em estoque" : "Zerado",
          ecommerceVisible: false,
          originalCode: item.supplierCode,
          barcode: item.gtin || "",
          unit: item.unit,
          type: "Peça",
          shortDescription: item.description,
          technicalDescription: `Importado da NF-e ${parsed.number || ""}`.trim(),
          ncm: item.ncm || "",
          cest: item.cest || "",
          origin: "",
          cfopInState: item.cfop || "",
          cfopOutState: "",
          icmsCst: "",
          icmsRate: "",
          ipiCst: "",
          ipiRate: "",
          pisCst: "",
          pisRate: "",
          cofinsCst: "",
          cofinsRate: "",
          costValue: new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" }).format(item.unitValue),
          lastCost: new Intl.NumberFormat("pt-BR", { currency: "BRL", style: "currency" }).format(item.unitValue),
          minimumPrice: "",
          maxDiscount: "10",
          warehouse: "Galpão LEM-1 · Estoque geral",
          location: "",
          reservedStock: "0",
          maxStock: String(Math.ceil(Math.max(item.quantity * 2, 1))),
          allowNegativeStock: false,
          allowBackorder: false,
          supplier: parsed.supplierName || "",
          supplierCode: item.supplierCode,
          purchaseUnit: item.unit,
          purchaseConversion: String(item.suggestedConversion && item.suggestedConversion > 0 ? item.suggestedConversion : 1),
          leadTime: "",
          minimumPurchase: "1",
          storeTitle: item.description,
          storeDescription: "",
          showPrice: false,
          showStock: false,
          allowOnlineSale: false,
          allowQuote: true,
          seoSlug: slugify(`${item.supplierCode}-${item.description}`),
          applications: ""
        },
        matchedProductId: match.product?.id,
        action: match.product ? "update" : "create",
        confidence: match.confidence,
        review: match.review,
        fatorConversao: item.suggestedConversion && item.suggestedConversion > 0 ? item.suggestedConversion : 1,
        unidadeVenda: item.suggestedConversion && item.suggestedConversion > 1 ? (item.taxableUnit ?? "UN") : (item.unit || "UN"),
        finalidade: finalidadeRes.finalidade,
        finalidadeOrigem: finalidadeRes.origem,
        cfopEntradaDerivado: cfopEntrada,
        movimentaEstoque,
        // Impostos do XML na RESPOSTA da importação — o wizard exibe o crédito do Simples
        // imediatamente após o upload (antes só aparecia ao reabrir a conferência).
        impostos: item.taxes.map((tax) => ({
          tributo: tax.tax,
          cst: tax.cst ?? null,
          csosn: tax.csosn ?? null,
          base: tax.base ?? 0,
          aliquota: tax.rate ?? 0,
          valor: tax.value ?? 0,
          credSnAliquota: tax.credSnRate ?? 0,
          credSnValor: credSnDoItem(tax, item.totalValue) ?? 0
        }))
      });
    }

    if (parsed.installments.length) {
      await tx.entradaFiscalParcela.createMany({
        data: parsed.installments.map((installment, index) => ({
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalId: entrada.id,
          numero: installment.number || String(index + 1),
          vencimento: installment.dueDate ?? new Date(),
          valor: installment.value,
          formaPagamento: "Conforme XML",
          origem: "XML"
        }))
      });
    }

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "IMPORT_XML",
      payload: { numero: parsed.number, fornecedor: parsed.supplierName, itens: parsed.items.length }
    });

    return {
      id: entrada.id,
      invoice: parsed.number,
      supplier: parsed.supplierName,
      accessKey: parsed.accessKey,
      series: parsed.series,
      model: parsed.model,
      issuedAt: parsed.issuedAt?.toISOString() ?? null,
      supplierDocument: parsed.supplierDocument,
      mainCfop: parsed.mainCfop,
      totals: {
        products: parsed.totalProducts,
        invoice: parsed.totalInvoice,
        freight: parsed.freightValue,
        insurance: parsed.insuranceValue,
        discount: parsed.discountValue,
        otherExpenses: parsed.otherExpenses
      },
      installments: parsed.installments.map((installment, index) => ({
        number: installment.number || String(index + 1),
        dueDate: installment.dueDate?.toISOString() ?? null,
        value: installment.value
      })),
      status: entrada.status,
      receivedAt: entrada.recebidaEm?.toISOString() ?? new Date().toISOString(),
      infCpl: parsed.infCpl,
      items: responseItems
    };
  }
}

export async function processFiscalEntry(
  scope: TenantScope,
  entradaFiscalId: string,
  input?: { installments?: FiscalEntryInstallmentInput[]; custosExternos?: Array<{ descricao: string; valor: number }> }
) {
  // Categorização automática por IA — feita FORA da transação (chamada externa). Mapa itemId→categoria.
  const itensParaCategorizar = await prisma.entradaFiscalItem.findMany({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, entradaFiscalId },
    select: { id: true, descricaoFornecedor: true }
  });
  const categoriasIa = await sugerirCategoriasEntrada(
    scope,
    itensParaCategorizar.map((i) => ({ id: i.id, descricao: i.descricaoFornecedor }))
  ).catch(() => ({} as Record<string, string>));

  const resultado = await prisma.$transaction(async (tx) => {
    const entrada = await tx.entradaFiscal.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        id: entradaFiscalId
      },
      include: {
        fornecedor: true,
        xmlImportacao: true,
        parcelas: {
          orderBy: { vencimento: "asc" }
        },
        itens: { include: { impostos: true } }
      }
    });

    if (!entrada) {
      throw new Error("Entrada fiscal não encontrada.");
    }

    // Só permite processar entradas que ainda estão na fase de conferência.
    // Qualquer outro status (ESTOQUE_PROCESSADO, ESTORNADA, etc.) é barrado para evitar
    // reprocessamento, que duplicaria estoque e contas a pagar. Em especial, após um estorno
    // o status vira ESTORNADA e NÃO pode ser reprocessado.
    if (entrada.status !== "AGUARDANDO_CONFERENCIA" && entrada.status !== "CONFERIDA") {
      if (entrada.status === "ESTOQUE_PROCESSADO") {
        // A opção "já paga" só existe no lançamento, por parcela. Depois de processada, o
        // pagamento se resolve no contas a pagar — a mensagem precisa dizer isso, senão o
        // operador fica tentando reeditar a nota (foi o que aconteceu em uso real).
        throw new Error(
          "Esta entrada fiscal já foi processada e não pode ser lançada de novo (duplicaria estoque e contas a pagar). " +
            "Para registrar que a nota já foi paga, vá em Financeiro → Contas a pagar e dê baixa na conta gerada por ela."
        );
      }
      if (entrada.status === "ESTORNADA") {
        throw new Error("Entrada fiscal estornada não pode ser reprocessada.");
      }
      throw new Error(`Entrada fiscal no status ${entrada.status} não pode ser processada.`);
    }

    // Pré-validação item-a-item: reúne TODOS os problemas bloqueantes antes de escrever qualquer
    // coisa, para o operador corrigir e reprocessar (evita o rollback opaco de "um item quebrou a
    // nota inteira"). A nota segue atômica (não há entrada meia-processada), mas o erro diz o quê e onde.
    const problemasItens: string[] = [];
    for (const item of entrada.itens) {
      const rotulo = `Item ${item.itemNumero} (${item.descricaoFornecedor})`;
      if (!(Number(item.quantidade) > 0)) problemasItens.push(`${rotulo}: quantidade inválida (deve ser maior que zero).`);
      if (Number(item.valorUnitario) < 0) problemasItens.push(`${rotulo}: valor unitário negativo.`);
      if (Number(item.fatorConversao) <= 0) problemasItens.push(`${rotulo}: fator de conversão inválido (deve ser maior que zero).`);
      if (item.movimentaEstoque && !item.ncm) problemasItens.push(`${rotulo}: sem NCM — informe o NCM na conferência antes de dar entrada no estoque.`);
    }
    if (problemasItens.length) {
      throw new Error(`Corrija os itens antes de processar:\n- ${problemasItens.join("\n- ")}`);
    }

    const installmentInput = input?.installments?.length
      ? input.installments
      : entrada.parcelas.map((parcela) => ({
          number: parcela.numero,
          dueDate: parcela.vencimento.toISOString(),
          value: Number(parcela.valor),
          paymentMethod: parcela.formaPagamento,
          contaBancariaId: parcela.contaBancariaId
        }));
    const normalizedInstallments = normalizeInstallments(installmentInput, Number(entrada.totalNota));

    // Valida as contas financeiras informadas (multi-tenant: só contas da própria empresa).
    const contasInformadas = Array.from(new Set(normalizedInstallments.map((i) => i.contaBancariaId).filter((id): id is string => Boolean(id))));
    if (contasInformadas.length) {
      const contasValidas = await tx.contaBancaria.findMany({
        where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: { in: contasInformadas } },
        select: { id: true }
      });
      const validas = new Set(contasValidas.map((c) => c.id));
      const invalida = contasInformadas.find((id) => !validas.has(id));
      if (invalida) {
        throw new Error("Conta financeira informada em uma das parcelas não pertence a esta empresa.");
      }
    }

    await tx.entradaFiscalParcela.deleteMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        entradaFiscalId: entrada.id
      }
    });

    const parcelas: Array<{ registro: { id: string; numero: string; vencimento: Date; valor: Prisma.Decimal | number; formaPagamento: string | null; contaBancariaId: string | null }; pago: boolean; pagoEm: Date | null }> = [];

    for (const installment of normalizedInstallments) {
      const parcela = await tx.entradaFiscalParcela.create({
        data: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalId: entrada.id,
          numero: installment.number,
          vencimento: installment.dueDate,
          valor: installment.value,
          formaPagamento: installment.paymentMethod,
          contaBancariaId: installment.contaBancariaId,
          origem: installment.origin
        }
      });
      parcelas.push({ registro: parcela, pago: installment.pago, pagoEm: installment.pagoEm });
    }

    // Depósito padrão da empresa (Deposito.padrao); sem nenhum, cria o padrão histórico.
    const deposito = await depositoDaEntrada(tx, scope);
    // Categoria por produto: usa a sugerida pela IA (ou "Sem categoria"); faz upsert sob demanda,
    // com cache por slug para não repetir a consulta dentro do loop.
    const categoriaCache = new Map<string, string>();
    async function categoriaIdPara(nome: string): Promise<string> {
      const nomeFinal = nome.trim() || "Sem categoria";
      const slug = slugify(nomeFinal) || "sem-categoria";
      const cacheado = categoriaCache.get(slug);
      if (cacheado) return cacheado;
      const cat = await tx.produtoCategoria.upsert({
        where: { tenantId_empresaId_slug: { tenantId: scope.tenantId, empresaId: scope.empresaId, slug } },
        update: { nome: nomeFinal },
        create: { tenantId: scope.tenantId, empresaId: scope.empresaId, nome: nomeFinal, slug }
      });
      categoriaCache.set(slug, cat.id);
      return cat.id;
    }
    let created = 0;
    let updated = 0;
    // Gerador de SKUs internos (PRD-NNNNNN) para os produtos novos desta nota — criado sob demanda,
    // com UMA varredura do maior número já usado (mesmo com vários itens novos na mesma transação).
    let proximoSkuAutomatico: (() => Promise<string>) | null = null;

    // Produtos que tiveram estoque CREDITADO nesta entrada — usados para avisar OS que aguardavam
    // a chegada dessas peças (fluxo "peça chega na loja").
    const produtosCreditados = new Set<string>();

    // Rastreia o item em processamento para que uma falha de runtime diga QUAL item quebrou (em vez
    // do rollback opaco). A nota continua atômica — o objetivo é o erro claro para corrigir e reprocessar.
    // Custos externos informados na conferência (frete FOB/2ª perna, taxas): persiste na
    // entrada (auditoria) e entra no rateio abaixo.
    const custosExternosInput = (input?.custosExternos ?? [])
      .map((c) => ({ descricao: String(c.descricao ?? "").slice(0, 120), valor: Number(c.valor) || 0 }))
      .filter((c) => c.valor > 0);
    if (custosExternosInput.length) {
      await tx.entradaFiscal.update({ where: { id: entrada.id }, data: { custosExternos: custosExternosInput } });
    }

    let itemEmProcessamento: { numero: number; descricao: string } | null = null;

    // ── CUSTO REAL DE AQUISIÇÃO (landed cost) ─────────────────────────────────
    // Custo = mercadoria + IPI + ICMS-ST/FCP-ST (por fora) − desconto + rateio do
    // frete/seguro/outras da NOTA + rateio dos CUSTOS EXTERNOS (frete FOB de 2ª perna,
    // taxas — informados na conferência). Rateio proporcional ao valorTotal do item.
    const totalMercadoria = entrada.itens.reduce((soma, i) => soma + Number(i.valorTotal), 0);
    const custosExternosLista = custosExternosInput.length
      ? custosExternosInput
      : Array.isArray(entrada.custosExternos)
        ? (entrada.custosExternos as Array<{ descricao?: string; valor?: number | string }>)
        : [];
    const totalCustosExternos = custosExternosLista.reduce((soma, c) => soma + (Number(c?.valor) || 0), 0);
    const extrasNota =
      Number(entrada.valorFrete ?? 0) + Number(entrada.valorSeguro ?? 0) - Number(entrada.valorDesconto ?? 0);
    const extrasTotais = extrasNota + totalCustosExternos;

    try {
    for (const item of entrada.itens) {
      itemEmProcessamento = { numero: item.itemNumero, descricao: item.descricaoFornecedor };
      const movimentaEstoque = item.movimentaEstoque;
      let produtoId = item.produtoId;
      // Conversão de embalagem: comprou em fardo/caixa (item.unidade, item.quantidade comercial),
      // mas estoca/vende unitário. O estoque entra em unidade de venda (quantidade × fator) e o
      // custo unitário vira valorUnitario ÷ fator. valorTotal não muda (qtd×custo permanece igual).
      const fatorConv = Number(item.fatorConversao) > 0 ? Number(item.fatorConversao) : 1;
      const qtdEstoque = Number(item.quantidade) * fatorConv;
      // Custo real: IPI e ICMS-ST do item vêm dos impostos (por fora do preço); frete/seguro
      // da nota, desconto e custos externos entram por rateio (participação no total).
      const ipiItem = Number(item.impostos.find((imp) => imp.tributo === "IPI")?.valor ?? 0);
      // ST/FCP-ST cobrados por fora pelo substituto: parte do que se pagou pela mercadoria.
      const stItem = Number(item.valorIcmsSt ?? 0) + Number(item.valorFcpSt ?? 0);
      const participacao = totalMercadoria > 0 ? Number(item.valorTotal) / totalMercadoria : 0;
      const rateioExtras = extrasTotais * participacao;
      const custoTotalReal =
        Number(item.valorTotal) - Number(item.valorDesconto ?? 0) + ipiItem + stItem + rateioExtras;
      const qtdComercial = Number(item.quantidade) > 0 ? Number(item.quantidade) : 1;
      const custoUnitConv = custoTotalReal / qtdComercial / fatorConv;
      const unidadeVendaItem = item.unidadeVenda?.trim() || item.unidade;
      // Mercadoria substituída (ICMS-ST já recolhido): memorizada no produto para que a revenda
      // saia sem ICMS próprio (CST 60 / CSOSN 500) e com CFOP de ST.
      const icmsItem = item.impostos.find((imp) => imp.tributo === "ICMS");
      // ST detectada pelo CST/CSOSN OU pelo CFOP do XML (ex.: 5403/5405 = revenda com ST).
      const itemSt =
        isSubstituicaoTributaria({ cstIcms: icmsItem?.cst ?? null, csosn: icmsItem?.csosn ?? null }) || cfopIndicaSt(item.cfop);
      // PIS/COFINS MONOFÁSICO: CST 04 (tributação monofásica) ou 05 (ST de PIS) no XML do
      // fornecedor, OU NCM nas listas das leis (autopeças/farma/bebidas/combustíveis) — alimenta
      // a segregação de receitas do Simples sem trabalho manual.
      const pisItem = item.impostos.find((imp) => imp.tributo === "PIS");
      const itemMonofasico =
        ["04", "05"].includes((pisItem?.cst ?? "").padStart(2, "0")) || Boolean(grupoMonofasicoDoNcm(item.ncm));
      const itemFiscal = { ncm: item.ncm, cest: item.cest, finalidade: item.finalidade, st: itemSt, monofasico: itemMonofasico };

      if (!produtoId) {
        // Uso/consumo e imobilizado sem produto vinculado não viram SKU nem estoque: entram
        // apenas como obrigação financeira (ContaPagar, gerada adiante). CIAP do ativo é fase posterior.
        if (!movimentaEstoque) {
          continue;
        }

        // Insumo (Industrialização) e material aplicado em serviço NÃO são revendidos — são consumidos
        // na produção/prestação; quem tem preço de venda é o produto acabado. Só exigimos preço para
        // itens vendáveis (revenda e congêneres).
        const ehInsumo = finalidadeEhInsumo(item.finalidade);
        if (!ehInsumo && (!item.precoVendaDefinido || Number(item.precoVendaDefinido) <= 0)) {
          throw new Error(`Informe o preço de venda do novo SKU ${item.codigoFornecedor} antes de lançar a entrada fiscal.`);
        }

        // Reuso ANTES de criar (evita duplicar produto), na ordem:
        // 1) memória fornecedor + código do fornecedor (ProdutoFornecedor) — outra nota deste
        //    fornecedor já criou/vinculou este código;
        // 2) legado: produto cujo SKU é o próprio código do fornecedor (padrão antigo de criação).
        const skuUpper = item.codigoFornecedor.toUpperCase();
        const vinculoFornecedor = entrada.fornecedorId
          ? await tx.produtoFornecedor.findUnique({
              where: {
                tenantId_empresaId_fornecedorId_codigoFornecedor: {
                  tenantId: scope.tenantId,
                  empresaId: scope.empresaId,
                  fornecedorId: entrada.fornecedorId,
                  codigoFornecedor: item.codigoFornecedor
                }
              },
              select: { produtoId: true, produto: { select: { ativo: true } } }
            })
          : null;
        const produtoExistente = vinculoFornecedor
          ? { id: vinculoFornecedor.produtoId, ativo: vinculoFornecedor.produto.ativo }
          : await tx.produto.findFirst({
              where: { tenantId: scope.tenantId, empresaId: scope.empresaId, sku: skuUpper },
              select: { id: true, ativo: true }
            });

        if (produtoExistente) {
          // Produto já cadastrado (antes excluído/inativado, ou recriado por outra nota deste
          // lote): REUSA em vez de duplicar. Reativa se estava inativo; o custo/estoque é
          // atualizado adiante pelo fluxo de movimentação.
          if (!produtoExistente.ativo) {
            await tx.produto.update({ where: { id: produtoExistente.id }, data: { ativo: true } });
          }
          produtoId = produtoExistente.id;
        } else {
          const marca = item.marcaDefinida?.trim()
            ? await tx.produtoMarca.upsert({
                where: {
                  tenantId_empresaId_nome: {
                    tenantId: scope.tenantId,
                    empresaId: scope.empresaId,
                    nome: item.marcaDefinida.trim()
                  }
                },
                update: {},
                create: {
                  tenantId: scope.tenantId,
                  empresaId: scope.empresaId,
                  nome: item.marcaDefinida.trim()
                }
              })
            : null;

          // SKU INTERNO gerado pelo sistema (PRD-NNNNNN) — o código do fornecedor (cProd) NÃO vira
          // mais SKU: fica em codigoOriginal e no vínculo ProdutoFornecedor (gravado adiante), que
          // é o que vincula automaticamente as próximas importações de XML deste fornecedor.
          if (!proximoSkuAutomatico) {
            proximoSkuAutomatico = await criarGeradorSkuAutomatico(tx, scope);
          }
          const product = await tx.produto.create({
            data: {
              tenantId: scope.tenantId,
              empresaId: scope.empresaId,
              sku: await proximoSkuAutomatico(),
              // Nome do produto = descrição do item (editável na conferência: o cliente pode ter
              // trocado pelo nome regional; nesse caso descricaoFornecedor já veio com o novo nome).
              nome: item.descricaoFornecedor,
              descricao: `Criado pela entrada fiscal ${entrada.numero || entrada.id}.`,
              tipo: ehInsumo ? "INSUMO" : "PRODUTO",
              codigoOriginal: item.codigoFornecedor,
              gtin: item.gtin,
              categoriaId: await categoriaIdPara(categoriasIa[item.id] ?? ""),
              marcaId: marca?.id,
              unidade: unidadeVendaItem,
              unidadeCompra: item.unidade,
              fatorConversaoCompra: fatorConv,
              ncm: item.ncm,
              cest: item.cest,
              // CFOP de VENDA do produto conforme a finalidade (não o CFOP do fornecedor).
              // ST fica null aqui para a emissão derivar 5405/6404.
              cfop: cfopVendaPadrao(item.finalidade, { st: itemSt }),
              precoCusto: custoUnitConv,
              ultimoCusto: custoUnitConv,
              custoMedio: custoUnitConv,
              // Insumo sem preço de venda informado entra com 0 (não é vendido diretamente).
              precoVenda: item.precoVendaDefinido ?? 0,
              // Sem preço a prazo definido na conferência, vale o preço à vista.
              precoVendaPrazo: item.precoVendaPrazoDefinido ?? item.precoVendaDefinido ?? 0,
              precoMinimo: item.precoMinimoDefinido ?? item.precoVendaDefinido ?? 0,
              visivelEcommerce: false
            }
          });
          produtoId = product.id;
        }
        created += 1;

        await tx.entradaFiscalItem.update({
          where: { id: item.id },
          data: {
            produtoId,
            produtoVinculadoAutomaticamente: true,
            confiancaVinculo: 100,
            revisarVinculo: false
          }
        });
      } else {
        updated += 1;
      }

      // Itens vinculados que não movimentam estoque (uso/consumo, imobilizado): apenas memorizam
      // a finalidade no perfil fiscal e seguem — sem saldo, custo médio ou movimento de estoque.
      if (!movimentaEstoque) {
        await upsertProductFiscalFromEntryItem(tx, scope, produtoId, itemFiscal);
        continue;
      }

      const product = await tx.produto.findFirst({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          id: produtoId
        },
        select: {
          id: true,
          precoCusto: true,
          custoMedio: true,
          cfop: true,
          ncm: true
        }
      });

      if (!product) {
        throw new Error(`Produto vinculado ao item ${item.codigoFornecedor} não foi encontrado na empresa atual.`);
      }

      if (entrada.fornecedorId) {
        await tx.produtoFornecedor.upsert({
          where: {
            tenantId_empresaId_fornecedorId_codigoFornecedor: {
              tenantId: scope.tenantId,
              empresaId: scope.empresaId,
              fornecedorId: entrada.fornecedorId,
              codigoFornecedor: item.codigoFornecedor
            }
          },
          update: {
            produtoId,
            descricaoFornecedor: item.descricaoFornecedor,
            gtinFornecedor: item.gtin,
            unidadeCompra: item.unidade,
            custoUltimaCompra: item.valorUnitario,
            ativo: true
          },
          create: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            produtoId,
            fornecedorId: entrada.fornecedorId,
            codigoFornecedor: item.codigoFornecedor,
            descricaoFornecedor: item.descricaoFornecedor,
            gtinFornecedor: item.gtin,
            unidadeCompra: item.unidade,
            custoUltimaCompra: item.valorUnitario,
            principal: true
          }
        });
      }

      const previous = await tx.estoqueSaldo.findUnique({
        where: {
          tenantId_empresaId_produtoId_depositoId_controleKey: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            produtoId,
            depositoId: deposito.id,
            controleKey: "SEM_CONTROLE"
          }
        }
      });
      const previousQuantity = Number(previous?.quantidade ?? 0);
      // Estoque e custo na unidade de venda (já convertidos pelo fator de embalagem).
      const nextQuantity = previousQuantity + qtdEstoque;
      const previousAverageCost = Number(product.custoMedio ?? product.precoCusto ?? custoUnitConv);
      const incomingQuantity = qtdEstoque;
      const incomingCost = custoUnitConv;
      const weightedAverageCost = nextQuantity > 0
        ? ((previousQuantity * previousAverageCost) + (incomingQuantity * incomingCost)) / nextQuantity
        : incomingCost;

      // CFOP de venda conforme a finalidade. Só preenche quando o produto ainda NÃO tem CFOP
      // (não sobrescreve configuração que o contador já fez no produto existente).
      const cfopVenda = cfopVendaPadrao(item.finalidade, { st: itemSt });
      const definirCfop = cfopVenda && !product.cfop;
      // Em produto existente, registra a embalagem desta compra (unidade de compra + fator) para
      // futuras compras/relatórios herdarem a conversão correta.
      const definirEmbalagem = fatorConv > 1;
      await tx.produto.update({
        where: { id: produtoId },
        data: {
          ultimoCusto: custoUnitConv,
          precoCusto: custoUnitConv,
          custoMedio: weightedAverageCost,
          // O cadastro aprende o NCM com as compras — mas só dentro do mesmo tipo de mercadoria
          // (mesma posição, 4 primeiros dígitos). Um vínculo errado (carregador lançado em "BRITA")
          // gravava o NCM do carregador na BRITA; a sugestão de vínculo via então "BRITA, NCM de
          // carregador" e mandava o próximo carregador para lá. Erro alimentando erro.
          ...(mesmaPosicaoNcm(product.ncm, item.ncm) ? { ncm: item.ncm, cest: item.cest } : {}),
          ...(definirCfop ? { cfop: cfopVenda } : {}),
          ...(definirEmbalagem ? { unidadeCompra: item.unidade, fatorConversaoCompra: fatorConv } : {})
        }
      });
      await upsertProductFiscalFromEntryItem(tx, scope, produtoId, itemFiscal);

      await tx.estoqueSaldo.upsert({
        where: {
          tenantId_empresaId_produtoId_depositoId_controleKey: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            produtoId,
            depositoId: deposito.id,
            controleKey: "SEM_CONTROLE"
          }
        },
        update: { quantidade: nextQuantity },
        create: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          produtoId,
          depositoId: deposito.id,
          controleKey: "SEM_CONTROLE",
          quantidade: nextQuantity
        }
      });

      await tx.estoqueMovimento.create({
        data: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          produtoId,
          depositoId: deposito.id,
          tipo: "ENTRADA",
          quantidade: qtdEstoque,
          saldoAntes: previousQuantity,
          saldoDepois: nextQuantity,
          custoUnitario: custoUnitConv,
          custoTotal: item.valorTotal,
          documentoTipo: "ENTRADA_FISCAL",
          documentoId: entrada.id,
          idempotencyKey: `entrada-fiscal:${entrada.id}:${item.id}`,
          observacoes: `Entrada fiscal NF-e ${entrada.numero || entrada.chaveAcesso || entrada.id}.`
        }
      });
      produtosCreditados.add(produtoId);
    }
    } catch (erroItem) {
      if (itemEmProcessamento) {
        throw new Error(
          `Falha ao processar o Item ${itemEmProcessamento.numero} (${itemEmProcessamento.descricao}): ${erroItem instanceof Error ? erroItem.message : String(erroItem)}. Corrija esse item na conferência e processe novamente.`
        );
      }
      throw erroItem;
    }

    // "Peça chega na loja": marca como chegada as peças de OS que aguardavam esses produtos.
    const osComPecaChegando = await notificarChegadaPecas(tx, scope, [...produtosCreditados]);

    // Classificação financeira sugerida (finalidade predominante dos itens → plano; senão memória
    // do fornecedor) — alimenta o fechamento mensal sem exigir classificação manual conta a conta.
    const classificacaoSugerida = await sugerirClassificacaoEntrada(tx, scope, {
      fornecedorId: entrada.fornecedorId,
      itens: entrada.itens.map((i) => ({ finalidade: i.finalidade, valorTotal: i.valorTotal }))
    });

    for (const { registro: parcela, pago, pagoEm } of parcelas) {
      const contaPagar = await tx.contaPagar.create({
        data: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          ambiente: scope.ambiente ?? "HOMOLOGACAO",
          fornecedorId: entrada.fornecedorId,
          entradaFiscalId: entrada.id,
          entradaFiscalParcelaId: parcela.id,
          descricao: `NF-e ${entrada.numero || entrada.chaveAcesso || entrada.id} - parcela ${parcela.numero}`,
          numeroDocumento: entrada.numero,
          formaPagamento: parcela.formaPagamento,
          contaBancariaId: parcela.contaBancariaId,
          origem: "ENTRADA_FISCAL",
          vencimento: parcela.vencimento,
          valor: parcela.valor,
          classificacaoId: classificacaoSugerida,
          // Parcela informada como JÁ PAGA no lançamento entra quitada (não vira cobrança em aberto).
          status: pago ? "PAGO" : "ABERTO",
          ...(pago ? { valorPago: parcela.valor, pagoEm: pagoEm ?? new Date() } : {})
        }
      });

      // Baixa da parcela já paga: movimento financeiro de DÉBITO (mesmo formato da baixa manual);
      // com conta bancária informada, ajusta o saldo — sem conta, só registra o histórico.
      if (pago) {
        let saldoAnterior: number | null = null;
        let saldoPosterior: number | null = null;
        if (parcela.contaBancariaId) {
          const contaBancaria = await tx.contaBancaria.findFirst({
            where: { id: parcela.contaBancariaId, tenantId: scope.tenantId, empresaId: scope.empresaId }
          });
          if (contaBancaria) {
            saldoAnterior = Number(contaBancaria.saldoAtual);
            saldoPosterior = Math.round((saldoAnterior - Number(parcela.valor)) * 100) / 100;
            await tx.contaBancaria.update({ where: { id: contaBancaria.id }, data: { saldoAtual: saldoPosterior } });
            // Pago no cartão de crédito: a compra entra na FATURA, como na baixa pelo contas a
            // pagar. Sem isto, nota lançada como "já paga no cartão" debitava o saldo do cartão
            // mas nunca aparecia na fatura — 22 notas da Valleteclab em novembro/2026 (~R$ 10,6 mil),
            // e a fatura do sistema ficava menor que a cobrança real do cartão.
            if (contaBancaria.tipo === "CARTAO") {
              await lancarCompraNoCartao(tx, scope, {
                cartaoId: contaBancaria.id,
                contaPagarId: contaPagar.id,
                descricao: contaPagar.descricao,
                valor: Number(parcela.valor),
                parcelas: 1,
                dataCompra: pagoEm ?? new Date()
              });
            }
          }
        }
        await tx.movimentoFinanceiro.create({
          data: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            ambiente: scope.ambiente ?? "HOMOLOGACAO",
            contaBancariaId: parcela.contaBancariaId,
            contaPagarId: contaPagar.id,
            tipo: "DEBITO",
            origem: "CONTA_PAGAR",
            descricao: `Baixa de conta a pagar: ${contaPagar.descricao} (pagamento informado no lançamento da NF-e)`,
            valor: parcela.valor,
            formaPagamento: parcela.formaPagamento,
            saldoAnterior,
            saldoPosterior,
            dataMovimento: pagoEm ?? new Date()
          }
        });
      }
    }

    // CIAP (bloco G do SPED): itens IMOBILIZADOS viram bem do ativo com o crédito de ICMS
    // controlado em 48 parcelas. Cria o bem automaticamente (idempotente por código).
    for (const item of entrada.itens) {
      if (item.finalidade !== "IMOBILIZADO") continue;
      const icms = item.impostos.find((imp) => imp.tributo === "ICMS");
      // Crédito passível: ICMS destacado ou, em fornecedor do Simples, o crédito da LC 123.
      const valorIcmsOp = Number(icms?.valor ?? 0) || Number(icms?.valorCredSn ?? 0);
      if (valorIcmsOp <= 0) continue;
      const codigoBem = `BEM-${(entrada.numero ?? entrada.id.slice(-6)).toString()}-${item.itemNumero}`;
      await tx.ciapBem.upsert({
        where: { tenantId_empresaId_codigo: { tenantId: scope.tenantId, empresaId: scope.empresaId, codigo: codigoBem } },
        update: {},
        create: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          codigo: codigoBem,
          descricao: item.descricaoFornecedor,
          valorIcmsOp,
          parcelasTotal: 48,
          imobilizadoEm: entrada.recebidaEm ?? entrada.emitidaEm ?? new Date(),
          fornecedorDocumento: entrada.fornecedor?.documento ?? null,
          fornecedorNome: entrada.fornecedor?.razaoSocial ?? null,
          docModelo: entrada.modelo,
          docSerie: entrada.serie,
          docNumero: entrada.numero,
          chaveAcesso: entrada.chaveAcesso,
          docEmitidaEm: entrada.emitidaEm,
          itemCodigo: item.codigoFornecedor,
          itemQuantidade: item.quantidade,
          itemUnidade: item.unidade,
          entradaFiscalItemId: item.id,
          observacoes: "Criado automaticamente ao processar a entrada (finalidade Imobilizado)."
        }
      });
    }

    await tx.entradaFiscal.update({
      where: { id: entrada.id },
      data: { status: "ESTOQUE_PROCESSADO" }
    });

    if (entrada.xmlImportacaoId) {
      await tx.xmlImportacao.update({
        where: { id: entrada.xmlImportacaoId },
        data: { status: "PROCESSADO" }
      });
    }

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "PROCESS_STOCK",
      payload: { created, updated, itens: entrada.itens.length, contasPagar: parcelas.length }
    });

    return { id: entrada.id, created, updated, contasPagar: parcelas.length, osComPecaChegando };
  }, FISCAL_BATCH_TRANSACTION_OPTIONS);

  // Fora da transação: avisa o painel da oficina que peças aguardadas chegaram (best-effort).
  if (resultado.osComPecaChegando.length) publishRealtime(scope, "oficina");
  return resultado;
}

export async function getFiscalEntryDraft(scope: TenantScope, entradaFiscalId: string) {
  const entrada = await prisma.entradaFiscal.findFirst({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      id: entradaFiscalId
    },
    include: {
      fornecedor: true,
      xmlImportacao: {
        select: { xmlOriginal: true }
      },
      parcelas: {
        orderBy: { vencimento: "asc" }
      },
      itens: {
        orderBy: { itemNumero: "asc" },
        include: { impostos: true }
      }
    }
  });

  if (!entrada) {
    throw new Error("Entrada fiscal não encontrada.");
  }

  return buildFiscalEntryDraft(entrada);
}

export async function reverseFiscalEntry(scope: TenantScope, entradaFiscalId: string, motivo?: string) {
  return prisma.$transaction(async (tx) => {
    const entrada = await tx.entradaFiscal.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        id: entradaFiscalId
      },
      include: {
        contasPagar: true,
        itens: {
          include: {
            produto: {
              select: {
                id: true,
                sku: true,
                precoCusto: true,
                custoMedio: true,
                permiteEstoqueNegativo: true
              }
            }
          }
        }
      }
    });

    if (!entrada) {
      throw new Error("Entrada fiscal não encontrada.");
    }

    if (entrada.status !== "ESTOQUE_PROCESSADO") {
      throw new Error("Somente entrada fiscal registrada pode ser estornada.");
    }

    const paidAccount = entrada.contasPagar.find((conta) => conta.status === "PAGO");

    if (paidAccount) {
      throw new Error("Não é possível estornar a entrada fiscal porque existe conta a pagar já baixada.");
    }

    // Estorna no mesmo depósito em que a entrada lançou o estoque.
    const deposito = await depositoDaEntrada(tx, scope, entrada.id);

    let reversedItems = 0;

    for (const item of entrada.itens) {
      if (!item.produtoId || !item.produto) {
        throw new Error(`Item ${item.codigoFornecedor} não possui produto vinculado para estorno.`);
      }

      const saldo = await tx.estoqueSaldo.findUnique({
        where: {
          tenantId_empresaId_produtoId_depositoId_controleKey: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            produtoId: item.produtoId,
            depositoId: deposito.id,
            controleKey: "SEM_CONTROLE"
          }
        }
      });
      // Espelha o lançamento: a entrada postou quantidade × fator na unidade de venda, então o
      // estorno devolve a mesma quantidade convertida e usa o custo unitário convertido.
      const fatorConv = Number(item.fatorConversao) > 0 ? Number(item.fatorConversao) : 1;
      const custoUnitConv = Number(item.valorUnitario) / fatorConv;
      const previousQuantity = Number(saldo?.quantidade ?? 0);
      const reversalQuantity = Number(item.quantidade) * fatorConv;
      const nextQuantity = previousQuantity - reversalQuantity;

      if (nextQuantity < 0 && !item.produto.permiteEstoqueNegativo) {
        throw new Error(`Saldo insuficiente para estornar o SKU ${item.produto.sku}. Saldo atual: ${previousQuantity}.`);
      }

      const previousAverageCost = Number(item.produto.custoMedio ?? item.produto.precoCusto ?? custoUnitConv);
      const itemCost = custoUnitConv;
      const nextAverageCost = nextQuantity > 0
        ? ((previousQuantity * previousAverageCost) - (reversalQuantity * itemCost)) / nextQuantity
        : previousAverageCost;

      await tx.estoqueSaldo.upsert({
        where: {
          tenantId_empresaId_produtoId_depositoId_controleKey: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            produtoId: item.produtoId,
            depositoId: deposito.id,
            controleKey: "SEM_CONTROLE"
          }
        },
        update: { quantidade: nextQuantity },
        create: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          produtoId: item.produtoId,
          depositoId: deposito.id,
          controleKey: "SEM_CONTROLE",
          quantidade: nextQuantity
        }
      });

      await tx.estoqueMovimento.create({
        data: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          produtoId: item.produtoId,
          depositoId: deposito.id,
          tipo: "ESTORNO",
          quantidade: -reversalQuantity,
          saldoAntes: previousQuantity,
          saldoDepois: nextQuantity,
          custoUnitario: custoUnitConv,
          custoTotal: -Number(item.valorTotal),
          documentoTipo: "ESTORNO_ENTRADA_FISCAL",
          documentoId: entrada.id,
          idempotencyKey: `estorno-entrada-fiscal:${entrada.id}:${item.id}`,
          observacoes: motivo?.trim()
            ? `Estorno da NF-e ${entrada.numero || entrada.chaveAcesso || entrada.id}. Motivo: ${motivo.trim()}`
            : `Estorno da NF-e ${entrada.numero || entrada.chaveAcesso || entrada.id}.`
        }
      });

      await tx.produto.update({
        where: { id: item.produtoId },
        data: {
          custoMedio: nextAverageCost
        }
      });

      reversedItems += 1;
    }

    const canceledAccounts = await tx.contaPagar.updateMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        entradaFiscalId: entrada.id,
        status: { not: "PAGO" }
      },
      data: {
        status: "CANCELADO"
      }
    });

    await tx.entradaFiscal.update({
      where: { id: entrada.id },
      data: {
        status: "ESTORNADA",
        observacoes: motivo?.trim()
          ? [entrada.observacoes, `Estornada em ${new Date().toISOString()}. Motivo: ${motivo.trim()}`].filter(Boolean).join("\n")
          : [entrada.observacoes, `Estornada em ${new Date().toISOString()}.`].filter(Boolean).join("\n")
      }
    });

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "REVERSE_STOCK",
      payload: {
        motivo: motivo?.trim() || null,
        itens: reversedItems,
        contasPagarCanceladas: canceledAccounts.count
      }
    });

    return {
      id: entrada.id,
      reversedItems,
      canceledPayables: canceledAccounts.count
    };
  }, FISCAL_TRANSACTION_OPTIONS);
}

export async function deleteFiscalEntry(scope: TenantScope, entradaFiscalId: string) {
  return prisma.$transaction(async (tx) => {
    const entrada = await tx.entradaFiscal.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        id: entradaFiscalId
      },
      include: {
        itens: {
          select: { id: true, produtoId: true, produtoVinculadoAutomaticamente: true }
        }
      }
    });

    if (!entrada) {
      throw new Error("Entrada fiscal não encontrada.");
    }

    if (entrada.status === "ESTOQUE_PROCESSADO") {
      throw new Error("Entrada fiscal registrada não pode ser excluída sem estorno de estoque.");
    }

    const itemIds = entrada.itens.map((item) => item.id);
    // Produtos CRIADOS/vinculados automaticamente por esta entrada — candidatos a remover em cascata
    // junto com a entrada (só se não tiverem nenhum outro uso; ver verificação adiante).
    const produtoIdsCandidatos = [
      ...new Set(
        entrada.itens
          .filter((i) => i.produtoVinculadoAutomaticamente && i.produtoId)
          .map((i) => i.produtoId as string)
      )
    ];

    if (itemIds.length) {
      await tx.entradaFiscalItemImposto.deleteMany({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          entradaFiscalItemId: { in: itemIds }
        }
      });
      await tx.entradaFiscalItem.deleteMany({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          id: { in: itemIds }
        }
      });
    }

    await tx.contaPagar.deleteMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        entradaFiscalId: entrada.id
      }
    });

    await tx.entradaFiscalParcela.deleteMany({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        entradaFiscalId: entrada.id
      }
    });

    // Nota veio da distribuição DF-e? Devolve o documento para "Notas recebidas" (senão o
    // vínculo aponta para uma entrada morta e o reimporte quebra até alguém limpar na mão).
    await tx.distribuicaoNfeDocumento.updateMany({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, entradaFiscalId },
      data: { entradaFiscalId: null, xmlImportacaoId: null, status: "LISTADO", ultimoErro: null }
    });

    await tx.entradaFiscal.delete({
      where: { id: entrada.id }
    });

    // Cascata dos produtos CRIADOS por esta entrada: agora que os itens dela já foram apagados,
    // remove cada produto candidato SE não tiver nenhum outro uso (outra entrada, nota, pedido,
    // orçamento, compra ou ordem de serviço). Caso contrário, preserva o produto.
    let produtosRemovidos = 0;
    for (const produtoId of produtoIdsCandidatos) {
      const [outrasEntradas, notas, pedidos, orcamentos, compras, osPecas] = await Promise.all([
        tx.entradaFiscalItem.count({ where: { produtoId } }),
        tx.notaFiscalItem.count({ where: { produtoId } }),
        tx.pedidoVendaItem.count({ where: { produtoId } }),
        tx.orcamentoItem.count({ where: { produtoId } }),
        tx.pedidoCompraItem.count({ where: { produtoId } }),
        tx.ordemServicoPeca.count({ where: { produtoId } })
      ]);
      if (outrasEntradas || notas || pedidos || orcamentos || compras || osPecas) continue; // em uso → preserva

      await tx.estoqueReserva.deleteMany({ where: { produtoId } });
      await tx.estoqueLote.deleteMany({ where: { produtoId } });
      await tx.estoqueSerie.deleteMany({ where: { produtoId } });
      await tx.estoqueMovimento.deleteMany({ where: { produtoId } });
      await tx.estoqueSaldo.deleteMany({ where: { produtoId } });
      await tx.produtoImagem.deleteMany({ where: { produtoId } });
      await tx.produtoFiscal.deleteMany({ where: { produtoId } });
      await tx.produtoFornecedor.deleteMany({ where: { produtoId } });
      await tx.produtoAplicacao.deleteMany({ where: { produtoId } });
      await tx.tabelaPrecoItem.deleteMany({ where: { produtoId } });
      await tx.inventarioItem.deleteMany({ where: { produtoId } });
      await tx.produto.delete({ where: { id: produtoId } });
      produtosRemovidos++;
    }

    if (entrada.xmlImportacaoId) {
      const remainingEntries = await tx.entradaFiscal.count({
        where: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          xmlImportacaoId: entrada.xmlImportacaoId
        }
      });

      if (remainingEntries === 0) {
        await tx.xmlImportacao.delete({
          where: { id: entrada.xmlImportacaoId }
        });
      }
    }

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "DELETE",
      payload: { numero: entrada.numero, status: entrada.status, itens: itemIds.length, produtosRemovidos }
    });

    return { id: entrada.id, produtosRemovidos };
  }, FISCAL_TRANSACTION_OPTIONS);
}

type FiscalEntryItemLinkInput = {
  produtoId?: string | null;
  criarNovoSku: boolean;
  /** Nome de venda do novo SKU (o cliente pode renomear; o nome da NF é preservado). */
  nome?: string | null;
  /** Preço de venda À VISTA do novo SKU. */
  precoVenda?: number | null;
  /** Preço de venda A PRAZO do novo SKU (opcional; sem ele vale o à vista). */
  precoVendaPrazo?: number | null;
  precoMinimo?: number | null;
  marca?: string | null;
  finalidade?: FinalidadeEntrada | null;
  /** CFOP de entrada informado manualmente (casos especiais fora da matriz). Sobrepõe o automático. */
  cfopEntrada?: string | null;
  /** Conversão de embalagem: unidades de venda por unidade de compra (1 CX = 12 UN ⇒ 12). */
  fatorConversao?: number | null;
  /** Unidade de venda alvo (ex.: UN) quando há conversão de embalagem. */
  unidadeVenda?: string | null;
  /**
   * CORREÇÃO FISCAL de nota já processada: libera a troca de vínculo/finalidade depois que o
   * estoque foi lançado, SEM mexer no saldo.
   *
   * Existe para o erro que só a contabilidade pega, meses depois — itens lançados no produto
   * errado, ou o mês inteiro com a finalidade errada. O caminho normal (estornar a entrada e
   * reimportar) cancela as contas a pagar da nota, que a essa altura já foram pagas e
   * conciliadas; destruir isso para consertar um código de item é um remédio pior que a doença.
   *
   * O preço é explícito: o saldo continua lançado no produto antigo e precisa ser acertado por
   * inventário. Quem chama assume isso e avisa o usuário.
   */
  correcaoFiscal?: boolean;
  /**
   * Junto com `correcaoFiscal`: também leva o SALDO do produto errado para o certo (ou tira/põe,
   * se a finalidade passou a entrar ou sair do estoque). Sem isto, a correção é só fiscal.
   */
  transferirEstoque?: boolean;
};

type LoadedEntryItem = Prisma.EntradaFiscalItemGetPayload<{ include: { entradaFiscal: true; impostos: true } }>;

/**
 * Cache reutilizado ao gravar vínculos de VÁRIOS itens da mesma nota numa única transação:
 * a empresa (regime/UF) é uma só, as UFs de fornecedor se repetem, e os itens são pré-carregados
 * de uma vez. Evita N consultas idênticas dentro da transação — principal causa de lentidão/timeout
 * em notas com muitos itens.
 *
 * `impostoColeta` acumula os IDs dos impostos a marcar recuperável/não-recuperável; o chamador em
 * lote aplica tudo em apenas 2 updateMany no fim (em vez de 1 por imposto por item).
 */
type LinkBatchContext = {
  empresa?: { regimeTributario: RegimeTributario; enderecoUf: string | null } | null;
  fornecedorUfCache?: Map<string, string | null>;
  itemCache?: Map<string, LoadedEntryItem>;
  impostoColeta?: { recuperaveis: string[]; naoRecuperaveis: string[] };
};

/**
 * Aplica uma finalidade escolhida manualmente a um item: recalcula o CFOP de entrada e a flag
 * de estoque, e reavalia o crédito recuperável de cada imposto conforme o regime da empresa.
 * O eixo interno/interestadual é preservado do CFOP já derivado na importação. Um CFOP informado
 * manualmente (cfopOverride, 4 dígitos) tem prioridade sobre a derivação — cobre casos especiais
 * (devolução, remessa, importação) que não estão na matriz das 4 finalidades.
 */
export async function applyFinalidadeManual(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  item: { id: string; cfopEntradaDerivado: string | null; fornecedorId: string | null; impostos: Array<{ id: string; tributo: TipoTributo; cst: string | null; csosn: string | null }> },
  finalidade: FinalidadeEntrada,
  cfopOverride?: string | null,
  ctx?: LinkBatchContext
) {
  // Empresa (regime/UF) e UF do fornecedor são iguais para todos os itens de uma mesma nota.
  // Em lote, vêm do cache (ctx) para não refazer N queries idênticas dentro da transação.
  const empresa = ctx?.empresa !== undefined
    ? ctx.empresa
    : await tx.empresa.findUnique({ where: { id: scope.empresaId }, select: { regimeTributario: true, enderecoUf: true } });
  const regime = empresa?.regimeTributario ?? "SIMPLES_NACIONAL";
  const empresaUf = empresa?.enderecoUf?.trim().toUpperCase() || null;

  // Eixo interno x interestadual pela UF do fornecedor vs empresa (robusto). Só cai no primeiro
  // dígito do CFOP anterior se as UFs não estiverem disponíveis.
  let fornecedorUf: string | null = null;
  if (item.fornecedorId) {
    if (ctx?.fornecedorUfCache?.has(item.fornecedorId)) {
      fornecedorUf = ctx.fornecedorUfCache.get(item.fornecedorId) ?? null;
    } else {
      const fornecedor = await tx.fornecedor.findUnique({ where: { id: item.fornecedorId }, select: { uf: true } });
      fornecedorUf = fornecedor?.uf?.trim().toUpperCase() || null;
      ctx?.fornecedorUfCache?.set(item.fornecedorId, fornecedorUf);
    }
  }
  const interestadual = empresaUf && fornecedorUf
    ? fornecedorUf !== empresaUf
    : (item.cfopEntradaDerivado ?? "").startsWith("2");

  const icms = item.impostos.find((imp) => imp.tributo === "ICMS");
  const st = isSubstituicaoTributaria({ cstIcms: icms?.cst ?? null, csosn: icms?.csosn ?? null });
  const cfopManual = (cfopOverride ?? "").replace(/\D/g, "");
  // CFOP de entrada começa com 1 (estado), 2 (outro estado) ou 3 (exterior). Antes aceitava
  // qualquer número de 4 dígitos, e o CFOP do fornecedor (5102, saída) acabou escriturado como
  // entrada — o SPED saiu com uma entrada de CFOP de saída. Recusa com o motivo, em vez de gravar.
  if (cfopManual.length === 4 && !/^[123]/.test(cfopManual)) {
    throw new Error(
      `CFOP ${cfopManual} é de saída. Numa entrada o CFOP começa com 1 (mesmo estado), 2 (outro estado) ` +
        `ou 3 (exterior) — o CFOP que vem na nota é o do fornecedor, não o seu. Deixe o campo em branco ` +
        `para o sistema derivar pela finalidade.`
    );
  }
  const cfopEntrada = cfopManual.length === 4 ? cfopManual : resolveCfopEntrada(finalidade, { interestadual, st });
  const movimentaEstoque = finalidadeMovimentaEstoque(finalidade);

  await tx.entradaFiscalItem.update({
    where: { id: item.id },
    data: { finalidade, finalidadeOrigem: "MANUAL", cfopEntradaDerivado: cfopEntrada, movimentaEstoque }
  });

  for (const imp of item.impostos) {
    const recuperavel = creditoPorFinalidade(finalidade, regime, imp.tributo, { st }).recuperavel;
    if (ctx?.impostoColeta) {
      // Em lote: só acumula os IDs; o chamador grava tudo em 2 updateMany no fim.
      (recuperavel ? ctx.impostoColeta.recuperaveis : ctx.impostoColeta.naoRecuperaveis).push(imp.id);
    } else {
      await tx.entradaFiscalItemImposto.updateMany({
        where: { tenantId: scope.tenantId, empresaId: scope.empresaId, entradaFiscalItemId: item.id, tributo: imp.tributo },
        data: { recuperavel }
      });
    }
  }
}

/**
 * Cria o produto de um item de nota JÁ PROCESSADA, sem mexer no estoque — correção fiscal.
 *
 * O saldo já foi lançado no produto errado e lá fica (acerto por inventário); aqui se resolve o
 * cadastro: produto próprio com a descrição e o NCM da nota, item apontando para ele e a memória
 * fornecedor+código reapontada. Essa memória é o que faz a próxima nota do mesmo fornecedor se
 * vincular sozinha — se ela continuar no produto errado, o erro volta na próxima importação.
 */
async function criarProdutoNaCorrecaoFiscal(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  item: LoadedEntryItem,
  input: FiscalEntryItemLinkInput,
  ehInsumo: boolean
) {
  // Preserva a embalagem já gravada no item: a correção não informa fator, e assumir 1 mudaria
  // a unidade do produto novo em relação ao que entrou de fato.
  const fator = Number(item.fatorConversao) > 0 ? Number(item.fatorConversao) : 1;
  const unidadeVenda = fator > 1 ? item.unidadeVenda?.trim() || "UN" : item.unidade;
  const custoUnit = Number(item.valorUnitario) / fator;
  const nome = input.nome?.trim() || item.descricaoFornecedor;
  const finalidade = input.finalidade ?? item.finalidade;
  const itemSt = Number(item.valorIcmsSt ?? 0) > 0;

  // Mesma categoria de fallback que o processamento usa quando não há sugestão.
  const categoria = await tx.produtoCategoria.upsert({
    where: { tenantId_empresaId_slug: { tenantId: scope.tenantId, empresaId: scope.empresaId, slug: "sem-categoria" } },
    update: {},
    create: { tenantId: scope.tenantId, empresaId: scope.empresaId, nome: "Sem categoria", slug: "sem-categoria" }
  });

  const gerarSku = await criarGeradorSkuAutomatico(tx, scope);
  const produto = await tx.produto.create({
    data: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      sku: await gerarSku(),
      categoriaId: categoria.id,
      nome,
      descricao: `Criado na correção fiscal da entrada ${item.entradaFiscal.numero || item.entradaFiscalId}.`,
      tipo: ehInsumo ? "INSUMO" : "PRODUTO",
      codigoOriginal: item.codigoFornecedor,
      gtin: item.gtin,
      unidade: unidadeVenda,
      unidadeCompra: item.unidade,
      fatorConversaoCompra: fator,
      ncm: item.ncm,
      cest: item.cest,
      cfop: cfopVendaPadrao(finalidade, { st: itemSt }),
      precoCusto: custoUnit,
      ultimoCusto: custoUnit,
      custoMedio: custoUnit,
      precoVenda: input.precoVenda ?? 0,
      precoVendaPrazo: input.precoVendaPrazo ?? input.precoVenda ?? 0,
      precoMinimo: input.precoMinimo ?? input.precoVenda ?? 0,
      visivelEcommerce: false
    }
  });

  const updated = await tx.entradaFiscalItem.update({
    where: { id: item.id },
    data: {
      produtoId: produto.id,
      ...(input.nome?.trim() ? { descricaoFornecedor: input.nome.trim() } : {}),
      produtoVinculadoAutomaticamente: false,
      confiancaVinculo: 100,
      revisarVinculo: false
    }
  });

  if (item.entradaFiscal.fornecedorId) {
    await tx.produtoFornecedor.upsert({
      where: {
        tenantId_empresaId_fornecedorId_codigoFornecedor: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          fornecedorId: item.entradaFiscal.fornecedorId,
          codigoFornecedor: item.codigoFornecedor
        }
      },
      update: { produtoId: produto.id, descricaoFornecedor: item.descricaoFornecedor, ativo: true },
      create: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        produtoId: produto.id,
        fornecedorId: item.entradaFiscal.fornecedorId,
        codigoFornecedor: item.codigoFornecedor,
        descricaoFornecedor: item.descricaoFornecedor,
        gtinFornecedor: item.gtin,
        unidadeCompra: item.unidade,
        custoUltimaCompra: item.valorUnitario,
        principal: true
      }
    });
  }

  await createAuditLog(tx, {
    scope,
    entidade: "EntradaFiscalItem",
    entidadeId: item.id,
    acao: "CORRECAO_FISCAL_NOVO_PRODUTO",
    payload: {
      entradaFiscalId: item.entradaFiscalId,
      codigoFornecedor: item.codigoFornecedor,
      produtoAnteriorId: item.produtoId,
      produtoNovoId: produto.id,
      produtoNovoSku: produto.sku,
      estoque: "não alterado — saldo permanece no produto anterior"
    }
  });

  return updated;
}

async function updateFiscalEntryItemLinkInTransaction(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  itemId: string,
  input: FiscalEntryItemLinkInput,
  ctx?: LinkBatchContext
) {
  // Correção com transferência de estoque: guarda como o item estava ANTES (produto e se entrava
  // no estoque), aplica o vínculo/finalidade normalmente e então move a diferença de saldo. Fica
  // por fora da gravação porque ela tem várias saídas (uso/consumo, SKU novo, produto existente).
  if (!(input.correcaoFiscal && input.transferirEstoque)) {
    return gravarVinculoItem(tx, scope, itemId, input, ctx);
  }
  const antes = await tx.entradaFiscalItem.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: itemId },
    select: {
      produtoId: true,
      movimentaEstoque: true,
      entradaFiscal: { select: { id: true, numero: true, status: true } }
    }
  });
  const resultado = await gravarVinculoItem(tx, scope, itemId, input, ctx);
  const processada = antes && antes.entradaFiscal.status !== "AGUARDANDO_CONFERENCIA" && antes.entradaFiscal.status !== "CONFERIDA";
  if (antes && processada) {
    const depois = await tx.entradaFiscalItem.findFirst({
      where: { id: itemId },
      select: { id: true, produtoId: true, movimentaEstoque: true, quantidade: true, fatorConversao: true, valorUnitario: true, valorTotal: true }
    });
    if (depois) {
      await transferirEstoqueDoItem(tx, scope, {
        item: depois,
        entrada: { id: antes.entradaFiscal.id, numero: antes.entradaFiscal.numero },
        de: { produtoId: antes.produtoId, movimentava: antes.movimentaEstoque },
        para: { produtoId: depois.produtoId, movimenta: depois.movimentaEstoque }
      });
    }
  }
  return resultado;
}

async function gravarVinculoItem(
  tx: Prisma.TransactionClient,
  scope: TenantScope,
  itemId: string,
  input: FiscalEntryItemLinkInput,
  ctx?: LinkBatchContext
) {
    const item = ctx?.itemCache?.get(itemId) ?? await tx.entradaFiscalItem.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        id: itemId
      },
      include: {
        entradaFiscal: true,
        impostos: true
      }
    });

    if (!item) {
      throw new Error("Item da entrada fiscal não encontrado.");
    }

    const entradaEmConferencia =
      item.entradaFiscal.status === "AGUARDANDO_CONFERENCIA" || item.entradaFiscal.status === "CONFERIDA";
    if (!entradaEmConferencia && !input.correcaoFiscal) {
      throw new Error(
        "Esta entrada já processou estoque/financeiro e não permite alterar vínculo ou finalidade. " +
          "Para corrigir: ESTORNE a entrada (desfaz estoque e contas a pagar), exclua-a e importe o XML " +
          "novamente — aí ajuste a finalidade na conferência antes de processar. Para acertar apenas o " +
          "lado fiscal (código do item, NCM, CFOP e crédito), use Entradas fiscais → Corrigir lançamentos do mês."
      );
    }

    // Finalidade escolhida pelo usuário (quando enviada) recalcula CFOP/estoque/crédito.
    // Um CFOP informado manualmente sobrepõe o automático (casos especiais).
    if (input.finalidade) {
      await applyFinalidadeManual(tx, scope, { ...item, fornecedorId: item.entradaFiscal.fornecedorId }, input.finalidade, input.cfopEntrada, ctx);

      // Uso/consumo e imobilizado não viram SKU nem exigem preço: lançam apenas a obrigação
      // financeira. Se o usuário apontou um produto existente, mantém o vínculo (para histórico);
      // senão fica sem produto. Encerra aqui, ignorando a exigência de preço do "criar SKU".
      if (input.finalidade === "USO_CONSUMO" || input.finalidade === "IMOBILIZADO") {
        const produtoId = !input.criarNovoSku && input.produtoId ? input.produtoId : null;
        if (produtoId) {
          const produto = await tx.produto.findFirst({
            where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: produtoId, ativo: true },
            select: { id: true }
          });
          if (!produto) {
            throw new Error("Produto informado não pertence a esta empresa ou está inativo.");
          }
        }
        return tx.entradaFiscalItem.update({
          where: { id: item.id },
          data: {
            produtoId,
            precoVendaDefinido: null,
            precoVendaPrazoDefinido: null,
            precoMinimoDefinido: null,
            marcaDefinida: null,
            produtoVinculadoAutomaticamente: false,
            confiancaVinculo: produtoId ? 100 : 0,
            revisarVinculo: false
          }
        });
      }
    }

    // Conversão de embalagem (comprar em fardo/caixa, vender unitário): fator = unidades de venda por
    // unidade de compra. Persistido no item para o lançamento e o estorno espelharem a mesma conta.
    const fatorNorm = input.fatorConversao && input.fatorConversao > 0 ? input.fatorConversao : 1;
    const unidadeVendaNorm = fatorNorm > 1 ? (input.unidadeVenda?.trim() || "UN") : (input.unidadeVenda?.trim() || null);

    if (input.criarNovoSku) {
      // Insumo (industrialização/material de serviço) vira SKU mas não é vendido — não exige preço.
      const ehInsumoSku = finalidadeEhInsumo(input.finalidade ?? item.finalidade);
      // Na correção fiscal a mercadoria já foi comprada e lançada — o preço de venda é decisão de
      // cadastro, feita depois. Exigir aqui travaria a correção de um código de item no SPED.
      if (!ehInsumoSku && !input.correcaoFiscal && (!input.precoVenda || input.precoVenda <= 0)) {
        throw new Error("Informe o preço de venda para criar um novo SKU.");
      }

      // Em nota já processada o "criar SKU" de sempre não serve: ele só marca a intenção e
      // deixa o produto nascer no processamento — que já aconteceu e não vai se repetir. O item
      // ficaria órfão (sem produto, movimentando estoque). Na correção fiscal o produto nasce aqui.
      if (input.correcaoFiscal && !entradaEmConferencia) {
        return criarProdutoNaCorrecaoFiscal(tx, scope, item, input, ehInsumoSku);
      }

      const updated = await tx.entradaFiscalItem.update({
        where: { id: item.id },
        data: {
          produtoId: null,
          // Nome editado na conferência (ex.: nome regional) substitui a descrição do item — é o
          // que vira o nome do produto ao processar. Sem edição, mantém o nome que veio na nota.
          ...(input.nome?.trim() ? { descricaoFornecedor: input.nome.trim() } : {}),
          precoVendaDefinido: input.precoVenda,
          precoVendaPrazoDefinido: input.precoVendaPrazo && input.precoVendaPrazo > 0 ? input.precoVendaPrazo : null,
          precoMinimoDefinido: input.precoMinimo && input.precoMinimo > 0 ? input.precoMinimo : input.precoVenda,
          marcaDefinida: input.marca?.trim() || null,
          fatorConversao: fatorNorm,
          unidadeVenda: unidadeVendaNorm,
          produtoVinculadoAutomaticamente: false,
          confiancaVinculo: 0,
          revisarVinculo: false
        }
      });

      await createAuditLog(tx, {
        scope,
        entidade: "EntradaFiscalItem",
        entidadeId: item.id,
        acao: "CREATE_NEW_SKU_SELECTED",
        payload: { entradaFiscalId: item.entradaFiscalId, codigoFornecedor: item.codigoFornecedor }
      });

      return updated;
    }

    if (!input.produtoId) {
      throw new Error("Informe o produto do sistema para vincular.");
    }

    const product = await tx.produto.findFirst({
      where: {
        tenantId: scope.tenantId,
        empresaId: scope.empresaId,
        id: input.produtoId,
        ativo: true
      }
    });

    if (!product) {
      throw new Error("Produto informado não pertence a esta empresa ou está inativo.");
    }

    const updated = await tx.entradaFiscalItem.update({
      where: { id: item.id },
      data: {
        produtoId: product.id,
        precoVendaDefinido: null,
        precoVendaPrazoDefinido: null,
        precoMinimoDefinido: null,
        marcaDefinida: null,
        fatorConversao: fatorNorm,
        unidadeVenda: unidadeVendaNorm ?? product.unidade,
        produtoVinculadoAutomaticamente: false,
        confiancaVinculo: 100,
        revisarVinculo: false
      }
    });

    // MEMÓRIA do vínculo (fornecedor + código do fornecedor → produto) gravada JÁ na confirmação
    // manual — a próxima nota deste fornecedor vincula sozinha (matchProduct consulta ProdutoFornecedor),
    // mesmo antes desta entrada ser processada (o processamento também faz upsert, com custo).
    if (item.entradaFiscal.fornecedorId && item.codigoFornecedor?.trim()) {
      await tx.produtoFornecedor.upsert({
        where: {
          tenantId_empresaId_fornecedorId_codigoFornecedor: {
            tenantId: scope.tenantId,
            empresaId: scope.empresaId,
            fornecedorId: item.entradaFiscal.fornecedorId,
            codigoFornecedor: item.codigoFornecedor
          }
        },
        update: {
          produtoId: product.id,
          descricaoFornecedor: item.descricaoFornecedor,
          gtinFornecedor: item.gtin,
          ativo: true
        },
        create: {
          tenantId: scope.tenantId,
          empresaId: scope.empresaId,
          produtoId: product.id,
          fornecedorId: item.entradaFiscal.fornecedorId,
          codigoFornecedor: item.codigoFornecedor,
          descricaoFornecedor: item.descricaoFornecedor,
          gtinFornecedor: item.gtin,
          unidadeCompra: item.unidade,
          principal: true
        }
      });
    }

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscalItem",
      entidadeId: item.id,
      acao: "LINK_PRODUCT",
      payload: { entradaFiscalId: item.entradaFiscalId, produtoId: product.id, sku: product.sku }
    });

    return updated;
}

export async function updateFiscalEntryItemLink(
  scope: TenantScope,
  itemId: string,
  input: FiscalEntryItemLinkInput
) {
  return prisma.$transaction(async (tx) => updateFiscalEntryItemLinkInTransaction(tx, scope, itemId, input), FISCAL_TRANSACTION_OPTIONS);
}

export async function updateFiscalEntryItemLinks(
  scope: TenantScope,
  links: Array<FiscalEntryItemLinkInput & { itemId: string }>
) {
  return prisma.$transaction(async (tx) => {
    // Empresa (regime/UF) é uma só para toda a nota; UFs de fornecedor se repetem. Carrega uma
    // vez e reaproveita por item (evita N consultas idênticas dentro da transação).
    const empresa = await tx.empresa.findUnique({
      where: { id: scope.empresaId },
      select: { regimeTributario: true, enderecoUf: true }
    });

    // Pré-carrega TODOS os itens de uma vez (1 consulta em vez de N findFirst).
    const itens = await tx.entradaFiscalItem.findMany({
      where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: { in: links.map((l) => l.itemId) } },
      include: { entradaFiscal: true, impostos: true }
    });
    const itemCache = new Map(itens.map((item) => [item.id, item]));

    const ctx: LinkBatchContext = {
      empresa,
      fornecedorUfCache: new Map(),
      itemCache,
      impostoColeta: { recuperaveis: [], naoRecuperaveis: [] }
    };

    const updated = [];
    for (const link of links) {
      updated.push(await updateFiscalEntryItemLinkInTransaction(tx, scope, link.itemId, link, ctx));
    }

    // Aplica o crédito recuperável de TODOS os impostos em apenas 2 consultas (em vez de 1 por
    // imposto por item: 150 → 2 numa nota de 50 itens).
    if (ctx.impostoColeta!.recuperaveis.length) {
      await tx.entradaFiscalItemImposto.updateMany({
        where: { id: { in: ctx.impostoColeta!.recuperaveis } },
        data: { recuperavel: true }
      });
    }
    if (ctx.impostoColeta!.naoRecuperaveis.length) {
      await tx.entradaFiscalItemImposto.updateMany({
        where: { id: { in: ctx.impostoColeta!.naoRecuperaveis } },
        data: { recuperavel: false }
      });
    }

    return { updated: updated.length };
  }, FISCAL_BATCH_TRANSACTION_OPTIONS);
}

function extractJsonArray(content: string) {
  const first = content.indexOf("[");
  const last = content.lastIndexOf("]");

  if (first < 0 || last < first) {
    throw new Error("A IA não retornou uma lista JSON válida.");
  }

  return JSON.parse(content.slice(first, last + 1)) as Array<{
    itemId: string;
    produtoId: string | null;
    confianca: number;
    motivo: string;
  }>;
}

export async function suggestFiscalEntryLinksWithAi(scope: TenantScope, entradaFiscalId: string) {
  const entrada = await prisma.entradaFiscal.findFirst({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      id: entradaFiscalId
    },
    include: {
      itens: true
    }
  });

  if (!entrada) {
    throw new Error("Entrada fiscal não encontrada.");
  }

  // Prioriza o HISTÓRICO do fornecedor: produtos que ele já vendeu (ProdutoFornecedor) entram
  // primeiro na lista enviada à IA — são os candidatos mais prováveis e não podem ficar de fora
  // do corte de 200 produtos.
  const produtoSelect = {
    id: true,
    sku: true,
    nome: true,
    codigoOriginal: true,
    codigoFabricante: true,
    gtin: true,
    ncm: true,
    marca: { select: { nome: true } }
  } as const;
  const doFornecedor = entrada.fornecedorId
    ? await prisma.produtoFornecedor.findMany({
        where: { tenantId: scope.tenantId, empresaId: scope.empresaId, fornecedorId: entrada.fornecedorId, ativo: true },
        select: { produto: { select: produtoSelect } },
        take: 200
      })
    : [];
  const idsFornecedor = new Set(doFornecedor.map((v) => v.produto.id));
  const gerais = await prisma.produto.findMany({
    where: {
      tenantId: scope.tenantId,
      empresaId: scope.empresaId,
      ativo: true,
      ...(idsFornecedor.size ? { id: { notIn: [...idsFornecedor] } } : {})
    },
    orderBy: { sku: "asc" },
    select: produtoSelect,
    take: Math.max(0, 200 - idsFornecedor.size)
  });
  const products = [...doFornecedor.map((v) => v.produto), ...gerais];

  const content = await callOpenRouter(scope, [
    {
      role: "system",
      content: [
        "Você ajuda um ERP brasileiro a vincular itens de NF-e de entrada aos produtos cadastrados.",
        "Responda somente com JSON válido, sem markdown.",
        "Use null quando não houver correspondência segura."
      ].join(" ")
    },
    {
      role: "user",
      content: JSON.stringify({
        instrucoes: "Para cada item, retorne itemId, produtoId, confianca de 0 a 100 e motivo curto.",
        itensNfe: entrada.itens.map((item) => ({
          itemId: item.id,
          codigoFornecedor: item.codigoFornecedor,
          descricao: item.descricaoFornecedor,
          gtin: item.gtin,
          ncm: item.ncm,
          unidade: item.unidade
        })),
        produtosSistema: products.map((product) => ({
          produtoId: product.id,
          sku: product.sku,
          nome: product.nome,
          codigoOriginal: product.codigoOriginal,
          codigoFabricante: product.codigoFabricante,
          gtin: product.gtin,
          ncm: product.ncm,
          marca: product.marca?.nome
        })),
        formato: [
          { itemId: "id-do-item", produtoId: "id-do-produto-ou-null", confianca: 95, motivo: "SKU e NCM compatíveis" }
        ]
      })
    }
  ], { maxTokens: 1200, temperature: 0 });

  const suggestions = extractJsonArray(content);

  // A IA escolhe sempre "o menos pior" da lista, mesmo quando o produto certo não está nela — foi
  // assim que Mini CPU, ARLA e caixa de aterramento foram parar em BRITA, ANEL e CIMENTO. Sugestão
  // de produto de outro tipo de mercadoria, sem nenhuma palavra em comum com o item, é descartada.
  const itemPorId = new Map(entrada.itens.map((i) => [i.id, i]));
  const produtoPorId = new Map(products.map((p) => [p.id, p]));
  return suggestions.map((suggestion) => {
    const itemId = String(suggestion.itemId);
    const produtoId = suggestion.produtoId ? String(suggestion.produtoId) : null;
    const item = itemPorId.get(itemId);
    const produto = produtoId ? produtoPorId.get(produtoId) : undefined;
    if (item && produto) {
      const plaus = sugestaoVinculoPlausivel(
        { descricao: item.descricaoFornecedor, ncm: item.ncm, gtin: item.gtin },
        { nome: produto.nome, ncm: produto.ncm, gtin: produto.gtin }
      );
      if (!plaus.plausivel) {
        return { itemId, produtoId: null, confianca: 0, motivo: `Sugestão descartada: ${plaus.motivo}.` };
      }
    }
    return {
      itemId,
      produtoId,
      confianca: Number(suggestion.confianca) || 0,
      motivo: String(suggestion.motivo || "")
    };
  });
}

function extractFinalidadeArray(content: string) {
  const first = content.indexOf("[");
  const last = content.lastIndexOf("]");

  if (first < 0 || last < first) {
    throw new Error("A IA não retornou uma lista JSON válida.");
  }

  return JSON.parse(content.slice(first, last + 1)) as Array<{
    itemId: string;
    finalidade: string;
    confianca: number;
    motivo: string;
  }>;
}

/**
 * Sugere a finalidade (revenda, uso/consumo, imobilizado, industrialização) de cada item da
 * entrada via IA, a partir da descrição/NCM/CFOP de origem. A escolha do usuário sempre prevalece;
 * estas sugestões são aplicadas no wizard apenas para conferência.
 */
export async function suggestFiscalEntryFinalidadesWithAi(scope: TenantScope, entradaFiscalId: string) {
  const entrada = await prisma.entradaFiscal.findFirst({
    where: { tenantId: scope.tenantId, empresaId: scope.empresaId, id: entradaFiscalId },
    include: { itens: true }
  });

  if (!entrada) {
    throw new Error("Entrada fiscal não encontrada.");
  }

  const content = await callOpenRouter(scope, [
    {
      role: "system",
      content: [
        "Você é um assistente fiscal brasileiro que classifica a FINALIDADE de itens recebidos em NF-e de entrada.",
        "As finalidades possíveis são exatamente: REVENDA (mercadoria para revender), USO_CONSUMO (material consumido na operação, como limpeza/escritório),",
        "IMOBILIZADO (bem do ativo: máquinas, móveis, veículos, equipamentos) e INDUSTRIALIZACAO (insumo/matéria-prima para produção).",
        "Responda somente com JSON válido, sem markdown."
      ].join(" ")
    },
    {
      role: "user",
      content: JSON.stringify({
        instrucoes: "Para cada item, retorne itemId, finalidade (um dos 4 valores), confianca de 0 a 100 e motivo curto.",
        itensNfe: entrada.itens.map((item) => ({
          itemId: item.id,
          descricao: item.descricaoFornecedor,
          ncm: item.ncm,
          cfopOrigem: item.cfop,
          unidade: item.unidade
        })),
        formato: [
          { itemId: "id-do-item", finalidade: "REVENDA", confianca: 90, motivo: "descrição compatível com revenda" }
        ]
      })
    }
  ], { maxTokens: 1200, temperature: 0 });

  const suggestions = extractFinalidadeArray(content);

  return suggestions
    .map((suggestion) => ({
      itemId: String(suggestion.itemId),
      finalidade: String(suggestion.finalidade || "").toUpperCase(),
      confianca: Number(suggestion.confianca) || 0,
      motivo: String(suggestion.motivo || "")
    }))
    .filter((suggestion) => isFinalidadeEntrada(suggestion.finalidade));
}

// =====================================================================================
// Lançamento MANUAL de nota de entrada (sem XML): o usuário digita cabeçalho, itens
// (com conversão de embalagem) e parcelas. Cria a entrada em AGUARDANDO_CONFERENCIA; o
// usuário revisa e processa pelo mesmo wizard/processFiscalEntry da entrada por XML.
// =====================================================================================

export type ManualFiscalEntryInput = {
  fornecedor: { id?: string | null; documento?: string | null; razaoSocial?: string | null; uf?: string | null };
  numero?: string | null;
  serie?: string | null;
  modelo?: string | null;
  chaveAcesso?: string | null;
  cfopPrincipal?: string | null;
  emitidaEm?: string | null;
  recebidaEm?: string | null;
  valorFrete?: number;
  valorSeguro?: number;
  valorDesconto?: number;
  outrasDespesas?: number;
  observacoes?: string | null;
  itens: Array<{
    codigoFornecedor: string;
    descricao: string;
    gtin?: string | null;
    ncm?: string | null;
    cest?: string | null;
    cfop?: string | null;
    unidade: string;
    quantidade: number;
    valorUnitario: number;
    valorDesconto?: number;
    fatorConversao?: number;
    unidadeVenda?: string | null;
    finalidade?: FinalidadeEntrada | null;
    produtoId?: string | null;
    criarNovoSku?: boolean;
    precoVenda?: number | null;
    precoMinimo?: number | null;
    marca?: string | null;
    impostos?: Array<{ tributo: TipoTributo; cst?: string | null; csosn?: string | null; base?: number; aliquota?: number; valor?: number }>;
  }>;
  parcelas?: Array<{ numero?: string | null; vencimento?: string | null; valor: number; formaPagamento?: string | null }>;
};

/** Dados para montar o formulário de lançamento manual (fornecedores + produtos para vínculo). */
export async function getManualFiscalEntryFormData(scope: TenantScope) {
  const [fornecedores, produtos] = await Promise.all([
    prisma.fornecedor.findMany({
      where: { ...scopedByTenantCompany(scope), ativo: true },
      orderBy: { razaoSocial: "asc" },
      select: { id: true, razaoSocial: true, nomeFantasia: true, documento: true, uf: true }
    }),
    prisma.produto.findMany({
      where: { ...scopedByTenantCompany(scope), ativo: true },
      orderBy: { nome: "asc" },
      select: { id: true, sku: true, nome: true, unidade: true, unidadeCompra: true, fatorConversaoCompra: true, precoVenda: true, ultimoCusto: true }
    })
  ]);

  return {
    fornecedores: fornecedores.map((f) => ({
      id: f.id,
      documento: f.documento,
      uf: f.uf ?? "",
      label: f.nomeFantasia ? `${f.nomeFantasia} (${f.razaoSocial})` : f.razaoSocial
    })),
    produtos: produtos.map((p) => ({
      id: p.id,
      sku: p.sku,
      nome: p.nome,
      unidade: p.unidade,
      unidadeCompra: p.unidadeCompra,
      fatorConversaoCompra: Number(p.fatorConversaoCompra ?? 1),
      precoVenda: Number(p.precoVenda ?? 0),
      ultimoCusto: Number(p.ultimoCusto ?? 0)
    }))
  };
}

export async function createManualFiscalEntry(scope: TenantScope, input: ManualFiscalEntryInput) {
  const itens = (input.itens ?? []).filter((item) => item.codigoFornecedor?.trim() && item.descricao?.trim());
  if (!itens.length) {
    throw new Error("Informe ao menos um item na nota de entrada.");
  }
  for (const item of itens) {
    if (!(item.quantidade > 0)) {
      throw new Error(`Quantidade inválida no item ${item.codigoFornecedor}.`);
    }
    if (item.valorUnitario < 0) {
      throw new Error(`Valor unitário inválido no item ${item.codigoFornecedor}.`);
    }
    const movimenta = finalidadeMovimentaEstoque(item.finalidade ?? "REVENDA");
    if (movimenta && !item.produtoId && (!item.precoVenda || item.precoVenda <= 0)) {
      throw new Error(`Informe o produto vinculado ou o preço de venda (novo SKU) do item ${item.codigoFornecedor}.`);
    }
  }

  return prisma.$transaction(async (tx) => {
    // Fornecedor: usa o existente (id) ou cria/atualiza pelo documento. Pode ficar sem fornecedor.
    let fornecedorId: string | null = null;
    let fornecedorUf: string | null = null;
    if (input.fornecedor?.id) {
      const forn = await tx.fornecedor.findFirst({
        where: { id: input.fornecedor.id, ...scopedByTenantCompany(scope) },
        select: { id: true, uf: true }
      });
      if (!forn) throw new Error("Fornecedor informado não pertence a esta empresa.");
      fornecedorId = forn.id;
      fornecedorUf = forn.uf?.trim().toUpperCase() || null;
    } else if (input.fornecedor?.documento?.trim()) {
      const forn = await resolveFornecedor(
        tx,
        scope,
        input.fornecedor.documento.trim(),
        input.fornecedor.razaoSocial?.trim() || input.fornecedor.documento.trim(),
        input.fornecedor.uf?.trim() || undefined
      );
      fornecedorId = forn?.id ?? null;
      fornecedorUf = forn?.uf?.trim().toUpperCase() || null;
    }

    const empresa = await tx.empresa.findUnique({
      where: { id: scope.empresaId },
      select: { enderecoUf: true, regimeTributario: true }
    });
    const empresaUf = empresa?.enderecoUf?.trim().toUpperCase() || null;
    const regime = empresa?.regimeTributario ?? "SIMPLES_NACIONAL";
    const interestadual = Boolean(empresaUf && fornecedorUf && empresaUf !== fornecedorUf);

    const frete = Number(input.valorFrete ?? 0);
    const seguro = Number(input.valorSeguro ?? 0);
    const descontoNota = Number(input.valorDesconto ?? 0);
    const outras = Number(input.outrasDespesas ?? 0);

    const itensCalc = itens.map((item, index) => {
      const desconto = Number(item.valorDesconto ?? 0);
      const valorTotal = Math.round((item.quantidade * item.valorUnitario - desconto + Number.EPSILON) * 100) / 100;
      return { ...item, itemNumero: index + 1, valorDescontoCalc: desconto, valorTotal: valorTotal < 0 ? 0 : valorTotal };
    });
    const totalProdutos = Math.round((itensCalc.reduce((s, i) => s + i.valorTotal, 0) + Number.EPSILON) * 100) / 100;
    const totalNota = Math.round((totalProdutos + frete + seguro + outras - descontoNota + Number.EPSILON) * 100) / 100;

    const entrada = await tx.entradaFiscal.create({
      data: {
        ...scopedByTenantCompanyAmbiente(scope),
        fornecedorId,
        chaveAcesso: input.chaveAcesso?.trim() || null,
        numero: input.numero?.trim() || null,
        serie: input.serie?.trim() || null,
        modelo: input.modelo?.trim() || "55",
        cfopPrincipal: input.cfopPrincipal?.trim() || itensCalc[0]?.cfop?.trim() || null,
        status: "AGUARDANDO_CONFERENCIA",
        emitidaEm: input.emitidaEm ? new Date(`${input.emitidaEm.slice(0, 10)}T12:00:00.000Z`) : new Date(),
        recebidaEm: input.recebidaEm ? new Date(`${input.recebidaEm.slice(0, 10)}T12:00:00.000Z`) : new Date(),
        totalProdutos,
        totalNota,
        valorFrete: frete,
        valorSeguro: seguro,
        valorDesconto: descontoNota,
        outrasDespesas: outras,
        observacoes: input.observacoes?.trim() || null
      }
    });

    for (const item of itensCalc) {
      const finalidade = item.finalidade ?? "REVENDA";
      const movimentaEstoque = finalidadeMovimentaEstoque(finalidade);
      const icms = item.impostos?.find((imp) => imp.tributo === "ICMS");
      const st = isSubstituicaoTributaria({ cstIcms: icms?.cst ?? null, csosn: icms?.csosn ?? null }) || cfopIndicaSt(item.cfop ?? null);
      const cfopEntrada = resolveCfopEntrada(finalidade, { interestadual, st });
      const fatorNorm = item.fatorConversao && item.fatorConversao > 0 ? item.fatorConversao : 1;
      const unidadeVendaNorm = fatorNorm > 1 ? (item.unidadeVenda?.trim() || "UN") : (item.unidadeVenda?.trim() || null);

      // Vínculo: produto existente (produtoId) ou novo SKU (precoVendaDefinido). Uso/consumo e
      // imobilizado não exigem preço nem produto.
      let produtoId: string | null = null;
      if (item.produtoId && !item.criarNovoSku) {
        const produto = await tx.produto.findFirst({
          where: { id: item.produtoId, ...scopedByTenantCompany(scope), ativo: true },
          select: { id: true }
        });
        if (!produto) throw new Error(`Produto do item ${item.codigoFornecedor} não pertence a esta empresa.`);
        produtoId = produto.id;
      }

      const createdItem = await tx.entradaFiscalItem.create({
        data: {
          ...scopedByTenantCompany(scope),
          entradaFiscalId: entrada.id,
          produtoId,
          itemNumero: item.itemNumero,
          codigoFornecedor: item.codigoFornecedor.trim(),
          descricaoFornecedor: item.descricao.trim(),
          gtin: item.gtin?.trim() || null,
          ncm: item.ncm?.replace(/\D/g, "") || null,
          cest: item.cest?.replace(/\D/g, "") || null,
          cfop: item.cfop?.replace(/\D/g, "") || null,
          unidade: item.unidade?.trim() || "UN",
          quantidade: item.quantidade,
          valorUnitario: item.valorUnitario,
          valorTotal: item.valorTotal,
          valorDesconto: item.valorDescontoCalc,
          fatorConversao: fatorNorm,
          unidadeVenda: unidadeVendaNorm,
          precoVendaDefinido: !produtoId && item.precoVenda ? item.precoVenda : null,
          precoMinimoDefinido: !produtoId ? (item.precoMinimo && item.precoMinimo > 0 ? item.precoMinimo : item.precoVenda ?? null) : null,
          marcaDefinida: !produtoId ? item.marca?.trim() || null : null,
          produtoVinculadoAutomaticamente: false,
          confiancaVinculo: produtoId ? 100 : 0,
          revisarVinculo: false,
          finalidade,
          finalidadeSugerida: finalidade,
          finalidadeOrigem: "MANUAL",
          cfopEntradaDerivado: cfopEntrada,
          movimentaEstoque
        }
      });

      const impostosValidos = (item.impostos ?? []).filter(
        (imp) => imp.cst || imp.csosn || (imp.base ?? 0) > 0 || (imp.aliquota ?? 0) > 0 || (imp.valor ?? 0) > 0
      );
      if (impostosValidos.length) {
        await tx.entradaFiscalItemImposto.createMany({
          data: impostosValidos.map((imp) => ({
            ...scopedByTenantCompany(scope),
            entradaFiscalItemId: createdItem.id,
            tributo: imp.tributo,
            cst: imp.cst?.trim() || null,
            csosn: imp.csosn?.trim() || null,
            baseCalculo: imp.base ?? null,
            aliquota: imp.aliquota ?? null,
            valor: imp.valor ?? null,
            recuperavel: creditoPorFinalidade(finalidade, regime, imp.tributo, { st }).recuperavel
          }))
        });
      }
    }

    // Parcelas: usa as informadas; senão cria uma única (vencimento +30 dias) para o usuário
    // ajustar na etapa financeira do wizard antes de processar.
    const parcelasInput = (input.parcelas ?? []).filter((p) => Number(p.valor) > 0);
    if (parcelasInput.length) {
      await tx.entradaFiscalParcela.createMany({
        data: parcelasInput.map((p, index) => ({
          ...scopedByTenantCompany(scope),
          entradaFiscalId: entrada.id,
          numero: p.numero?.trim() || String(index + 1),
          vencimento: p.vencimento ? new Date(`${p.vencimento.slice(0, 10)}T12:00:00.000Z`) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          valor: Number(p.valor),
          formaPagamento: p.formaPagamento?.trim() || "A definir",
          origem: "MANUAL"
        }))
      });
    } else {
      await tx.entradaFiscalParcela.create({
        data: {
          ...scopedByTenantCompany(scope),
          entradaFiscalId: entrada.id,
          numero: "1",
          vencimento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          valor: totalNota,
          formaPagamento: "A definir",
          origem: "MANUAL"
        }
      });
    }

    await createAuditLog(tx, {
      scope,
      entidade: "EntradaFiscal",
      entidadeId: entrada.id,
      acao: "CREATE_MANUAL",
      payload: { numero: entrada.numero, fornecedorId, itens: itensCalc.length, totalNota }
    });

    return { id: entrada.id };
  }, FISCAL_TRANSACTION_OPTIONS);
}
