/* eslint-disable */
// ARQUIVO GERADO por scripts/gerar-catalogo-mcp.ts — NÃO EDITE À MÃO.
// Regenere com: npm run mcp:catalogo
import type { ErpOperacaoCatalogo, RouteModule } from "./erp-catalog-types";

export const ERP_CATALOGO: ErpOperacaoCatalogo[] = [
  {
    rota: "/api/erp/agente-operador/atividades/[id]",
    metodos: {"POST":{"descricao":"Ação sobre uma atividade do agente operador. Body { acao }: \"confirmar\" autoriza uma pendência de entrada e o agente lança a nota como sugerida (produto, finalidade e CFOP de cada item; item sem produto vira produto novo, com o preço de venda de `precos` { [númeroDoItem]: valor } ou, sem ele, o da margem padrão da empresa; responde outrasLancadas = pendências do mesmo fornecedor que o agente lançou em seguida com o que aprendeu); \"desfazer\" estorna a entrada fiscal que o agente lançou (estoque e contas a pagar voltam); \"resolver\" ou \"descartar\" encerram uma pendência sem lançar.","chama":["assertAgenteOperadorLiberado","confirmarPendencia","desfazerAtividade","encerrarPendencia"],"modulo":"entradas-fiscais","corpo":[{"nome":"acao","tipo":"unknown","opcional":true},{"nome":"precos","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/agente-operador/atividades/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/agente-operador/executar",
    metodos: {"POST":{"descricao":"Roda um ciclo do agente operador agora para a empresa atual (o mesmo que o cron faz de hora em hora): importa as NF-e recebidas, lança as de alta confiança e registra pendências.","chama":["assertAgenteOperadorLiberado","executarCicloEmpresa","resumoCiclo"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/agente-operador/executar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/agente-operador",
    metodos: {"GET":{"descricao":"Painel do agente operador: configuração da empresa + atividades recentes (o que o agente lançou, o que deixou como pendência, o que falhou e, no modo \"só observar\", o que faria: tipo OBSERVADO). Filtros opcionais: ?tipo=PENDENCIA|OBSERVADO&status=ABERTA&limite=50.","chama":["assertAgenteOperadorLiberado","obterConfigAgenteOperador","listarAtividadesAgenteOperador"],"modulo":"entradas-fiscais","query":["tipo","status","limite"]},"PUT":{"descricao":"Liga/desliga o agente operador e ajusta seus limites (só administrador): ativo, entradaNotas, dataEntrada (\"EMISSAO\" = a nota entra no SPED do mês em que foi emitida; \"LANCAMENTO\" = do dia em que o agente importou), somenteObservar (true = só analisa e mostra o que faria, sem gravar nada; padrão ao ativar), valorMaximoAuto (teto por nota para lançar sozinho; null = sem teto), processarDesde (AAAA-MM-DD) e whatsappTelefone (recebe o resumo de cada ciclo).","chama":["assertAgenteOperadorLiberado","salvarConfigAgenteOperador"],"admin":true,"corpo":[{"nome":"ativo","tipo":"unknown","opcional":true},{"nome":"entradaNotas","tipo":"unknown","opcional":true},{"nome":"somenteObservar","tipo":"unknown","opcional":true},{"nome":"dataEntrada","tipo":"unknown","opcional":true},{"nome":"valorMaximoAuto","tipo":"unknown","opcional":true},{"nome":"processarDesde","tipo":"unknown","opcional":true},{"nome":"whatsappTelefone","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/agente-operador/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/assinatura",
    metodos: {"POST":{"descricao":"ASSINATURA da mensalidade do plano (Asaas): cria a subscription do tenant logado com o valor EFETIVO (personalizado do cliente, se houver; senão o preço do plano) e devolve o link da primeira fatura. O webhook de pagamento confirma e libera (limpa o trial). Se já existe uma assinatura, ATUALIZA o valor em vez de criar outra (evita cobrança dobrada).","chama":["precoMensalEfetivo","precoDoPlano","getAsaasRuntime","asaasAtualizarAssinatura","asaasGarantirCliente","asaasCriarAssinatura"]}},
    carregar: () => import("@/app/api/erp/assinatura/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/[id]/recibo",
    metodos: {"GET":{"descricao":"Espelho do caixa imprimível (80mm, mesma impressora térmica do cupom): leitura \"X\" com o caixa aberto ou recibo de fechamento \"Z\" quando já fechado. Substitui a antiga Redução Z.","chama":["getCaixaReciboData"],"modulo":"caixa"}},
    carregar: () => import("@/app/api/erp/caixa/[id]/recibo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/abrir",
    metodos: {"POST":{"descricao":"Abre o turno de caixa da empresa em nome do usuário logado (só um caixa aberto por vez). Corpo: saldoInicial (fundo de troco, opcional; vira movimento de ABERTURA em dinheiro) e observacao.","chama":["abrirCaixa"],"modulo":"caixa","corpo":[{"nome":"saldoInicial","tipo":"number | undefined","opcional":true},{"nome":"observacao","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/caixa/abrir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/fechar",
    metodos: {"POST":{"descricao":"Fecha o caixa aberto e devolve o resumo do turno e a diferença entre o dinheiro contado e o esperado. Corpo opcional: saldoFinalInformado (dinheiro contado na gaveta) e observacao. Depois de fechado, o turno não aceita mais lançamentos nem estornos.","chama":["fecharCaixa"],"modulo":"caixa","corpo":[{"nome":"saldoFinalInformado","tipo":"number | undefined","opcional":true},{"nome":"observacao","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/caixa/fechar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/movimento/[id]/estornar",
    metodos: {"POST":{"descricao":"Estorna uma sangria/suprimento do caixa aberto (fica no histórico e sai das contas).","chama":["estornarMovimentoCaixa"],"modulo":"caixa","corpo":[{"nome":"motivo","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/caixa/movimento/[id]/estornar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/movimento",
    metodos: {"POST":{"descricao":"Lança sangria (retirada) ou suprimento (reforço de troco) em dinheiro no caixa aberto. Corpo: tipo SANGRIA|SUPRIMENTO, valor > 0, descricao (motivo, mín. 3 caracteres). Sangria não pode exceder o dinheiro esperado na gaveta; bloqueia lançamento duplicado em sequência.","chama":["registrarMovimentoCaixa"],"modulo":"caixa","corpo":[{"nome":"tipo","tipo":"\"SUPRIMENTO\" | \"SANGRIA\" | undefined","opcional":true},{"nome":"valor","tipo":"number | undefined","opcional":true},{"nome":"descricao","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/caixa/movimento/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/caixa/receber",
    metodos: {"POST":{"descricao":"Recebe uma pré-venda AGUARDANDO_PAGAMENTO no caixa aberto: baixa o estoque, registra pagamentos/caixa, credita Pix na conta, gera recebível de cartão e emite NFC-e/NF-e na SEFAZ. Corpo: pedidoId, modelo NFCE|NFE, pagamentos[]. BOLETO cria parcelas a receber e registra boletos no banco; autorizarLimite exige módulo financeiro. Desfazer = cancelar a venda.","chama":["receberPagamentoEEmitir"],"modulo":"caixa","corpo":[{"nome":"pedidoId","tipo":"string | undefined","opcional":true},{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true},{"nome":"pagamentos","tipo":"PagamentoDetalhado[] | undefined","opcional":true},{"nome":"retiradaExpedicao","tipo":"boolean | undefined","opcional":true},{"nome":"emitirFiscal","tipo":"boolean | undefined","opcional":true},{"nome":"boletoOpcoes","tipo":"{ contaBancariaId?: string | null; parcelas?: number | null; primeiroVencimento?: string | null; datas?: string[] | null; valores?: number[…","opcional":true},{"nome":"autorizarLimite","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/caixa/receber/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/aprovar",
    metodos: {"POST":{"descricao":"Aprova o cadastro do cliente: muda o status de PENDENTE_APROVACAO para ATIVO. Sem corpo. Falha (400) se o cliente nao estiver pendente de aprovacao. Registra auditoria.","chama":["approveCustomer"],"modulo":"clientes"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/aprovar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/arquivar",
    metodos: {"POST":{"descricao":"Arquiva (inativa) o cliente: muda o status para INATIVO, de qualquer status atual. Sem corpo. Nao apaga dados e nao ha rota de reativacao dedicada. Registra auditoria.","chama":["archiveCustomer"],"modulo":"clientes"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/arquivar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/bloquear",
    metodos: {"POST":{"descricao":"Bloqueia o cliente: muda o status para BLOQUEADO, de qualquer status atual. Sem corpo. Registra auditoria. Nao ha rota de desbloqueio: aprovar exige PENDENTE_APROVACAO e o PUT nao altera status.","chama":["blockCustomer"],"modulo":"clientes"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/bloquear/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/credito",
    metodos: {"GET":{"descricao":"Última consulta de crédito do cliente + situação do limite (leitura, NÃO cobra).","chama":["ultimaConsultaCliente","avaliarCredito"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/credito/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/historico-legado",
    metodos: {"GET":{"descricao":"Histórico do SISTEMA ANTERIOR do cliente (VendaMigrada — read-only, migração).","modulo":"clientes"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/historico-legado/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]/liberar-faturado",
    metodos: {"GET":{"descricao":"Status da liberação de venda faturada do cliente (leitura).","chama":["statusVendaFaturada"],"modulo":"vendas"},"POST":{"descricao":"LIBERA/revoga venda faturada — restrito ao perfil FINANCEIRO. Body: { liberada, obs?, limiteCredito? }.","chama":["definirVendaFaturada"],"modulo":"financeiro","corpo":[{"nome":"liberada","tipo":"boolean"},{"nome":"obs","tipo":"string | null | undefined","opcional":true},{"nome":"limiteCredito","tipo":"number | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/clientes/[id]/liberar-faturado/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes/[id]",
    metodos: {"GET":{"descricao":"Detalhe de um cliente da empresa: dados cadastrais, status, limite e credito usado/disponivel, tabela de preco, contatos e enderecos. 404 se nao existir no escopo.","chama":["getCustomerDetail"],"modulo":"clientes"},"PUT":{"descricao":"Atualiza dados cadastrais do cliente (razaoSocial, documento, IE, segmento, limiteCredito, condicaoPagamento, tabelaPrecoId). Campos omitidos ficam como estao; se enviados, contatos[] e enderecos[] SUBSTITUEM todos os existentes. Nao altera status. Valida CPF/CNPJ e duplicidade. Audita.","chama":["updateCustomer"],"modulo":"clientes","corpo":[{"nome":"razaoSocial","tipo":"string | undefined","opcional":true},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"documento","tipo":"string | undefined","opcional":true},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"segmento","tipo":"string | undefined","opcional":true},{"nome":"limiteCredito","tipo":"number | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"tabelaPrecoId","tipo":"string | undefined","opcional":true},{"nome":"status","tipo":"string | undefined","opcional":true},{"nome":"contatos","tipo":"{ nome: string; email?: string; telefone?: string; whatsapp?: string; cargo?: string; principal?: boolean; }[] | undefined","opcional":true},{"nome":"enderecos","tipo":"{ apelido: string; cep: string; logradouro: string; numero?: string; complemento?: string; bairro?: string; cidade: string; uf: string; cod…","opcional":true}],"corpoTipo":"Partial<CreateCustomerInput>"}},
    carregar: () => import("@/app/api/erp/clientes/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/clientes",
    metodos: {"POST":{"descricao":"Cadastra um cliente. Obrigatorios: razaoSocial e documento (CPF/CNPJ valido, unico no tenant). Opcionais: nomeFantasia, inscricaoEstadual, segmento, limiteCredito, condicaoPagamento, tabelaPrecoId, contatos[], enderecos[], status (padrao PENDENTE_APROVACAO). Retorna { id } com 201. Audita.","chama":["createCustomer"],"modulo":"clientes","corpo":[{"nome":"razaoSocial","tipo":"string"},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"documento","tipo":"string"},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"segmento","tipo":"string | undefined","opcional":true},{"nome":"limiteCredito","tipo":"number | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"tabelaPrecoId","tipo":"string | undefined","opcional":true},{"nome":"status","tipo":"string | undefined","opcional":true},{"nome":"contatos","tipo":"{ nome: string; email?: string; telefone?: string; whatsapp?: string; cargo?: string; principal?: boolean; }[] | undefined","opcional":true},{"nome":"enderecos","tipo":"{ apelido: string; cep: string; logradouro: string; numero?: string; complemento?: string; bairro?: string; cidade: string; uf: string; cod…","opcional":true}],"corpoTipo":"CreateCustomerInput"}},
    carregar: () => import("@/app/api/erp/clientes/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/colaboradores/[id]/status",
    metodos: {"POST":{"descricao":"Ativa ou desativa o vínculo de um colaborador com a empresa atual (o id é do vínculo, não do usuário). Corpo: ativo (boolean, obrigatório). Desativado, o usuário perde o acesso a esta empresa. Restrito a admin; gera auditoria.","chama":["setVinculoAtivo"],"admin":true,"corpo":[{"nome":"ativo","tipo":"boolean"}]}},
    carregar: () => import("@/app/api/erp/colaboradores/[id]/status/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/colaboradores",
    metodos: {"POST":{"descricao":"Convida um colaborador para a empresa atual com um perfil de acesso. Corpo: nome, email, perfilId (obrigatórios). Se o e-mail ainda não tem usuário, cria o login e devolve senhaTemporaria (o admin repassa; não envia e-mail). Falha se já houver vínculo com o mesmo perfil. Restrito a admin; gera auditoria.","chama":["inviteColaborador"],"admin":true,"corpo":[{"nome":"nome","tipo":"string"},{"nome":"email","tipo":"string"},{"nome":"perfilId","tipo":"string"}],"corpoTipo":"InviteColaboradorInput"}},
    carregar: () => import("@/app/api/erp/colaboradores/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/comissoes/[id]/pagar",
    metodos: {"POST":{"descricao":"Marca a comissão como paga (acerto feito por fora) — restrito a ADMIN.","chama":["pagarComissao"],"admin":true}},
    carregar: () => import("@/app/api/erp/comissoes/[id]/pagar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/compras/[id]/cancelar",
    metodos: {"POST":{"descricao":"Cancela um pedido de compra em RASCUNHO ou ENVIADO (status vira CANCELADO). Não pode ser desfeito. Recusa pedidos RECEBIDO ou PARCIAL, pois o estoque já foi movimentado.","chama":["cancelPurchaseOrder"],"modulo":"compras"}},
    carregar: () => import("@/app/api/erp/compras/[id]/cancelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/compras/[id]/detail",
    metodos: {"GET":{"descricao":"Detalhe de um pedido de compra da empresa: fornecedor, status, totais e itens com produto, quantidade pedida/recebida e custo unitário. Somente leitura; 404 se não existir.","chama":["getPurchaseOrderDetail"],"modulo":"compras"}},
    carregar: () => import("@/app/api/erp/compras/[id]/detail/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/compras/[id]/enviar",
    metodos: {"POST":{"descricao":"Marca o pedido de compra como ENVIADO ao fornecedor (só a partir de RASCUNHO). Apenas muda o status e audita; não envia e-mail nem movimenta estoque ou financeiro.","chama":["sendPurchaseOrder"],"modulo":"compras"}},
    carregar: () => import("@/app/api/erp/compras/[id]/enviar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/compras/[id]/receber",
    metodos: {"POST":{"descricao":"Recebe o pedido de compra (total ou parcial): dá entrada no estoque, atualiza o custo médio e marca RECEBIDO ou PARCIAL. Corpo: itens [{ itemId, quantidadeRecebida }] na unidade de compra (não pode exceder o pedido), depositoId opcional, gerarContaPagar e vencimento (padrão +30 dias) para criar a conta a pagar do valor recebido. Não há estorno por esta rota.","chama":["receivePurchaseOrder"],"modulo":"compras","corpo":[{"nome":"itens","tipo":"{ itemId: string; quantidadeRecebida: number; }[]"},{"nome":"depositoId","tipo":"string | undefined","opcional":true},{"nome":"gerarContaPagar","tipo":"boolean | undefined","opcional":true},{"nome":"vencimento","tipo":"string | undefined","opcional":true}],"corpoTipo":"ReceivePurchaseOrderInput"}},
    carregar: () => import("@/app/api/erp/compras/[id]/receber/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/compras",
    metodos: {"POST":{"descricao":"Cria um pedido de compra em RASCUNHO (não mexe em estoque nem financeiro). Corpo: fornecedorId, itens [{ produtoId, quantidade inteira, custoUnitario, fatorConversao?, unidadeCompra? }]; opcionais depositoId, frete, condicaoPagamento, observacoes, previsaoEm.","chama":["createPurchaseOrder"],"modulo":"compras","corpo":[{"nome":"fornecedorId","tipo":"string"},{"nome":"depositoId","tipo":"string | undefined","opcional":true},{"nome":"itens","tipo":"{ produtoId: string; quantidade: number; custoUnitario: number; fatorConversao?: number; unidadeCompra?: string; }[]"},{"nome":"frete","tipo":"number | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true},{"nome":"previsaoEm","tipo":"string | undefined","opcional":true}],"corpoTipo":"CreatePurchaseOrderInput"}},
    carregar: () => import("@/app/api/erp/compras/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/comunicacao/chat/[usuarioId]",
    metodos: {"GET":{"descricao":"Conversa com um usuário (marca recebidas como lidas).","chama":["abrirConversa"]},"POST":{"descricao":"Envia uma mensagem para o usuário. Body: { texto }.","chama":["enviarMensagemInterna"],"corpo":[{"nome":"texto","tipo":"string"}]}},
    carregar: () => import("@/app/api/erp/comunicacao/chat/[usuarioId]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/comunicacao/notificacoes/marcar",
    metodos: {"POST":{"descricao":"Marca uma notificação (id) ou todas (sem id) como lidas.","chama":["marcarNotificacaoLida"],"corpo":[{"nome":"id","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/comunicacao/notificacoes/marcar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/comunicacao",
    metodos: {"GET":{"descricao":"Estado do widget de comunicação: notificações + contatos do chat + não lidas.","chama":["listarNotificacoes","listarUsuariosChat","contarChatNaoLido"]}},
    carregar: () => import("@/app/api/erp/comunicacao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/aparencia",
    metodos: {"GET":{"descricao":"Retorna a identidade visual da empresa no sistema: logoSistema (data URL), corDestaque (#RRGGBB) e slugLoja (endereço /loja/{slug}).","chama":["getBranding"],"modulo":"configuracoes"},"PUT":{"descricao":"Atualiza a identidade visual. Corpo (todos opcionais; ausente = mantém, vazio/null = remove): logoSistema (data URL PNG/JPEG/WebP, ~300 KB), corDestaque (#RRGGBB), slugLoja (único entre empresas; muda a URL pública da loja). Gera auditoria.","chama":["saveBranding"],"modulo":"configuracoes","corpo":[{"nome":"logoSistema","tipo":"string | null | undefined","opcional":true},{"nome":"corDestaque","tipo":"string | null | undefined","opcional":true},{"nome":"slugLoja","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"SaveBrandingInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/aparencia/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/contas-financeiras/[id]",
    metodos: {"PUT":{"descricao":"Atualiza uma conta financeira (caixa/banco/cartão); só os campos enviados mudam. Valida chave Pix x tipoChavePix. Alterar saldoInicial ajusta saldoAtual pela mesma diferença (preserva movimentos) e registra auditoria AJUSTE_SALDO_INICIAL.","chama":["updateContaFinanceira"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"banco","tipo":"string | null | undefined","opcional":true},{"nome":"agencia","tipo":"string | null | undefined","opcional":true},{"nome":"conta","tipo":"string | null | undefined","opcional":true},{"nome":"chavePix","tipo":"string | null | undefined","opcional":true},{"nome":"tipoChavePix","tipo":"string | null | undefined","opcional":true},{"nome":"saldoInicial","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"cartaoDiaFechamento","tipo":"number | null | undefined","opcional":true},{"nome":"cartaoDiaVencimento","tipo":"number | null | undefined","opcional":true}],"corpoTipo":"ContaFinanceiraInput"},"DELETE":{"descricao":"Inativa (arquiva) a conta financeira: marca ativo=false, sem apagar saldo nem movimentos. Reversível via PUT com ativo=true. Gera auditoria.","chama":["archiveContaFinanceira"],"modulo":"configuracoes"}},
    carregar: () => import("@/app/api/erp/configuracoes/contas-financeiras/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/contas-financeiras",
    metodos: {"GET":{"descricao":"Lista as contas financeiras (caixa, corrente, poupança, cartão) da empresa, ativas e inativas, com saldos e dados Pix/cartão.","chama":["listContasFinanceiras"],"modulo":"configuracoes"},"POST":{"descricao":"Cadastra conta financeira. Corpo: nome, tipo (CAIXA|CORRENTE|POUPANCA|CARTAO) obrigatórios; banco, agencia, conta, chavePix+tipoChavePix, saldoInicial (vira o saldo atual), cartaoDiaFechamento/cartaoDiaVencimento (1..31, só CARTAO). Gera auditoria.","chama":["createContaFinanceira"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"banco","tipo":"string | null | undefined","opcional":true},{"nome":"agencia","tipo":"string | null | undefined","opcional":true},{"nome":"conta","tipo":"string | null | undefined","opcional":true},{"nome":"chavePix","tipo":"string | null | undefined","opcional":true},{"nome":"tipoChavePix","tipo":"string | null | undefined","opcional":true},{"nome":"saldoInicial","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"cartaoDiaFechamento","tipo":"number | null | undefined","opcional":true},{"nome":"cartaoDiaVencimento","tipo":"number | null | undefined","opcional":true}],"corpoTipo":"ContaFinanceiraInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/contas-financeiras/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/cosmos",
    metodos: {"GET":{"descricao":"Retorna o status da integração Cosmos (consulta de produtos por GTIN/EAN): configurado, ativo, chaveFinal (últimos caracteres do token) e ultimoErro.","chama":["getCosmosConfig"],"modulo":"configuracoes"},"PUT":{"descricao":"Salva a integração Cosmos (consulta GTIN). Corpo: token (obrigatório na 1ª vez; guardado criptografado), ativo, observacoes. Restrito a admin.","chama":["saveCosmosConfig"],"admin":true,"corpo":[{"nome":"token","tipo":"string | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"SaveCosmosConfigInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/cosmos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/email",
    metodos: {"GET":{"descricao":"Config SMTP da empresa (sem expor a senha — só indicador de que existe).","modulo":"configuracoes"},"POST":{"descricao":"Salva a configuração SMTP da empresa usada para enviar e-mails do sistema. Corpo: ativo, host, porta (padrão 587), seguro, usuario, senha (criptografada; vazia mantém a atual), remetenteNome, remetenteEmail. Restrito a admin.","chama":["saveEmailConfig"],"admin":true,"corpo":[{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"host","tipo":"string | undefined","opcional":true},{"nome":"porta","tipo":"number | undefined","opcional":true},{"nome":"seguro","tipo":"boolean | undefined","opcional":true},{"nome":"usuario","tipo":"string | undefined","opcional":true},{"nome":"senha","tipo":"string | undefined","opcional":true},{"nome":"remetenteNome","tipo":"string | undefined","opcional":true},{"nome":"remetenteEmail","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/email/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/email/testar",
    metodos: {"POST":{"descricao":"Envia um e-mail real de teste com o SMTP salvo. Corpo opcional: destino (padrão: remetente/usuário SMTP). Retorna 400 se o SMTP não estiver configurado ou o envio falhar.","chama":["getEmailRuntime","sendEmail"],"modulo":"configuracoes","corpo":[{"nome":"destino","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/email/testar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/empresa",
    metodos: {"GET":{"descricao":"Retorna os dados cadastrais da empresa atual: razão social, CNPJ, IE/IM, regime tributário, tipo de negócio, segmento, endereço, contato e regras comerciais (venda sem estoque, desconto sem autorização, margens padrão).","chama":["getCompanySettings"],"modulo":"configuracoes"},"PUT":{"descricao":"Salva os dados da empresa. Substitui tudo: campos omitidos ficam vazios/false, então envie o objeto completo (como o GET retorna). Obrigatórios: razaoSocial, cnpj válido e único no cliente. Também atualiza regime e código IBGE na config fiscal. Gera auditoria.","chama":["saveCompanySettings"],"modulo":"configuracoes","corpo":[{"nome":"razaoSocial","tipo":"string | undefined","opcional":true},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"cnpj","tipo":"string | undefined","opcional":true},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"inscricaoMunicipal","tipo":"string | undefined","opcional":true},{"nome":"regimeTributario","tipo":"$Enums.RegimeTributario | undefined","opcional":true},{"nome":"tipoNegocio","tipo":"$Enums.TipoNegocio | undefined","opcional":true},{"nome":"segmento","tipo":"$Enums.SegmentoEmpresa | undefined","opcional":true},{"nome":"permiteVendaSemEstoque","tipo":"boolean | undefined","opcional":true},{"nome":"permiteVendaDiretaBalcao","tipo":"boolean | undefined","opcional":true},{"nome":"permiteVendaNaoFiscal","tipo":"boolean | undefined","opcional":true},{"nome":"descontoSemAutorizacaoPct","tipo":"number | undefined","opcional":true},{"nome":"margemPadraoVistaPct","tipo":"number | null | undefined","opcional":true},{"nome":"margemPadraoPrazoPct","tipo":"number | null | undefined","opcional":true},{"nome":"enderecoLogradouro","tipo":"string | undefined","opcional":true},{"nome":"enderecoNumero","tipo":"string | undefined","opcional":true},{"nome":"enderecoComplemento","tipo":"string | undefined","opcional":true},{"nome":"enderecoBairro","tipo":"string | undefined","opcional":true},{"nome":"enderecoCidade","tipo":"string | undefined","opcional":true},{"nome":"enderecoUf","tipo":"string | undefined","opcional":true},{"nome":"enderecoCep","tipo":"string | undefined","opcional":true},{"nome":"codigoMunicipioIbge","tipo":"string | undefined","opcional":true},{"nome":"telefone","tipo":"string | undefined","opcional":true},{"nome":"email","tipo":"string | undefined","opcional":true}],"corpoTipo":"Partial<CompanySettings>"}},
    carregar: () => import("@/app/api/erp/configuracoes/empresa/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/fiscal/certificado-nacional",
    metodos: {"POST":{"descricao":"Upload ÚNICO do certificado A1 (.pfx): persiste criptografado (emissão direta SEFAZ / NFS-e Nacional) E repassa aos provedores em uso (ACBr/Spedy) — distribuirCertificadoFiscal.","chama":["distribuirCertificadoFiscal"],"modulo":"fiscal","multipart":["file","password"]},"GET":{"descricao":"Retorna o resumo do certificado digital A1 salvo da empresa (titularCnpj, validade, arquivoNome) ou null se não houver. Nunca devolve o arquivo nem a senha.","chama":["getCertificadoInfo"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/configuracoes/fiscal/certificado-nacional/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/fiscal/certificado",
    metodos: {"POST":{"descricao":"Envia o certificado A1 (multipart: file .pfx + password). Guarda criptografado para emissão direta (SEFAZ/NFS-e Nacional) e repassa aos provedores em uso (ACBr, Spedy); substitui o certificado anterior. Restrito a admin; gera auditoria.","chama":["distribuirCertificadoFiscal"],"admin":true,"multipart":["file","password"]}},
    carregar: () => import("@/app/api/erp/configuracoes/fiscal/certificado/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/fiscal/logotipo",
    metodos: {"POST":{"descricao":"Envia a logo da empresa emitente ao provedor (ACBr) — aparece no DANFE/DANFCE/DANFSE.","chama":["uploadFiscalLogotipo"],"modulo":"configuracoes","multipart":["file"]},"DELETE":{"descricao":"Remove a logo da empresa no provedor (ACBr).","chama":["removeFiscalLogotipo"],"modulo":"configuracoes"}},
    carregar: () => import("@/app/api/erp/configuracoes/fiscal/logotipo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/fiscal/onboarding",
    metodos: {"POST":{"descricao":"Conclui o onboarding fiscal: grava identidade do emitente (razaoSocial, cnpj, IE/IM, regime, endereço, enderecoUf), ambiente (environment), séries/numeração, CSC e tipos de nota (emitNfe/emitNfce/emitNfse; IE p/ NF-e/NFC-e, IM+IBGE+LC116 p/ NFS-e). Por padrão gera a base tributária nacional (gerarBaseNacional=false evita). Retorna baselineRules criadas.","chama":["completeFiscalOnboarding"],"modulo":"configuracoes","corpo":[{"nome":"razaoSocial","tipo":"string"},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"cnpj","tipo":"string"},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"inscricaoMunicipal","tipo":"string | undefined","opcional":true},{"nome":"regime","tipo":"$Enums.RegimeTributario"},{"nome":"tipoNegocio","tipo":"$Enums.TipoNegocio | undefined","opcional":true},{"nome":"enderecoLogradouro","tipo":"string | undefined","opcional":true},{"nome":"enderecoNumero","tipo":"string | undefined","opcional":true},{"nome":"enderecoComplemento","tipo":"string | undefined","opcional":true},{"nome":"enderecoBairro","tipo":"string | undefined","opcional":true},{"nome":"enderecoCidade","tipo":"string | undefined","opcional":true},{"nome":"enderecoUf","tipo":"string"},{"nome":"enderecoCep","tipo":"string | undefined","opcional":true},{"nome":"codigoMunicipioIbge","tipo":"string | undefined","opcional":true},{"nome":"telefone","tipo":"string | undefined","opcional":true},{"nome":"email","tipo":"string | undefined","opcional":true},{"nome":"provider","tipo":"$Enums.ProvedorFiscal | undefined","opcional":true},{"nome":"environment","tipo":"$Enums.AmbienteFiscal"},{"nome":"baseUrl","tipo":"string | undefined","opcional":true},{"nome":"token","tipo":"string | undefined","opcional":true},{"nome":"cscId","tipo":"string | undefined","opcional":true},{"nome":"cscToken","tipo":"string | undefined","opcional":true},{"nome":"nfceIdCsc","tipo":"string | undefined","opcional":true},{"nome":"nfceCsc","tipo":"string | undefined","opcional":true},{"nome":"nfceIdCscProducao","tipo":"string | undefined","opcional":true},{"nome":"nfceCscProducao","tipo":"string | undefined","opcional":true},{"nome":"serieNfe","tipo":"string | undefined","opcional":true},{"nome":"serieNfce","tipo":"string | undefined","opcional":true},{"nome":"serieNfse","tipo":"string | undefined","opcional":true},{"nome":"proximoNumeroNfe","tipo":"number | undefined","opcional":true},{"nome":"proximoNumeroNfce","tipo":"number | undefined","opcional":true},{"nome":"proximoNumeroNfse","tipo":"number | undefined","opcional":true},{"nome":"emitNfe","tipo":"boolean | undefined","opcional":true},{"nome":"emitNfce","tipo":"boolean | undefined","opcional":true},{"nome":"emitNfse","tipo":"boolean | undefined","opcional":true},{"nome":"codigoServicoLc116Padrao","tipo":"string | undefined","opcional":true},{"nome":"descricaoServicoPadrao","tipo":"string | undefined","opcional":true},{"nome":"certificadoInfo","tipo":"string | undefined","opcional":true},{"nome":"active","tipo":"boolean | undefined","opcional":true},{"nome":"notes","tipo":"string | undefined","opcional":true},{"nome":"gerarBaseNacional","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"FiscalOnboardingInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/fiscal/onboarding/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/formas-pagamento/[id]",
    metodos: {"PUT":{"descricao":"Atualiza uma forma de pagamento; só os campos enviados mudam (nome, tipo, contaBancariaId da própria empresa, ordem, ativo). Gera auditoria.","chama":["updateFormaPagamento"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"ordem","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"FormaPagamentoInput"},"DELETE":{"descricao":"Inativa (arquiva) a forma de pagamento: ativo=false, some dos seletores operacionais. Reversível via PUT com ativo=true. Gera auditoria.","chama":["archiveFormaPagamento"],"modulo":"configuracoes"}},
    carregar: () => import("@/app/api/erp/configuracoes/formas-pagamento/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/formas-pagamento",
    metodos: {"GET":{"descricao":"Lista as formas de pagamento da empresa (ativas e inativas), ordenadas, com a conta financeira padrão vinculada.","chama":["listFormasPagamento"],"modulo":"configuracoes"},"POST":{"descricao":"Cadastra forma de pagamento. Corpo: nome e tipo (DINHEIRO|PIX|CARTAO_CREDITO|CARTAO_DEBITO|BOLETO|TRANSFERENCIA|CHEQUE|OUTRO) obrigatórios; contaBancariaId (conta padrão da empresa), ordem, ativo. Gera auditoria.","chama":["createFormaPagamento"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"ordem","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"FormaPagamentoInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/formas-pagamento/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/ia",
    metodos: {"GET":{"descricao":"Retorna a configuração do assistente de IA (OpenRouter) da empresa: ativo, modelo, voz TTS, observações e final da chave (sem expor a chave).","chama":["getAiConfig"],"modulo":"configuracoes"},"PUT":{"descricao":"Salva a configuração de IA (OpenRouter). Corpo: apiKey (obrigatória na 1ª vez; criptografada; vazia mantém), model (padrão openai/gpt-4o-mini), enabled (omitido = desativa), notes, voice (voz TTS Kokoro). Restrito a admin.","chama":["saveAiConfig"],"admin":true,"corpo":[{"nome":"apiKey","tipo":"string | undefined","opcional":true},{"nome":"model","tipo":"string | undefined","opcional":true},{"nome":"enabled","tipo":"boolean | undefined","opcional":true},{"nome":"notes","tipo":"string | undefined","opcional":true},{"nome":"voice","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/ia/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/ia/testar",
    metodos: {"POST":{"descricao":"Testa a IA fazendo uma chamada real e curta à OpenRouter com a chave salva (consome tokens). Retorna ok e a resposta do modelo.","chama":["testOpenRouter"],"modulo":"configuracoes"}},
    carregar: () => import("@/app/api/erp/configuracoes/ia/testar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/ia/voz/preview",
    metodos: {"POST":{"descricao":"Gera um áudio MP3 de demonstração da voz do assistente via serviço TTS Kokoro. Corpo: voice (opcional). Retorna audio/mpeg (não JSON); 503 se o serviço de voz estiver indisponível. Restrito a admin.","chama":["sanitizeKokoroVoice","synthesizeKokoroSpeech"],"admin":true,"corpo":[{"nome":"voice","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/ia/voz/preview/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/maquinas-cartao/[id]",
    metodos: {"PUT":{"descricao":"Atualiza uma máquina de cartão; só os campos enviados mudam (nome, adquirente, contaBancariaId, taxas %, prazos de repasse em dias, ativo). Gera auditoria.","chama":["updateMaquinaCartao"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"adquirente","tipo":"string | null | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"taxaDebito","tipo":"number | null | undefined","opcional":true},{"nome":"taxaCredito","tipo":"number | null | undefined","opcional":true},{"nome":"taxaCreditoParcelado","tipo":"number | null | undefined","opcional":true},{"nome":"prazoDebitoDias","tipo":"number | null | undefined","opcional":true},{"nome":"prazoCreditoDias","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"MaquinaCartaoInput"},"DELETE":{"descricao":"Inativa (arquiva) a máquina de cartão: ativo=false, sem apagar histórico. Reversível via PUT com ativo=true. Gera auditoria.","chama":["archiveMaquinaCartao"],"modulo":"configuracoes"}},
    carregar: () => import("@/app/api/erp/configuracoes/maquinas-cartao/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/maquinas-cartao",
    metodos: {"GET":{"descricao":"Lista as máquinas de cartão (maquininhas) da empresa, ativas e inativas, com taxas de débito/crédito/parcelado e prazos de repasse.","chama":["listMaquinasCartao"],"modulo":"configuracoes"},"POST":{"descricao":"Cadastra máquina de cartão. Corpo: nome (obrigatório), adquirente, contaBancariaId (conta de repasse), taxaDebito, taxaCredito, taxaCreditoParcelado (%), prazoDebitoDias (padrão 1), prazoCreditoDias (padrão 30), ativo. Gera auditoria.","chama":["createMaquinaCartao"],"modulo":"configuracoes","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"adquirente","tipo":"string | null | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"taxaDebito","tipo":"number | null | undefined","opcional":true},{"nome":"taxaCredito","tipo":"number | null | undefined","opcional":true},{"nome":"taxaCreditoParcelado","tipo":"number | null | undefined","opcional":true},{"nome":"prazoDebitoDias","tipo":"number | null | undefined","opcional":true},{"nome":"prazoCreditoDias","tipo":"number | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"MaquinaCartaoInput"}},
    carregar: () => import("@/app/api/erp/configuracoes/maquinas-cartao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/telegram",
    metodos: {"GET":{"descricao":"Config do bot do Telegram da empresa — sem expor o token, só indicadores.","modulo":"configuracoes"},"POST":{"descricao":"Configura o bot do Telegram da empresa. Corpo: ativo, atenderClientes, botToken (do @BotFather; criptografado; vazio mantém). Ativar valida o token na API do Telegram e registra o webhook (setWebhook); desativar remove o webhook. Restrito a admin.","chama":["saveTelegramConfig"],"admin":true,"corpo":[{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"atenderClientes","tipo":"boolean | undefined","opcional":true},{"nome":"botToken","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/telegram/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/whatsapp/evolution",
    metodos: {"GET":{"descricao":"Consulta o estado da conexão do XERP WhatsApp (Evolution) da empresa: indisponivel, nao_provisionado, connecting, disconnected ou connected.","chama":["evolutionOperacionalDisponivel","getWhatsappRuntime","instanciaEvolutionValida","conexaoEvolution"],"modulo":"configuracoes"},"POST":{"descricao":"Gerencia a conexão XERP WhatsApp (Evolution). Corpo: acao = conectar (cria a instância na 1ª vez e devolve QR Code), desconectar (logout do número) ou remover (apaga a instância no servidor e o vínculo; irreversível). Restrito a admin; exige mesma origem.","chama":["evolutionOperacionalDisponivel","getWhatsappRuntime","instanciaEvolutionValida","removerInstanciaEvolution","desvincularInstanciaEvolution","desconectarEvolution","conexaoEvolution","provisionarInstanciaEvolution"],"admin":true,"corpo":[{"nome":"acao","tipo":"Acao | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/whatsapp/evolution/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/whatsapp",
    metodos: {"GET":{"descricao":"Config WhatsApp da empresa (Z-API, XERP WhatsApp/Evolution ou Zernio) — sem expor segredos, só indicadores.","chama":["evolutionOperacionalDisponivel","instanciaEvolutionValida"],"modulo":"configuracoes"},"POST":{"descricao":"Salva a configuração de WhatsApp da empresa. Corpo: provedor (ZAPI|EVOLUTION|ZERNIO), ativo, atenderClientes; Z-API: instanceId, token, clientToken; Zernio: zernioApiKey, zernioAccountId, zernioTemplateNome/Idioma. Segredos criptografados (vazio mantém). Exige módulo WhatsApp liberado. Restrito a admin.","chama":["evolutionOperacionalDisponivel","saveWhatsappConfig"],"admin":true,"corpo":[{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"provedor","tipo":"string | undefined","opcional":true},{"nome":"instanceId","tipo":"string | undefined","opcional":true},{"nome":"token","tipo":"string | undefined","opcional":true},{"nome":"clientToken","tipo":"string | undefined","opcional":true},{"nome":"atenderClientes","tipo":"boolean | undefined","opcional":true},{"nome":"zernioApiKey","tipo":"string | undefined","opcional":true},{"nome":"zernioAccountId","tipo":"string | undefined","opcional":true},{"nome":"zernioTemplateNome","tipo":"string | undefined","opcional":true},{"nome":"zernioTemplateIdioma","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/whatsapp/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/whatsapp/telefones/[id]",
    metodos: {"DELETE":{"descricao":"Remove um telefone autorizado (escopado por tenant+empresa).","admin":true}},
    carregar: () => import("@/app/api/erp/configuracoes/whatsapp/telefones/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/whatsapp/telefones",
    metodos: {"GET":{"descricao":"Telefones autorizados (vendedor/gestor) que podem operar o agente pelo WhatsApp.","modulo":"configuracoes"},"POST":{"descricao":"Autoriza um telefone a operar o agente pelo WhatsApp nesta empresa. Corpo: telefone (com DDD, só dígitos são usados), nome, role (GESTOR|VENDEDOR, padrão VENDEDOR). Único por empresa. Restrito a admin.","admin":true,"corpo":[{"nome":"telefone","tipo":"string | undefined","opcional":true},{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"role","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/configuracoes/whatsapp/telefones/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/configuracoes/whatsapp/zernio",
    metodos: {"GET":{"descricao":"Descoberta para o setup da Zernio: lista as contas WhatsApp conectadas e (dado um accountId) os templates aprovados da WABA — a tela usa para preencher os selects sem digitação manual. Usa a API key JÁ SALVA (criptografada); não aceita key vinda do cliente.","chama":["getWhatsappRuntime","zernioListarContas","zernioListarTemplates"],"modulo":"configuracoes","query":["accountId"]}},
    carregar: () => import("@/app/api/erp/configuracoes/whatsapp/zernio/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/aditivos",
    metodos: {"POST":{"descricao":"Registra termo aditivo no contrato: numero, tipo (PRAZO | VALOR | PRAZO_VALOR | SUPRESSAO | REAJUSTE | APOSTILAMENTO | OUTRO), dataAssinatura (AAAA-MM-DD), valor (acréscimo; supressão vira negativo), novaVigenciaFim (obrigatória em aditivo de prazo), descricao.","chama":["escopoContratos","adicionarAditivo","statusErroContrato"]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/aditivos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/anexos/[anexoId]",
    metodos: {"GET":{"descricao":"Baixa (ou abre no navegador) um anexo do contrato. ?download=1 força o download.","chama":["escopoContratos","baixarAnexo","statusErroContrato"],"query":["download"]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/anexos/[anexoId]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/anexos",
    metodos: {"POST":{"descricao":"Anexa um arquivo ao contrato (multipart/form-data): campo \"file\" (PDF, ou foto PNG/JPEG do documento, até 10 MB) e \"tipoDocumento\" (CONTRATO | ADITIVO | EMPENHO | EDITAL | ATA | OUTRO). O tipo é conferido pela assinatura do arquivo; o mesmo arquivo não é anexado duas vezes.","chama":["escopoContratos","anexarArquivo","statusErroContrato"],"multipart":["content-length","file","tipoDocumento"]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/anexos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/empenhos",
    metodos: {"POST":{"descricao":"Registra nota de empenho do órgão no contrato: numero (ex.: 2026NE000123), data (AAAA-MM-DD), valor (anulação de empenho = valor negativo), descricao.","chama":["escopoContratos","adicionarEmpenho","statusErroContrato"]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/empenhos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/itens/[itemId]",
    metodos: {"DELETE":{"descricao":"Exclui um aditivo (?tipo=aditivo), empenho (?tipo=empenho) ou anexo (?tipo=anexo) lançado por engano no contrato.","chama":["escopoContratos","excluirItemContrato","statusErroContrato"],"query":["tipo"]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/itens/[itemId]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]/notas",
    metodos: {"POST":{"descricao":"Vincula notas fiscais emitidas (NF-e/NFS-e) ao contrato: { notaIds: string[], vincular: true }. Com vincular=false desvincula. As notas vinculadas contam como faturado do contrato (e, se for obra, definem a modalidade da empreitada na apuração do Lucro Presumido).","chama":["escopoContratos","vincularNotasContrato","statusErroContrato"],"corpo":[{"nome":"notaIds","tipo":"unknown","opcional":true},{"nome":"vincular","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/contratos/[id]/notas/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/[id]",
    metodos: {"GET":{"descricao":"Detalhe do contrato: indicadores (saldo, empenhado, faturado, recebido, vencimento), aditivos, empenhos, todas as notas vinculadas (com valor recebido de cada uma) e \"sugestoes\": notas autorizadas do mesmo cliente/CNPJ ainda sem contrato, para vincular. Somente leitura.","chama":["escopoContratos","detalheContrato","statusErroContrato"]},"PUT":{"descricao":"Atualiza o contrato (mesmos campos do cadastro; envie o cadastro completo). ativo=false encerra o contrato (sai dos alertas de vencimento).","chama":["escopoContratos","salvarContrato","statusErroContrato"],"corpo":[{"nome":"id","tipo":"unknown","opcional":true},{"nome":"numero","tipo":"unknown","opcional":true},{"nome":"descricao","tipo":"unknown","opcional":true},{"nome":"tipoObjeto","tipo":"unknown","opcional":true},{"nome":"clienteId","tipo":"unknown","opcional":true},{"nome":"contratante","tipo":"unknown","opcional":true},{"nome":"documento","tipo":"unknown","opcional":true},{"nome":"modalidade","tipo":"unknown","opcional":true},{"nome":"modalidadeLicitacao","tipo":"unknown","opcional":true},{"nome":"numeroLicitacao","tipo":"unknown","opcional":true},{"nome":"numeroProcesso","tipo":"unknown","opcional":true},{"nome":"valorGlobal","tipo":"unknown","opcional":true},{"nome":"dataAssinatura","tipo":"unknown","opcional":true},{"nome":"vigenciaInicio","tipo":"unknown","opcional":true},{"nome":"vigenciaFim","tipo":"unknown","opcional":true},{"nome":"gestorContrato","tipo":"unknown","opcional":true},{"nome":"avisoDiasAntes","tipo":"unknown","opcional":true},{"nome":"observacoes","tipo":"unknown","opcional":true},{"nome":"ativo","tipo":"unknown","opcional":true}],"corpoTipo":"SalvarContratoInput"}},
    carregar: () => import("@/app/api/erp/contratos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos/config",
    metodos: {"GET":{"descricao":"Configuração do módulo Contratos da empresa: whatsappTelefone que recebe o aviso de vencimento (vazio = só o sino do ERP).","chama":["escopoContratos","lerConfigContratos","statusErroContrato"]},"PUT":{"descricao":"Salva o WhatsApp do aviso de vencimento: { whatsappTelefone: \"71999998888\" } (vazio desliga).","chama":["escopoContratos","salvarConfigContratos","statusErroContrato"],"corpo":[{"nome":"whatsappTelefone","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/contratos/config/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/contratos",
    metodos: {"GET":{"descricao":"Lista os contratos da empresa (licitações/órgãos e contratos de obra) com valor atualizado pelos aditivos, empenhado, faturado (notas autorizadas vinculadas), recebido, saldos, % executado, vigência atual, dias para vencer, situação (VIGENTE, VENCENDO, VENCIDO, ENCERRADO, SEM_VIGENCIA) e alertas. Vencidos e vencendo vêm primeiro. Somente leitura.","chama":["escopoContratos","listarContratos","statusErroContrato"]},"POST":{"descricao":"Cadastra um contrato. Campos: numero (obrigatório, único na empresa), descricao (objeto), tipoObjeto (OBRA | SERVICO | FORNECIMENTO), clienteId (órgão contratante cadastrado como cliente) ou contratante + documento (CNPJ), modalidade (empreitada: TOTAL | PARCIAL | ADMINISTRACAO, só obra), modalidadeLicitacao (PREGAO_ELETRONICO, PREGAO_PRESENCIAL, CONCORRENCIA, TOMADA_PRECOS, CONVITE, DISPENSA, INEXIGIBILIDADE, ADESAO_ATA, CHAMAMENTO, OUTRA), numeroLicitacao, numeroProcesso, valorGlobal, dataAssinatura, vigenciaInicio, vigenciaFim (AAAA-MM-DD), gestorContrato, avisoDiasAntes (padrão 60), obser…","chama":["escopoContratos","salvarContrato","statusErroContrato"],"corpo":[{"nome":"id","tipo":"unknown","opcional":true},{"nome":"numero","tipo":"unknown","opcional":true},{"nome":"descricao","tipo":"unknown","opcional":true},{"nome":"tipoObjeto","tipo":"unknown","opcional":true},{"nome":"clienteId","tipo":"unknown","opcional":true},{"nome":"contratante","tipo":"unknown","opcional":true},{"nome":"documento","tipo":"unknown","opcional":true},{"nome":"modalidade","tipo":"unknown","opcional":true},{"nome":"modalidadeLicitacao","tipo":"unknown","opcional":true},{"nome":"numeroLicitacao","tipo":"unknown","opcional":true},{"nome":"numeroProcesso","tipo":"unknown","opcional":true},{"nome":"valorGlobal","tipo":"unknown","opcional":true},{"nome":"dataAssinatura","tipo":"unknown","opcional":true},{"nome":"vigenciaInicio","tipo":"unknown","opcional":true},{"nome":"vigenciaFim","tipo":"unknown","opcional":true},{"nome":"gestorContrato","tipo":"unknown","opcional":true},{"nome":"avisoDiasAntes","tipo":"unknown","opcional":true},{"nome":"observacoes","tipo":"unknown","opcional":true},{"nome":"ativo","tipo":"unknown","opcional":true}],"corpoTipo":"SalvarContratoInput"}},
    carregar: () => import("@/app/api/erp/contratos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos/consultar",
    metodos: {"POST":{"descricao":"Consulta de crédito (DEBITA a carteira). Body: { documento, clienteId?, forcar? }.","chama":["consultarCredito"],"modulo":"financeiro","corpo":[{"nome":"documento","tipo":"string"},{"nome":"clienteId","tipo":"string | null | undefined","opcional":true},{"nome":"forcar","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/creditos/consultar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos/consultas/[id]/laudo",
    metodos: {"GET":{"descricao":"Laudo PRÓPRIO da consulta de crédito em PDF (gerado do resultado guardado — sem novo custo).","chama":["gerarLaudoCreditoPdf"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/creditos/consultas/[id]/laudo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos/recarga/[id]",
    metodos: {"GET":{"descricao":"Verifica no Asaas se a recarga foi paga e credita a carteira (fallback do webhook).","chama":["sincronizarRecarga"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/creditos/recarga/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos/recarga",
    metodos: {"POST":{"descricao":"Cria uma recarga da carteira via Pix (Asaas) e devolve o QR. Body: { valor }.","chama":["criarRecarga"],"modulo":"financeiro","corpo":[{"nome":"valor","tipo":"number"}]}},
    carregar: () => import("@/app/api/erp/creditos/recarga/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos",
    metodos: {"GET":{"descricao":"Saldo da carteira de créditos + histórico de recargas do tenant.","chama":["getCarteira","listarRecargas"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/creditos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/creditos/solicitar-liberacao",
    metodos: {"POST":{"descricao":"Vendedor bloqueado em venda faturada/limite pede LIBERAÇÃO ao financeiro — notifica o setor financeiro (sino) com link para o cadastro do cliente. Body: { clienteId, motivo? }.","chama":["notificar"],"corpo":[{"nome":"clienteId","tipo":"string"},{"nome":"motivo","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/creditos/solicitar-liberacao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/danfe",
    metodos: {"GET":{"descricao":"DANFE (PDF) da nota de ENTRADA, gerado na hora a partir do XML guardado na importação. Existe para o atalho do contas a pagar: a conta nasce de uma entrada fiscal, e quem está conferindo o pagamento quer ver a nota sem sair da tela. Entrada lançada à mão não tem XML, então não tem DANFE — o atalho nem aparece nesse caso.","chama":["gerarDanfePdf"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/danfe/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/estornar",
    metodos: {"POST":{"descricao":"Estorna uma entrada fiscal ja processada (status ESTOQUE_PROCESSADO): da saida do estoque lancado, recalcula o custo medio, cancela as contas a pagar em aberto e marca a entrada como ESTORNADA. Corpo opcional: motivo. Bloqueado se alguma conta a pagar da nota ja foi paga. Irreversivel (nao reprocessa).","chama":["reverseFiscalEntry"],"modulo":"entradas-fiscais","corpo":[{"nome":"motivo","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/estornar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/ia/finalidades",
    metodos: {"POST":{"descricao":"Sugere por IA a finalidade de cada item da entrada fiscal (revenda, uso/consumo, imobilizado, industrializacao) a partir de descricao/NCM/CFOP. Apenas retorna sugestoes; nao grava nada.","chama":["suggestFiscalEntryFinalidadesWithAi"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/ia/finalidades/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/ia/fiscal",
    metodos: {"POST":{"descricao":"Sugere dados fiscais (NCM/CEST/categoria) em lote para os itens da entrada sem NCM definido.","chama":["suggestEntryItemsFiscalWithAi"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/ia/fiscal/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/ia/vinculos",
    metodos: {"POST":{"descricao":"Sugere por IA o produto do catalogo a vincular a cada item da entrada fiscal (itemId, produtoId, confianca, motivo). Apenas retorna sugestoes; nao grava nada.","chama":["suggestFiscalEntryLinksWithAi"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/ia/vinculos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]/processar",
    metodos: {"POST":{"descricao":"Processa (lanca) a entrada fiscal conferida: cria/atualiza produtos, da entrada no estoque com custo medio, gera contas a pagar pelas parcelas e cria bens no CIAP para itens imobilizados. Corpo opcional: installments (parcelas), custosExternos. So para status AGUARDANDO_CONFERENCIA/CONFERIDA; desfazer exige estorno.","chama":["processFiscalEntry"],"modulo":"entradas-fiscais","corpo":[{"nome":"installments","tipo":"?"},{"nome":"custosExternos","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/processar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/[id]",
    metodos: {"GET":{"descricao":"Detalha uma entrada fiscal (NF-e de entrada) para conferencia: fornecedor, itens com impostos e vinculos de produto, parcelas e totais.","chama":["getFiscalEntryDraft"],"modulo":"entradas-fiscais"},"DELETE":{"descricao":"Exclui uma entrada fiscal ainda nao processada, com itens, parcelas, contas a pagar e o XML importado; remove tambem produtos criados automaticamente por ela que nao tenham outro uso. Entrada ja processada (ESTOQUE_PROCESSADO) precisa ser estornada antes. Irreversivel.","chama":["deleteFiscalEntry"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/distribuicao/[id]/importar",
    metodos: {"POST":{"descricao":"Importa uma NF-e recebida (distribuicao DF-e) como entrada fiscal em conferencia. Se so ha o resumo, envia a Ciencia da Operacao (210210) ou a Confirmacao (210200, fora do prazo) a SEFAZ e baixa o XML completo. Evento de manifestacao na SEFAZ e irreversivel. Idempotente se a nota ja foi importada.","chama":["importDistributedNfe"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/distribuicao/[id]/importar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/distribuicao/[id]/pdf",
    metodos: {"GET":{"descricao":"Baixa o DANFE (PDF, inline) de uma NF-e recebida pela distribuicao DF-e. Exige o XML completo (importe/de ciencia antes se so houver o resumo).","chama":["downloadDistributedNfeDocument"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/distribuicao/[id]/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/distribuicao/[id]/xml",
    metodos: {"GET":{"descricao":"Baixa o XML completo (procNFe) de uma NF-e recebida pela distribuicao DF-e, como anexo .xml. Falha se so houver o resumo da nota.","chama":["downloadDistributedNfeDocument"],"modulo":"entradas-fiscais"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/distribuicao/[id]/xml/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/distribuicao",
    metodos: {"GET":{"descricao":"Lista as NF-e emitidas contra o CNPJ da empresa recebidas pela distribuicao DF-e da SEFAZ (resumos e notas completas, com status de manifestacao/importacao) e a data da ultima sincronizacao.","chama":["listNfeDistributionDocuments"],"modulo":"entradas-fiscais"},"POST":{"descricao":"Sincroniza as NF-e recebidas com a SEFAZ e devolve a lista atualizada. Corpo: mode = \"sync-now\" (sync por NSU + Ciencia 210210 automatica dos resumos pendentes, evento irreversivel), \"force-distribution\", \"history\" (refaz desde o NSU 0) ou omitido (refresh). ignoreWait ignora a espera de consumo indevido (ACBr).","chama":["processarDistribuicaoEmpresa","syncNfeDistribution","refreshNfeDistributionDocuments","listNfeDistributionDocuments"],"modulo":"entradas-fiscais","corpo":[{"nome":"ignoreWait","tipo":"boolean | undefined","opcional":true},{"nome":"mode","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/distribuicao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/divergencias",
    metodos: {"GET":{"descricao":"Varredura de vínculos errados e de finalidades do mês. Só leitura: a correção passa pela rota de vínculos em lote, que já tem auditoria e recálculo de estoque/crédito.","chama":["itensComFinalidade","listarVinculosDivergentes","resumoFinalidadesDoMes"],"modulo":"entradas-fiscais","query":["ano","mes","finalidade"]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/divergencias/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/itens/[itemId]/reclassificar",
    metodos: {"GET":{"descricao":"Prévia do impacto (estoque e SPED) antes de confirmar. Não altera nada.","chama":["isFinalidadeEntrada","simularReclassificacao"],"modulo":"entradas-fiscais","query":["finalidade"]},"PATCH":{"descricao":"Aplica a nova finalidade, refazendo estoque, CFOP, crédito e CIAP.","chama":["isFinalidadeEntrada","reclassificarFinalidadeItem"],"modulo":"entradas-fiscais","corpo":[{"nome":"finalidade","tipo":"string | undefined","opcional":true},{"nome":"cfopEntrada","tipo":"string | null | undefined","opcional":true},{"nome":"motivo","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/itens/[itemId]/reclassificar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/itens/[itemId]/vinculo",
    metodos: {"PUT":{"descricao":"Atualiza o vinculo de UM item da entrada fiscal: produtoId ou criarNovoSku (com precoVenda/precoMinimo/ marca), finalidade e cfopEntrada. Recalcula o credito recuperavel dos impostos do item conforme a finalidade.","chama":["updateFiscalEntryItemLink","isFinalidadeEntrada"],"modulo":"entradas-fiscais","corpo":[{"nome":"produtoId","tipo":"string | null | undefined","opcional":true},{"nome":"criarNovoSku","tipo":"boolean | undefined","opcional":true},{"nome":"precoVenda","tipo":"number | null | undefined","opcional":true},{"nome":"precoVendaPrazo","tipo":"number | null | undefined","opcional":true},{"nome":"precoMinimo","tipo":"number | null | undefined","opcional":true},{"nome":"marca","tipo":"string | null | undefined","opcional":true},{"nome":"finalidade","tipo":"string | null | undefined","opcional":true},{"nome":"cfopEntrada","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/itens/[itemId]/vinculo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/itens/vinculos",
    metodos: {"PUT":{"descricao":"Salva em lote os vinculos dos itens de entradas fiscais. Corpo: links[] (itemId, produtoId ou criarNovoSku, nome, precos, finalidade, cfopEntrada, fatorConversao, unidadeVenda, correcaoFiscal) e recalcularNcmDe[]. Atualiza credito recuperavel dos impostos; em correcao fiscal recalcula o NCM dos produtos afetados.","chama":["isFinalidadeEntrada","produtosAfetadosPelaCorrecao","updateFiscalEntryItemLinks","recalcularNcmDosProdutos"],"modulo":"entradas-fiscais","corpo":[{"nome":"links","tipo":"{ itemId?: string; produtoId?: string | null; criarNovoSku?: boolean; nome?: string | null; precoVenda?: number | null; precoVendaPrazo?: n…","opcional":true},{"nome":"recalcularNcmDe","tipo":"string[] | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/itens/vinculos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/manual",
    metodos: {"POST":{"descricao":"Lanca manualmente uma nota de entrada sem XML: fornecedor, cabecalho (numero, serie, chave, datas, frete/desconto), itens (produtoId ou precoVenda para novo SKU, finalidade, impostos) e parcelas. Cria a entrada em AGUARDANDO_CONFERENCIA; estoque e contas a pagar so ao processar.","chama":["createManualFiscalEntry"],"modulo":"entradas-fiscais","corpo":[{"nome":"fornecedor","tipo":"{ id?: string | null; documento?: string | null; razaoSocial?: string | null; uf?: string | null; }"},{"nome":"numero","tipo":"string | null | undefined","opcional":true},{"nome":"serie","tipo":"string | null | undefined","opcional":true},{"nome":"modelo","tipo":"string | null | undefined","opcional":true},{"nome":"chaveAcesso","tipo":"string | null | undefined","opcional":true},{"nome":"cfopPrincipal","tipo":"string | null | undefined","opcional":true},{"nome":"emitidaEm","tipo":"string | null | undefined","opcional":true},{"nome":"recebidaEm","tipo":"string | null | undefined","opcional":true},{"nome":"valorFrete","tipo":"number | undefined","opcional":true},{"nome":"valorSeguro","tipo":"number | undefined","opcional":true},{"nome":"valorDesconto","tipo":"number | undefined","opcional":true},{"nome":"outrasDespesas","tipo":"number | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"itens","tipo":"{ codigoFornecedor: string; descricao: string; gtin?: string | null; ncm?: string | null; cest?: string | null; cfop?: string | null; unida…"},{"nome":"parcelas","tipo":"{ numero?: string | null; vencimento?: string | null; valor: number; formaPagamento?: string | null; }[] | undefined","opcional":true}],"corpoTipo":"ManualFiscalEntryInput"}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/manual/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/entradas-fiscais/xml",
    metodos: {"POST":{"descricao":"Importa o XML de uma NF-e de entrada (corpo: xmlText) e cria a entrada fiscal em conferencia, com fornecedor, itens, impostos, parcelas e vinculo automatico de produtos. Reimportar o mesmo XML recria a conferencia pendente. Nao movimenta estoque nem cria contas a pagar (isso e no processar).","chama":["importNfeXml"],"modulo":"entradas-fiscais","corpo":[{"nome":"xmlText","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/entradas-fiscais/xml/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/estoque/ajuste",
    metodos: {"POST":{"descricao":"Ajusta o saldo de um produto para a quantidade informada: gera movimento de ENTRADA ou SAIDA pela diferença (ao custo médio atual) e registra auditoria. Corpo: produtoId, novaQuantidade (saldo final, não a diferença), motivo (mín. 3 caracteres), depositoId opcional (padrão: depósito principal).","chama":["adjustStock"],"modulo":"estoque","corpo":[{"nome":"produtoId","tipo":"string | undefined","opcional":true},{"nome":"depositoId","tipo":"string | undefined","opcional":true},{"nome":"novaQuantidade","tipo":"unknown","opcional":true},{"nome":"motivo","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/estoque/ajuste/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/estoque/transferencia",
    metodos: {"POST":{"descricao":"Transfere um produto entre dois depósitos da empresa: SAIDA na origem e ENTRADA no destino ao mesmo custo unitário. Corpo: produtoId, depositoOrigemId, depositoDestinoId (diferentes), quantidade > 0.","chama":["transferStock"],"modulo":"estoque","corpo":[{"nome":"produtoId","tipo":"string | undefined","opcional":true},{"nome":"depositoOrigemId","tipo":"string | undefined","opcional":true},{"nome":"depositoDestinoId","tipo":"string | undefined","opcional":true},{"nome":"quantidade","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/estoque/transferencia/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/expedicao/[id]/recibo",
    metodos: {"GET":{"descricao":"Recibo de retirada imprimível (80mm, mesma impressora térmica do cupom).","chama":["getRetiradaParaRecibo"]}},
    carregar: () => import("@/app/api/erp/expedicao/[id]/recibo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/expedicao/consultar",
    metodos: {"GET":{"descricao":"Conferência do recibo na expedição: consulta a retirada pelo código impresso.","chama":["consultarRetirada"],"query":["codigo"]}},
    carregar: () => import("@/app/api/erp/expedicao/consultar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/expedicao/entregar",
    metodos: {"POST":{"descricao":"Baixa da retirada na expedição: confere o código e confirma a entrega (total ou parcial — `itens` informa quanto de cada produto está saindo agora).","chama":["confirmarEntregaRetirada"],"corpo":[{"nome":"codigo","tipo":"string | undefined","opcional":true},{"nome":"conferente","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true},{"nome":"itens","tipo":"{ produtoId: string; quantidade: number; }[] | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/expedicao/entregar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/antecipacoes/[id]",
    metodos: {"DELETE":{"descricao":"Desfaz uma antecipação: reabre os títulos, apaga a taxa e devolve o saldo bancário.","chama":["desfazerAntecipacao"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/antecipacoes/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/antecipacoes",
    metodos: {"POST":{"descricao":"Registra uma antecipação de recebíveis: baixa os títulos pelo bruto e lança a taxa como despesa paga.","chama":["criarAntecipacao"],"modulo":"financeiro","corpo":[{"nome":"contaBancariaId","tipo":"string"},{"nome":"contaReceberIds","tipo":"string[]"},{"nome":"valorTaxa","tipo":"number"},{"nome":"dataOperacao","tipo":"string | undefined","opcional":true},{"nome":"instituicao","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/antecipacoes/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/classificacoes/[id]",
    metodos: {"PATCH":{"descricao":"Edita uma classificação financeira (plano de contas gerencial). Só os campos enviados mudam: codigo, nome, grupo, tipo (DESPESA|RECEITA), orcamentoMensal (meta do fechamento) e ativo.","chama":["updateClassificacao"],"modulo":"financeiro","corpo":[{"nome":"codigo","tipo":"string | null | undefined","opcional":true},{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"grupo","tipo":"string | undefined","opcional":true},{"nome":"tipo","tipo":"$Enums.TipoClassificacaoFinanceira | undefined","opcional":true},{"nome":"orcamentoMensal","tipo":"number | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}]},"DELETE":{"descricao":"Exclui a classificação financeira se não houver contas a pagar/receber vinculadas; com vínculos, apenas desativa (preserva o histórico dos relatórios). Retorna { excluida }. A exclusão definitiva é irreversível.","chama":["deleteClassificacao"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/classificacoes/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/classificacoes/backfill",
    metodos: {"POST":{"descricao":"Classifica automaticamente as contas sem classificação (idempotente): entrada fiscal pela finalidade dos itens, demais contas a pagar pela memória do fornecedor, recebíveis de venda/OS pelas receitas padrão.","chama":["backfillClassificacoes"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/classificacoes/backfill/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/classificacoes",
    metodos: {"GET":{"descricao":"Lista as classificações financeiras da empresa (ativas e inativas) com grupo, tipo, orçamento mensal e quantidade de contas vinculadas.","chama":["listClassificacoes"],"modulo":"financeiro"},"POST":{"descricao":"Cria uma classificação financeira. Corpo: nome e grupo obrigatórios (nome único na empresa); opcionais codigo, tipo (DESPESA|RECEITA, padrão DESPESA) e orcamentoMensal (meta do fechamento IDEAL × REAL).","chama":["createClassificacao"],"modulo":"financeiro","corpo":[{"nome":"codigo","tipo":"string | undefined","opcional":true},{"nome":"nome","tipo":"string"},{"nome":"grupo","tipo":"string"},{"nome":"tipo","tipo":"$Enums.TipoClassificacaoFinanceira | undefined","opcional":true},{"nome":"orcamentoMensal","tipo":"number | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/classificacoes/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/classificacoes/seed",
    metodos: {"POST":{"descricao":"Cria o plano de classificações padrão (idempotente — só adiciona as que faltam) e, em seguida, classifica automaticamente as contas EXISTENTES (backfill: entrada fiscal por finalidade, memória do fornecedor, recebíveis de venda/OS) — zero retrabalho para o legado.","chama":["seedPlanoPadrao","backfillClassificacoes"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/classificacoes/seed/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-bancarias/[id]/banco",
    metodos: {"PATCH":{"descricao":"Configura o banco integrado (Sicredi/Itaú) da conta bancária: provedor + credenciais.","chama":["configurarBancoIntegrado"],"modulo":"financeiro","corpo":[{"nome":"bancoIntegrado","tipo":"string | undefined","opcional":true},{"nome":"bancoSandbox","tipo":"boolean | undefined","opcional":true},{"nome":"bancoClientId","tipo":"string | null | undefined","opcional":true},{"nome":"bancoClientSecret","tipo":"string | null | undefined","opcional":true},{"nome":"bancoApiKey","tipo":"string | null | undefined","opcional":true},{"nome":"bancoAcesso","tipo":"string | null | undefined","opcional":true},{"nome":"bancoBeneficiario","tipo":"string | null | undefined","opcional":true},{"nome":"bancoCooperativa","tipo":"string | null | undefined","opcional":true},{"nome":"bancoPosto","tipo":"string | null | undefined","opcional":true},{"nome":"bancoConta","tipo":"string | null | undefined","opcional":true},{"nome":"bancoConvenio","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"ConfigBancoInput"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-bancarias/[id]/banco/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-bancarias/[id]/extrato/lancar",
    metodos: {"POST":{"descricao":"CONCILIAÇÃO MANUAL: lança no ERP uma transação que está só no extrato do banco. Body: { data, descricao, documento?, valor, classificacaoId?, descricaoErp? }.","chama":["lancarLinhaExtrato"],"modulo":"financeiro","corpo":[{"nome":"data","tipo":"string"},{"nome":"descricao","tipo":"string"},{"nome":"documento","tipo":"string | null | undefined","opcional":true},{"nome":"valor","tipo":"number"},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true},{"nome":"descricaoErp","tipo":"string | null | undefined","opcional":true},{"nome":"confirmarSemNota","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-bancarias/[id]/extrato/lancar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-bancarias/[id]/extrato",
    metodos: {"GET":{"descricao":"Extrato do banco (Sicoob) conciliado com os movimentos do ERP. Query: ?mes=&ano=&diaInicial=&diaFinal=","chama":["extratoConciliado"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-bancarias/[id]/extrato/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-bancarias/[id]/sicoob",
    metodos: {"PATCH":{"descricao":"Configura a cobrança Sicoob da conta bancária (client_id, nº do beneficiário, sandbox).","chama":["configurarSicoob"],"modulo":"financeiro","corpo":[{"nome":"sicoobClientId","tipo":"string | null | undefined","opcional":true},{"nome":"sicoobNumeroCliente","tipo":"number | null | undefined","opcional":true},{"nome":"sicoobContaCorrente","tipo":"string | null | undefined","opcional":true},{"nome":"sicoobModalidade","tipo":"number | undefined","opcional":true},{"nome":"sicoobSandbox","tipo":"boolean | undefined","opcional":true},{"nome":"sicoobSandboxToken","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-bancarias/[id]/sicoob/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-bancarias/[id]/sicoob/webhook",
    metodos: {"POST":{"descricao":"Ativa o webhook de liquidação da cobrança Sicoob desta conta (baixa em tempo real).","chama":["ativarWebhookCobranca"],"modulo":"financeiro"},"GET":{"descricao":"Situação do webhook desta conta no Sicoob.","chama":["statusWebhookCobranca"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-bancarias/[id]/sicoob/webhook/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/baixar",
    metodos: {"POST":{"descricao":"Baixa (total ou parcial) uma conta a pagar: debita o saldo da conta bancária, cria o movimento financeiro e marca PAGO/PARCIAL. Corpo: valor (até o saldo devedor), contaBancariaId obrigatório; opcionais juros, multa, descontoBaixa, dataPagamento, formaPagamento. Se a conta for um CARTAO, lança a compra na fatura (parcelas); quitar a conta de uma fatura devolve o limite.","chama":["settlePayable"],"modulo":"financeiro","corpo":[{"nome":"valor","tipo":"number"},{"nome":"juros","tipo":"number | undefined","opcional":true},{"nome":"multa","tipo":"number | undefined","opcional":true},{"nome":"descontoBaixa","tipo":"number | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | undefined","opcional":true},{"nome":"dataPagamento","tipo":"string | undefined","opcional":true},{"nome":"maquinaCartaoId","tipo":"string | null | undefined","opcional":true},{"nome":"bandeira","tipo":"string | null | undefined","opcional":true},{"nome":"parcelas","tipo":"number | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/baixar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/classificacao",
    metodos: {"PATCH":{"descricao":"Define/remove a classificação financeira de uma conta a pagar (null limpa).","chama":["setClassificacaoConta"],"modulo":"financeiro","corpo":[{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/classificacao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/estornar",
    metodos: {"GET":{"descricao":"Lista as baixas do título (para a UI escolher qual estornar).","chama":["listBaixasPayable"],"modulo":"financeiro"},"POST":{"descricao":"ESTORNA a baixa de uma conta a pagar (total, ou só uma baixa via movimentoId).","chama":["estornarBaixaPayable"],"modulo":"financeiro","corpo":[{"nome":"movimentoId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/estornar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/forma-pagamento",
    metodos: {"PATCH":{"descricao":"Corrige só o rótulo da forma de pagamento — vale também para conta já paga.","chama":["corrigirFormaPagamento"],"modulo":"financeiro","corpo":[{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/forma-pagamento/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/parcelar",
    metodos: {"POST":{"descricao":"Quebra uma conta a pagar em N parcelas (a original vira a 1ª).","chama":["splitPayable"],"modulo":"financeiro","corpo":[{"nome":"parcelas","tipo":"number | undefined","opcional":true},{"nome":"primeiroVencimento","tipo":"string | undefined","opcional":true},{"nome":"intervaloDias","tipo":"number | undefined","opcional":true},{"nome":"valores","tipo":"number[] | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/parcelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]/recibo",
    metodos: {"GET":{"descricao":"Recibo já emitido desta conta (se houver).","chama":["reciboDaConta"],"modulo":"financeiro"},"POST":{"descricao":"Emite o recibo de pagamento da conta (ou devolve o que já existe).","chama":["emitirRecibo"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/recibo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/[id]",
    metodos: {"DELETE":{"descricao":"EXCLUIR conta a pagar (sem pagamento) — restrito a perfil ADMIN (gate de servidor).","chama":["deletePayable"],"admin":true},"PATCH":{"descricao":"EDITAR conta a pagar em aberto (vencimento, valor, forma, conta, documento, fornecedor). Exige o módulo financeiro — não é ação de ADMIN como a exclusão: corrigir o vencimento de uma nota de entrada é rotina de quem concilia, e tudo fica auditado.","chama":["editPayable"],"modulo":"financeiro","corpo":[{"nome":"descricao","tipo":"string | undefined","opcional":true},{"nome":"valor","tipo":"number | undefined","opcional":true},{"nome":"vencimento","tipo":"string | Date | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"numeroDocumento","tipo":"string | null | undefined","opcional":true},{"nome":"fornecedorId","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"EditPayableInput"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar/baixar-lote",
    metodos: {"POST":{"descricao":"Baixa várias contas a pagar na mesma conta financeira e data (fechamento do mês).","chama":["settlePayablesEmLote"],"modulo":"financeiro","corpo":[{"nome":"contaPagarIds","tipo":"string[] | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | undefined","opcional":true},{"nome":"dataPagamento","tipo":"string | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/baixar-lote/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-pagar",
    metodos: {"POST":{"descricao":"Cria uma conta a pagar avulsa (origem MANUAL, status ABERTO). Corpo: descricao, valor > 0, vencimento (AAAA-MM-DD); opcionais fornecedorId, classificacaoId, contaBancariaId (conta/cartão previsto), formaPagamento, numeroDocumento, observacoes. Não move saldo: isso só ocorre na baixa.","chama":["createPayable"],"modulo":"financeiro","corpo":[{"nome":"descricao","tipo":"string"},{"nome":"fornecedorId","tipo":"string | undefined","opcional":true},{"nome":"valor","tipo":"number"},{"nome":"vencimento","tipo":"string"},{"nome":"formaPagamento","tipo":"string | undefined","opcional":true},{"nome":"numeroDocumento","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-pagar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/baixar",
    metodos: {"POST":{"descricao":"Baixa (total ou parcial) uma conta a receber: credita o saldo da conta bancária, cria o movimento financeiro e marca PAGO/PARCIAL. Corpo: valor (até o saldo em aberto), contaBancariaId obrigatório; opcionais juros, multa, descontoBaixa, dataPagamento, formaPagamento e dados de cartão (maquinaCartaoId, bandeira, parcelas).","chama":["settleReceivable"],"modulo":"financeiro","corpo":[{"nome":"valor","tipo":"number"},{"nome":"juros","tipo":"number | undefined","opcional":true},{"nome":"multa","tipo":"number | undefined","opcional":true},{"nome":"descontoBaixa","tipo":"number | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | undefined","opcional":true},{"nome":"dataPagamento","tipo":"string | undefined","opcional":true},{"nome":"maquinaCartaoId","tipo":"string | null | undefined","opcional":true},{"nome":"bandeira","tipo":"string | null | undefined","opcional":true},{"nome":"parcelas","tipo":"number | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/baixar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto/baixar",
    metodos: {"POST":{"descricao":"Baixa (cancela) o boleto NO BANCO — deixa de ser pagável; o título permanece no ERP.","chama":["baixarBoletoNoBanco"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/baixar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto/enviar",
    metodos: {"POST":{"descricao":"Envia o boleto (PDF + linha digitável) ao cliente por e-mail e/ou WhatsApp.","chama":["enviarBoleto"],"modulo":"financeiro","corpo":[{"nome":"canais","tipo":"CanalEnvio[] | undefined","opcional":true},{"nome":"email","tipo":"string | null | undefined","opcional":true},{"nome":"telefone","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/enviar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto/pdf",
    metodos: {"GET":{"descricao":"2ª via do boleto em PDF.","chama":["pdfDoBoleto"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto/prorrogar",
    metodos: {"POST":{"descricao":"Prorroga o vencimento do boleto no banco (e do título no ERP). Body: { vencimento: \"YYYY-MM-DD\" }.","chama":["prorrogarBoletoNoBanco"],"modulo":"financeiro","corpo":[{"nome":"vencimento","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/prorrogar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto",
    metodos: {"POST":{"descricao":"Registra o boleto Sicoob deste título.","chama":["gerarBoletoParaRecebivel"],"modulo":"financeiro","corpo":[{"nome":"contaBancariaId","tipo":"string"}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/boleto/sincronizar",
    metodos: {"POST":{"descricao":"Consulta a situação do boleto no Sicoob; liquidado → baixa o título automaticamente.","chama":["sincronizarBoleto"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/boleto/sincronizar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/classificacao",
    metodos: {"PATCH":{"descricao":"Define/remove a classificação financeira de uma conta a receber (null limpa).","chama":["setClassificacaoConta"],"modulo":"financeiro","corpo":[{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/classificacao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/estornar",
    metodos: {"GET":{"descricao":"Lista as baixas do título (para a UI escolher qual estornar).","chama":["listBaixasReceivable"],"modulo":"financeiro"},"POST":{"descricao":"ESTORNA a baixa de uma conta a receber (total, ou só uma baixa via movimentoId).","chama":["estornarBaixaReceivable"],"modulo":"financeiro","corpo":[{"nome":"movimentoId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/estornar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]/pix/devolver",
    metodos: {"POST":{"descricao":"DEVOLVE o Pix recebido do título (valor total, via API BACEN) e estorna a baixa no ERP. Movimenta dinheiro de volta ao pagador — restrito a ADMIN.","chama":["devolverPixDoTitulo"],"admin":true}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/pix/devolver/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber/[id]",
    metodos: {"DELETE":{"descricao":"EXCLUIR conta a receber (sem recebimento e sem boleto ativo) — restrito a ADMIN.","chama":["deleteReceivable"],"admin":true}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/contas-receber",
    metodos: {"POST":{"descricao":"Cria uma conta a receber avulsa (origem MANUAL, status ABERTO) para um cliente da empresa. Corpo: descricao, clienteId, valor > 0, vencimento (AAAA-MM-DD); opcionais classificacaoId, formaPagamento, numeroDocumento, observacoes. Não emite boleto nem move saldo.","chama":["createReceivable"],"modulo":"financeiro","corpo":[{"nome":"descricao","tipo":"string"},{"nome":"clienteId","tipo":"string"},{"nome":"valor","tipo":"number"},{"nome":"vencimento","tipo":"string"},{"nome":"formaPagamento","tipo":"string | undefined","opcional":true},{"nome":"numeroDocumento","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/contas-receber/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/duplicidades",
    metodos: {"GET":{"descricao":"Pares de contas a pagar que parecem a mesma despesa lançada duas vezes.","chama":["listarDespesasDuplicadas"],"modulo":"financeiro"},"POST":{"descricao":"Mescla o par: move os vínculos para a conta que fica e apaga a duplicada.","chama":["mesclarDespesasDuplicadas"],"modulo":"financeiro","corpo":[{"nome":"manterId","tipo":"string | undefined","opcional":true},{"nome":"removerId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/duplicidades/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/emprestimos/[id]",
    metodos: {"GET":{"descricao":"Detalhe do contrato com o cronograma completo (parcelas pagas/abertas, juros, saldo devedor).","chama":["getEmprestimoDetalhe"],"modulo":"financeiro"},"DELETE":{"descricao":"Cancela o contrato (parcelas em aberto viram CANCELADO; as pagas ficam no histórico).","chama":["cancelarEmprestimo"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/emprestimos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/emprestimos",
    metodos: {"GET":{"descricao":"Lista os contratos de empréstimo/financiamento da empresa com saldo devedor, parcelas pagas e vencidas e próxima parcela (calculados pelo cronograma PRICE/SAC/parcela informada). Somente leitura.","chama":["listEmprestimos"],"modulo":"financeiro"},"POST":{"descricao":"Cria o contrato e gera as parcelas em aberto no contas a pagar.","chama":["createEmprestimo"],"modulo":"financeiro","corpo":[{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"instituicao","tipo":"string"},{"nome":"fornecedorId","tipo":"string | null | undefined","opcional":true},{"nome":"numeroContrato","tipo":"string | null | undefined","opcional":true},{"nome":"dataContratacao","tipo":"string"},{"nome":"valorPrincipal","tipo":"number"},{"nome":"taxaJurosMensal","tipo":"number | undefined","opcional":true},{"nome":"sistemaAmortizacao","tipo":"SistemaAmortizacao"},{"nome":"totalParcelas","tipo":"number"},{"nome":"parcelasJaPagas","tipo":"number | undefined","opcional":true},{"nome":"valorParcela","tipo":"number | null | undefined","opcional":true},{"nome":"primeiroVencimento","tipo":"string"},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"Body"}},
    carregar: () => import("@/app/api/erp/financeiro/emprestimos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/emprestimos/simular",
    metodos: {"POST":{"descricao":"SIMULAÇÃO do cronograma (mesmo cálculo da criação — fonte única): a tela mostra as parcelas, juros, amortização e saldo devedor ANTES de salvar o contrato.","chama":["calcularCronograma"],"modulo":"financeiro","corpo":[{"nome":"valorPrincipal","tipo":"number"},{"nome":"taxaJurosMensal","tipo":"number | undefined","opcional":true},{"nome":"sistemaAmortizacao","tipo":"SistemaAmortizacao"},{"nome":"totalParcelas","tipo":"number"},{"nome":"valorParcela","tipo":"number | null | undefined","opcional":true},{"nome":"primeiroVencimento","tipo":"string"},{"nome":"parcelasJaPagas","tipo":"number | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/emprestimos/simular/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/faturas-cartao/[id]/fechar",
    metodos: {"POST":{"descricao":"Fecha o ciclo e gera a conta a pagar do vencimento.","chama":["fecharFaturaCartao"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/faturas-cartao/[id]/fechar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/faturas-cartao/[id]/reabrir",
    metodos: {"POST":{"descricao":"Desfaz um fechamento prematuro (só enquanto a conta gerada não tiver pagamento).","chama":["reabrirFaturaCartao"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/faturas-cartao/[id]/reabrir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/ofx/conciliar",
    metodos: {"POST":{"descricao":"Vincula linha(s) do extrato a título(s) e dá a baixa com a data/valor do banco.","chama":["reabrirLinha","conciliarLote","conciliarLinha"],"modulo":"financeiro","corpo":[{"nome":"linhaId","tipo":"string | undefined","opcional":true},{"nome":"contaPagarId","tipo":"string | null | undefined","opcional":true},{"nome":"contaReceberId","tipo":"string | null | undefined","opcional":true},{"nome":"vinculos","tipo":"{ linhaId: string; contaPagarId?: string | null; contaReceberId?: string | null; }[] | undefined","opcional":true},{"nome":"reabrir","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/ofx/conciliar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/ofx/criar",
    metodos: {"POST":{"descricao":"Cria a conta a pagar/receber a partir da linha do extrato e já vincula (sai quitada).","chama":["criarLancamentoDaLinha"],"modulo":"financeiro","corpo":[{"nome":"linhaId","tipo":"string | undefined","opcional":true},{"nome":"descricao","tipo":"string | undefined","opcional":true},{"nome":"fornecedorId","tipo":"string | null | undefined","opcional":true},{"nome":"clienteId","tipo":"string | null | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/ofx/criar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/ofx/ignorar",
    metodos: {"POST":{"descricao":"Marca a linha do extrato como ignorada (transferência própria, estorno, aplicação).","chama":["ignorarLinha"],"modulo":"financeiro","corpo":[{"nome":"linhaId","tipo":"string | undefined","opcional":true},{"nome":"motivo","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/ofx/ignorar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/ofx/importar",
    metodos: {"POST":{"descricao":"Importa um extrato/fatura em OFX para a conta financeira escolhida.","chama":["importarOfx"],"modulo":"financeiro","multipart":["file","contaBancariaId"]},"DELETE":{"descricao":"Desfaz uma importação inteira (arquivo na conta errada). Query: ?id=<importacaoId>","chama":["excluirImportacao"],"modulo":"financeiro","query":["id"]}},
    carregar: () => import("@/app/api/erp/financeiro/ofx/importar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/ofx/linhas",
    metodos: {"GET":{"descricao":"Linhas do extrato importado com os títulos sugeridos. Query: ?conta=&de=&ate=&todas=1","chama":["linhasPendentes","resumoExtratoOfx","listarImportacoes"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/ofx/linhas/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/recibos/[id]/pdf",
    metodos: {"GET":{"descricao":"PDF do recibo (duas vias na mesma folha).","chama":["pdfDoRecibo"],"modulo":"financeiro"}},
    carregar: () => import("@/app/api/erp/financeiro/recibos/[id]/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/recorrentes/[id]",
    metodos: {"PATCH":{"descricao":"Pausa/reativa/encerra a recorrência. Body: { status: \"ATIVA\" | \"PAUSADA\" | \"ENCERRADA\" }.","chama":["alterarStatusRecorrencia"],"modulo":"financeiro","corpo":[{"nome":"status","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/recorrentes/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/financeiro/recorrentes",
    metodos: {"GET":{"descricao":"Lista as despesas recorrentes (aluguel, assinaturas etc.) com fornecedor, classificação, periodicidade, status, ocorrências geradas/pagas, total pago no ano e próxima ocorrência em aberto. Somente leitura.","chama":["listRecorrencias"],"modulo":"financeiro"},"POST":{"descricao":"Cria a despesa recorrente e já materializa as competências devidas no contas a pagar.","chama":["createRecorrencia"],"modulo":"financeiro","corpo":[{"nome":"descricao","tipo":"string"},{"nome":"fornecedorId","tipo":"string | null | undefined","opcional":true},{"nome":"valor","tipo":"number"},{"nome":"valorVariavel","tipo":"boolean | undefined","opcional":true},{"nome":"periodicidade","tipo":"string | undefined","opcional":true},{"nome":"diaVencimento","tipo":"number"},{"nome":"dataInicio","tipo":"string"},{"nome":"dataFim","tipo":"string | null | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/financeiro/recorrentes/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/cancelar",
    metodos: {"POST":{"descricao":"Cancela na SEFAZ/Prefeitura uma NF-e, NFC-e ou NFS-e autorizada (prazo: NF-e 24h, NFC-e 30min; NFS-e conforme municipio). Corpo: justificativa (min. 15 caracteres). Irreversivel; cancela GNRE pendente e, se a nota veio de pedido de venda, estorna a venda (estoque e contas a receber).","chama":["cancelNotaFiscal"],"modulo":"fiscal","corpo":[{"nome":"justificativa","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/cancelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/carta-correcao",
    metodos: {"POST":{"descricao":"Registra Carta de Correcao (CC-e) na SEFAZ para NF-e (modelo 55) autorizada, ate 30 dias da autorizacao. Corpo: correcao (min. 15 caracteres). Nao pode alterar valores, impostos ou destinatario. Evento irreversivel.","chama":["createCartaCorrecao"],"modulo":"fiscal","corpo":[{"nome":"correcao","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/carta-correcao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/enviar",
    metodos: {"POST":{"descricao":"Envia a nota fiscal (PDF + XML) ao cliente por e-mail e/ou WhatsApp.","chama":["enviarNotaFiscal"],"modulo":"fiscal","corpo":[{"nome":"canais","tipo":"CanalEnvio[] | undefined","opcional":true},{"nome":"email","tipo":"string | null | undefined","opcional":true},{"nome":"telefone","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/enviar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/pdf",
    metodos: {"GET":{"descricao":"Baixa o PDF (DANFE/DANFSE) da nota via provedor (server-side, requer Bearer).","chama":["downloadNotaFiscalDocumento"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]",
    metodos: {"DELETE":{"descricao":"EXCLUIR nota fiscal sem validade fiscal (rascunho/erro/rejeitada/denegada) — restrito a ADMIN.","chama":["deleteNotaFiscal"],"admin":true}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/sincronizar",
    metodos: {"POST":{"descricao":"Consulta no provedor/SEFAZ/Sistema Nacional o status atual da nota fiscal e atualiza localmente (numero, chave, protocolo, autorizacao ou cancelamento feito por fora). Nao envia nenhum evento.","chama":["syncNotaFiscalStatus"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/sincronizar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/[id]/xml",
    metodos: {"GET":{"descricao":"Baixa o XML autorizado da nota via provedor (server-side, requer Bearer).","chama":["downloadNotaFiscalDocumento"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/[id]/xml/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/cest",
    metodos: {"GET":{"descricao":"CESTs candidatos para um produto: prioriza os vinculados ao NCM; senão busca por descrição.","chama":["searchCest"],"query":["ncm","q"]}},
    carregar: () => import("@/app/api/erp/fiscal/cest/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/configuracao",
    metodos: {"GET":{"descricao":"Retorna a configuracao fiscal da empresa (provedor, ambiente, regime, series, proximo numero por modelo, modelos habilitados, padroes de NFS-e). Segredos aparecem so como indicadores/ultimos digitos.","chama":["getFiscalConfig"],"modulo":"fiscal"},"POST":{"descricao":"Salva a configuracao fiscal da empresa: environment (HOMOLOGACAO/PRODUCAO), regime, series, proximo numero de producao, modelos habilitados, CSC da NFC-e e padroes de NFS-e. Envie o objeto completo: campos omitidos voltam ao padrao (active omitido desativa). Afeta toda emissao fiscal da empresa.","chama":["saveFiscalConfig"],"modulo":"fiscal","corpo":[{"nome":"provider","tipo":"$Enums.ProvedorFiscal | undefined","opcional":true},{"nome":"provedorServicos","tipo":"$Enums.ProvedorFiscal | null | undefined","opcional":true},{"nome":"environment","tipo":"$Enums.AmbienteFiscal"},{"nome":"regime","tipo":"$Enums.RegimeTributario"},{"nome":"baseUrl","tipo":"string | undefined","opcional":true},{"nome":"token","tipo":"string | undefined","opcional":true},{"nome":"cscId","tipo":"string | undefined","opcional":true},{"nome":"cscToken","tipo":"string | undefined","opcional":true},{"nome":"nfceIdCsc","tipo":"string | undefined","opcional":true},{"nome":"nfceCsc","tipo":"string | undefined","opcional":true},{"nome":"nfceIdCscProducao","tipo":"string | undefined","opcional":true},{"nome":"nfceCscProducao","tipo":"string | undefined","opcional":true},{"nome":"serieNfe","tipo":"string | undefined","opcional":true},{"nome":"serieNfce","tipo":"string | undefined","opcional":true},{"nome":"serieNfse","tipo":"string | undefined","opcional":true},{"nome":"proximoNumeroNfe","tipo":"number | undefined","opcional":true},{"nome":"proximoNumeroNfce","tipo":"number | undefined","opcional":true},{"nome":"proximoNumeroNfse","tipo":"number | undefined","opcional":true},{"nome":"emitNfe","tipo":"boolean | undefined","opcional":true},{"nome":"emitNfce","tipo":"boolean | undefined","opcional":true},{"nome":"emitNfse","tipo":"boolean | undefined","opcional":true},{"nome":"codigoMunicipioIbge","tipo":"string | undefined","opcional":true},{"nome":"codigoServicoLc116Padrao","tipo":"string | undefined","opcional":true},{"nome":"descricaoServicoPadrao","tipo":"string | undefined","opcional":true},{"nome":"codigoNbsPadrao","tipo":"string | undefined","opcional":true},{"nome":"spedyModoEmissao","tipo":"string | undefined","opcional":true},{"nome":"certificadoInfo","tipo":"string | undefined","opcional":true},{"nome":"nfseAmbienteNacional","tipo":"boolean | null | undefined","opcional":true},{"nome":"ibsCbsNfseAtivo","tipo":"boolean | undefined","opcional":true},{"nome":"nfsePortalUsuario","tipo":"string | null | undefined","opcional":true},{"nome":"nfsePortalSenha","tipo":"string | null | undefined","opcional":true},{"nome":"active","tipo":"boolean | undefined","opcional":true},{"nome":"notes","tipo":"string | undefined","opcional":true}],"corpoTipo":"SaveFiscalConfigInput"}},
    carregar: () => import("@/app/api/erp/fiscal/configuracao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/configuracao/testar",
    metodos: {"POST":{"descricao":"Testa a conexao com o provedor fiscal configurado (token ou certificado A1) e grava o resultado do teste na configuracao. Nao emite nota.","chama":["testFiscalConnection"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/configuracao/testar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/emitir/produto",
    metodos: {"POST":{"descricao":"Emite NF-e ou NFC-e avulsa na SEFAZ (sem pedido de venda). Corpo: modelo, receiver (clienteId ou dados), itens, finalidade, chaveReferenciada (devolucao), retryNotaId, baixarEstoque, contratoId (contrato/licitacao ao qual a nota e faturada; ver /api/erp/contratos). Nota autorizada e irreversivel (so cancelando); com baixarEstoque, baixa estoque (ou da entrada em devolucao).","chama":["emitProductInvoiceAvulsa"],"modulo":"fiscal","corpo":[{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true},{"nome":"finalidade","tipo":"$Enums.FinalidadeNfe | undefined","opcional":true},{"nome":"naturezaOperacao","tipo":"string | undefined","opcional":true},{"nome":"chaveReferenciada","tipo":"string | null | undefined","opcional":true},{"nome":"notaOrigemId","tipo":"string | null | undefined","opcional":true},{"nome":"retryNotaId","tipo":"string | null | undefined","opcional":true},{"nome":"receiver","tipo":"ReceiverInput"},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"frete","tipo":"number | undefined","opcional":true},{"nome":"modalidadeFrete","tipo":"number | null | undefined","opcional":true},{"nome":"transporte","tipo":"{ documento?: string | null; nome?: string | null; inscricaoEstadual?: string | null; enderecoCompleto?: string | null; municipio?: string …","opcional":true},{"nome":"seguro","tipo":"number | undefined","opcional":true},{"nome":"desconto","tipo":"number | undefined","opcional":true},{"nome":"outrasDespesas","tipo":"number | undefined","opcional":true},{"nome":"itens","tipo":"ProductInvoiceItemInput[]"},{"nome":"baixarEstoque","tipo":"boolean | undefined","opcional":true},{"nome":"sendEmailToCustomer","tipo":"boolean | undefined","opcional":true},{"nome":"contratoId","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"ProductInvoiceAvulsaInput"}},
    carregar: () => import("@/app/api/erp/fiscal/emitir/produto/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/emitir/servico",
    metodos: {"POST":{"descricao":"Emite NFS-e avulsa (Sistema Nacional/Prefeitura) sem ordem de servico. Corpo: receiver, servicos[] (descricao, valor, codigo LC 116), aliquotaIss, deducoes, retencoes, obra, substituicao, retryNotaId, contratoId (contrato/licitação ao qual a nota é faturada; ver /api/erp/contratos). Autorizada e irreversivel; em substituicao marca a NFS-e original como SUBSTITUIDA.","chama":["emitServiceInvoiceAvulsa"],"modulo":"fiscal","corpo":[{"nome":"receiver","tipo":"ReceiverInput"},{"nome":"contratoId","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"codigoServicoLc116","tipo":"string | null | undefined","opcional":true},{"nome":"codigoNbs","tipo":"string | null | undefined","opcional":true},{"nome":"aliquotaIss","tipo":"number | null | undefined","opcional":true},{"nome":"deducoes","tipo":"number | null | undefined","opcional":true},{"nome":"baseCalculoIss","tipo":"number | null | undefined","opcional":true},{"nome":"taxationType","tipo":"TaxationTypeIss | null | undefined","opcional":true},{"nome":"servicos","tipo":"{ descricao?: string; valor: number; codigoServicoLc116?: string | null; codigoNbs?: string | null; cClassTrib?: string | null; }[]"},{"nome":"retencoes","tipo":"RetencoesInput | null | undefined","opcional":true},{"nome":"tribIssqnCodigo","tipo":"string | null | undefined","opcional":true},{"nome":"obra","tipo":"ObraInfo | null | undefined","opcional":true},{"nome":"substituicao","tipo":"{ notaSubstituidaId?: string | null; chaveSubstituida: string; cMotivo: string; xMotivo?: string | null; } | null | undefined","opcional":true},{"nome":"retryNotaId","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"ServiceInvoiceAvulsaInput"}},
    carregar: () => import("@/app/api/erp/fiscal/emitir/servico/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/guias/[id]/emitir",
    metodos: {"POST":{"descricao":"Emite a guia no webservice GNRE (linha digitável + PDF salvos na guia).","chama":["emitirGuiaGnre"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/guias/[id]/emitir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/guias/[id]/pdf",
    metodos: {"GET":{"descricao":"PDF da GNRE emitida pelo webservice (guardado na guia).","modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/guias/[id]/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/guias/[id]",
    metodos: {"PATCH":{"descricao":"Atualiza a guia GNRE: { status: \"PAGA\"|\"PENDENTE\"|\"CANCELADA\", numeroGuia?, pagoEm? (ISO) }.","chama":["atualizarGuia"],"modulo":"fiscal","corpo":[{"nome":"status","tipo":"string | undefined","opcional":true},{"nome":"numeroGuia","tipo":"string | null | undefined","opcional":true},{"nome":"pagoEm","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/guias/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/municipios",
    metodos: {"GET":{"descricao":"Municípios de uma UF (para seletor de endereço). Ex.: /api/erp/fiscal/municipios?uf=BA","chama":["listMunicipios"],"query":["uf"]}},
    carregar: () => import("@/app/api/erp/fiscal/municipios/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/nfse/parametros-municipais",
    metodos: {"GET":{"descricao":"Diagnóstico NFS-e nacional: o que o município administra na SEFIN para um código de serviço numa competência (E0312 e afins). GET ?codigo=990101&competencia=2026-09-09[&municipio=2919553] Usa o A1 da empresa (mTLS); município padrão = o do cadastro da empresa.","chama":["getFiscalRuntimeConfig","consultarParametrosMunicipaisNfse"],"modulo":"fiscal","query":["codigo","competencia","municipio"]}},
    carregar: () => import("@/app/api/erp/fiscal/nfse/parametros-municipais/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/pacote-contador",
    metodos: {"GET":{"descricao":"Baixa ZIP com os XMLs das notas fiscais do mes (autorizadas, canceladas e substituidas) do ambiente atual, para enviar ao contador. Query: mes, ano (padrao: mes atual). Inclui resumo e aviso de notas sem XML.","modulo":"fiscal","query":["mes","ano"]}},
    carregar: () => import("@/app/api/erp/fiscal/pacote-contador/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/apuracao",
    metodos: {"GET":{"descricao":"Apuração do IRPJ/CSLL no Lucro Presumido. Query: ?ano=&trimestre= (padrão: trimestre atual).","chama":["apuracaoPresumido","trimestreDoMes"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/apuracao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/config",
    metodos: {"POST":{"descricao":"Regime de reconhecimento da receita: caixa (recebimento) ou competência (emissão).","chama":["salvarRegimeReceita"],"modulo":"fiscal","corpo":[{"nome":"regimeReceitaCaixa","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/config/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/exportar",
    metodos: {"GET":{"descricao":"Exporta em CSV (Excel pt-BR, separador ;) a apuracao do Lucro Presumido com memoria de calculo e notas. Query: tipo=IRPJ_CSLL (periodo = trimestre 1-4) ou PIS_COFINS (periodo = mes 1-12), ano. periodo obrigatorio.","chama":["apuracaoPresumido","apuracaoPisCofins"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/exportar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/fechamento",
    metodos: {"POST":{"descricao":"Fecha o período (guardando o snapshot do que foi apurado) ou reabre. O snapshot é recalculado AQUI, no servidor — nunca vem do cliente.","chama":["reabrirApuracao","apuracaoPisCofins","apuracaoPresumido","fecharApuracao"],"modulo":"fiscal","corpo":[{"nome":"tipo","tipo":"string | undefined","opcional":true},{"nome":"ano","tipo":"number | undefined","opcional":true},{"nome":"periodo","tipo":"number | undefined","opcional":true},{"nome":"observacao","tipo":"string | undefined","opcional":true},{"nome":"reabrir","tipo":"boolean | undefined","opcional":true},{"nome":"motivo","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/fechamento/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/obras",
    metodos: {"GET":{"descricao":"Contratos de obra da empresa (definem a modalidade da empreitada).","chama":["listarObras"],"modulo":"fiscal"},"POST":{"descricao":"Cria ou atualiza um contrato de obra.","chama":["salvarObra"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/obras/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/outras-receitas",
    metodos: {"GET":{"descricao":"Receitas fora de nota fiscal do período. Query: ?ano=&mes= (mês opcional: sem ele, o ano todo).","chama":["listarOutrasReceitas"],"modulo":"fiscal"},"POST":{"descricao":"Cria ou atualiza (com id) uma receita fora de nota fiscal que entra na base do Lucro Presumido. Corpo: descricao, valor (> 0), competencia, tipo (FINANCEIRA, ALUGUEL, GANHO_CAPITAL, OUTRA), observacao.","chama":["salvarOutraReceita"],"modulo":"fiscal"},"DELETE":{"descricao":"Exclui uma receita fora de nota do Lucro Presumido. Query: id. Irreversivel; altera a base de apuracao do periodo (registrado em auditoria).","chama":["excluirOutraReceita"],"modulo":"fiscal","query":["id"]}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/outras-receitas/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/pis-cofins",
    metodos: {"GET":{"descricao":"Apuração mensal de PIS/COFINS. Query: ?ano=&mes= (padrão: mês anterior fechado).","chama":["apuracaoPisCofins"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/pis-cofins/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/presumido/vinculo",
    metodos: {"POST":{"descricao":"Vincula uma nota (medição) a um contrato de obra — ou desvincula com obraId null.","chama":["vincularNotaObra"],"modulo":"fiscal","corpo":[{"nome":"notaId","tipo":"string | undefined","opcional":true},{"nome":"obraId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/presumido/vinculo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/preview",
    metodos: {"POST":{"descricao":"Espelho fiscal da emissão avulsa de produto: calcula os tributos (ICMS/ST/IPI/PIS/COFINS) exatamente como sairiam no XML, sem persistir nem enviar ao provedor.","chama":["previewProductInvoiceAvulsa"],"modulo":"fiscal","corpo":[{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true},{"nome":"finalidade","tipo":"$Enums.FinalidadeNfe | undefined","opcional":true},{"nome":"naturezaOperacao","tipo":"string | undefined","opcional":true},{"nome":"chaveReferenciada","tipo":"string | null | undefined","opcional":true},{"nome":"notaOrigemId","tipo":"string | null | undefined","opcional":true},{"nome":"retryNotaId","tipo":"string | null | undefined","opcional":true},{"nome":"receiver","tipo":"ReceiverInput"},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"frete","tipo":"number | undefined","opcional":true},{"nome":"modalidadeFrete","tipo":"number | null | undefined","opcional":true},{"nome":"transporte","tipo":"{ documento?: string | null; nome?: string | null; inscricaoEstadual?: string | null; enderecoCompleto?: string | null; municipio?: string …","opcional":true},{"nome":"seguro","tipo":"number | undefined","opcional":true},{"nome":"desconto","tipo":"number | undefined","opcional":true},{"nome":"outrasDespesas","tipo":"number | undefined","opcional":true},{"nome":"itens","tipo":"ProductInvoiceItemInput[]"},{"nome":"baixarEstoque","tipo":"boolean | undefined","opcional":true},{"nome":"sendEmailToCustomer","tipo":"boolean | undefined","opcional":true},{"nome":"contratoId","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"ProductInvoiceAvulsaInput"}},
    carregar: () => import("@/app/api/erp/fiscal/preview/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/simples/apuracao",
    metodos: {"GET":{"descricao":"Apuração estimada do Simples/MEI. Query: ?mes=&ano= (padrão: mês atual).","chama":["apuracaoSimples"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/simples/apuracao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/simples/config",
    metodos: {"POST":{"descricao":"Config do Simples da empresa: anexo (1–5) e folha mensal média (Fator R).","chama":["salvarConfigSimples"],"modulo":"fiscal","corpo":[{"nome":"anexo","tipo":"number | null | undefined","opcional":true},{"nome":"anexoServicos","tipo":"number | null | undefined","opcional":true},{"nome":"folhaMensal","tipo":"number | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/fiscal/simples/config/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fiscal/simples/monofasicos",
    metodos: {"POST":{"descricao":"Marca em massa os produtos monofásicos pelo NCM (listas das Leis 10.485/10.147/13.097/9.718).","chama":["detectarMonofasicosPorNcm"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/fiscal/simples/monofasicos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fornecedores/[id]",
    metodos: {"PUT":{"descricao":"Atualiza o cadastro do fornecedor (razaoSocial, documento, IE, contato, endereco, condicaoPagamento, observacoes). So altera os campos enviados; valida CPF/CNPJ e duplicidade. Registra auditoria.","chama":["updateSupplier"],"modulo":"fornecedores","corpo":[{"nome":"razaoSocial","tipo":"string | undefined","opcional":true},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"documento","tipo":"string | undefined","opcional":true},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"email","tipo":"string | undefined","opcional":true},{"nome":"telefone","tipo":"string | undefined","opcional":true},{"nome":"cep","tipo":"string | undefined","opcional":true},{"nome":"logradouro","tipo":"string | undefined","opcional":true},{"nome":"numero","tipo":"string | undefined","opcional":true},{"nome":"complemento","tipo":"string | undefined","opcional":true},{"nome":"bairro","tipo":"string | undefined","opcional":true},{"nome":"cidade","tipo":"string | undefined","opcional":true},{"nome":"uf","tipo":"string | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true}],"corpoTipo":"Partial<CreateSupplierInput>"},"DELETE":{"descricao":"Arquiva o fornecedor (marca ativo=false); nao apaga o registro nem o historico de compras. Audita.","chama":["archiveSupplier"],"modulo":"fornecedores"}},
    carregar: () => import("@/app/api/erp/fornecedores/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/fornecedores",
    metodos: {"POST":{"descricao":"Cadastra um fornecedor ativo. Obrigatorios: razaoSocial e documento (CPF/CNPJ valido, unico). Opcionais: nomeFantasia, inscricaoEstadual, email, telefone, endereco (cep, logradouro, numero, bairro, cidade, uf...), condicaoPagamento, observacoes. Retorna { id }. Registra auditoria.","chama":["createSupplier"],"modulo":"fornecedores","corpo":[{"nome":"razaoSocial","tipo":"string"},{"nome":"nomeFantasia","tipo":"string | undefined","opcional":true},{"nome":"documento","tipo":"string"},{"nome":"inscricaoEstadual","tipo":"string | undefined","opcional":true},{"nome":"email","tipo":"string | undefined","opcional":true},{"nome":"telefone","tipo":"string | undefined","opcional":true},{"nome":"cep","tipo":"string | undefined","opcional":true},{"nome":"logradouro","tipo":"string | undefined","opcional":true},{"nome":"numero","tipo":"string | undefined","opcional":true},{"nome":"complemento","tipo":"string | undefined","opcional":true},{"nome":"bairro","tipo":"string | undefined","opcional":true},{"nome":"cidade","tipo":"string | undefined","opcional":true},{"nome":"uf","tipo":"string | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true}],"corpoTipo":"CreateSupplierInput"}},
    carregar: () => import("@/app/api/erp/fornecedores/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/gastos/[id]/confirmar",
    metodos: {"POST":{"descricao":"Marca um gasto (ex.: cupom lido pela IA) como CONFIRMADO após revisão. Só muda o status; não lança no financeiro.","chama":["confirmarGasto"],"modulo":"gastos"}},
    carregar: () => import("@/app/api/erp/gastos/[id]/confirmar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/gastos/[id]/lancar",
    metodos: {"POST":{"descricao":"Lança o gasto no financeiro (cria conta a pagar quitada). `contaBancariaId` opcional escolhe qual conta é debitada; sem ele, usa a primeira conta ativa.","chama":["lancarGastoNoFinanceiro"],"modulo":"gastos","corpo":[{"nome":"contaBancariaId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/gastos/[id]/lancar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/gastos/[id]",
    metodos: {"PUT":{"descricao":"Revisa um gasto: atualiza estabelecimento, documento (CNPJ), categoria, data, valorTotal, formaPagamento, observacoes. Se itens for enviado, substitui todos os itens do gasto. Não altera o financeiro.","chama":["updateGasto"],"modulo":"gastos","corpo":[{"nome":"estabelecimento","tipo":"string | undefined","opcional":true},{"nome":"documento","tipo":"string | null | undefined","opcional":true},{"nome":"categoria","tipo":"string | undefined","opcional":true},{"nome":"data","tipo":"string | null | undefined","opcional":true},{"nome":"valorTotal","tipo":"number | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"itens","tipo":"{ descricao: string; quantidade?: number | null; valor: number; }[] | undefined","opcional":true}]},"DELETE":{"descricao":"EXCLUIR gasto — restrito a perfil ADMIN.","chama":["deleteGasto"],"admin":true}},
    carregar: () => import("@/app/api/erp/gastos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/gastos/foto",
    metodos: {"POST":{"descricao":"Recebe a foto do cupom (data URL base64), a IA lê e cria o gasto (status PENDENTE para revisão).","chama":["criarGastoDeCupom"],"modulo":"gastos","corpo":[{"nome":"imagem","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/gastos/foto/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/gastos",
    metodos: {"GET":{"descricao":"Lista os gastos (cupons/notas lidos pela IA e lançamentos manuais) dos últimos 90 dias, com itens, categoria, valor, origem, status e confiança da IA.","chama":["listGastos"],"modulo":"gastos"},"POST":{"descricao":"Registra um gasto manual já CONFIRMADO (exige o módulo de gastos liberado para a empresa). Corpo: estabelecimento, valorTotal > 0, categoria; opcionais documento, data, formaPagamento, observacoes, itens [{ descricao, quantidade, valor }]. Não cria conta a pagar.","chama":["criarGastoManual"],"modulo":"gastos","corpo":[{"nome":"estabelecimento","tipo":"string"},{"nome":"documento","tipo":"string | null | undefined","opcional":true},{"nome":"categoria","tipo":"string"},{"nome":"data","tipo":"string | null | undefined","opcional":true},{"nome":"valorTotal","tipo":"number"},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"itens","tipo":"{ descricao: string; quantidade?: number | null; valor: number; }[] | undefined","opcional":true},{"nome":"criadoPor","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/gastos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/inventarios/[id]/cancelar",
    metodos: {"POST":{"descricao":"Cancela um inventário ainda não finalizado, sem ajustar o estoque (as contagens são descartadas). Não pode ser desfeito; inventário FINALIZADO não pode ser cancelado.","chama":["cancelInventory"]}},
    carregar: () => import("@/app/api/erp/inventarios/[id]/cancelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/inventarios/[id]/contagem",
    metodos: {"POST":{"descricao":"Registra a quantidade contada de um item do inventário (pode ser regravada até finalizar); o inventário passa a EM_CONTAGEM. Corpo: itemId (id do item do inventário, não do produto) e saldoContado >= 0. Não mexe no estoque.","chama":["countInventoryItem"],"modulo":"inventarios","corpo":[{"nome":"itemId","tipo":"string | undefined","opcional":true},{"nome":"saldoContado","tipo":"unknown","opcional":true}]}},
    carregar: () => import("@/app/api/erp/inventarios/[id]/contagem/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/inventarios/[id]/finalizar",
    metodos: {"POST":{"descricao":"Finaliza o inventário: para cada item contado, gera ENTRADA/SAIDA de estoque pela diferença entre o contado e o saldo atual do depósito, e marca FINALIZADO. Itens não contados são ignorados. Irreversível.","chama":["finalizeInventory"],"modulo":"inventarios"}},
    carregar: () => import("@/app/api/erp/inventarios/[id]/finalizar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/inventarios",
    metodos: {"POST":{"descricao":"Abre um inventário de um depósito: cria um item para cada produto ativo com o saldo do sistema e o custo médio fotografados. Corpo: depositoId, descricao opcional. O estoque só muda ao finalizar.","chama":["createInventory"],"modulo":"inventarios","corpo":[{"nome":"depositoId","tipo":"string | undefined","opcional":true},{"nome":"descricao","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/inventarios/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/lookup/cep/[cep]",
    metodos: {"GET":{"descricao":"Consulta CEP (ViaCEP) — server-side. Autopreenche endereço de cadastros.","chama":["lookupCep"]}},
    carregar: () => import("@/app/api/erp/lookup/cep/[cep]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/lookup/cnpj/[cnpj]",
    metodos: {"GET":{"descricao":"Consulta CNPJ (BrasilAPI/Receita) — server-side. Autopreenche cadastros PJ.","chama":["lookupCnpj"]}},
    carregar: () => import("@/app/api/erp/lookup/cnpj/[cnpj]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mdfe/[id]/cancelar",
    metodos: {"POST":{"descricao":"Cancela na SEFAZ (SVRS) um MDF-e autorizado (prazo legal 24h e antes do encerramento). Corpo: justificativa (min. 15 caracteres). Irreversivel. Retorna 422 se a SEFAZ rejeitar o evento.","chama":["cancelarMdfe"],"modulo":"fiscal","corpo":[{"nome":"justificativa","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/mdfe/[id]/cancelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mdfe/[id]/damdfe",
    metodos: {"GET":{"descricao":"DAMDFE em PDF do manifesto autorizado — o documento que viaja com o motorista.","chama":["gerarDamdfePdf"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/mdfe/[id]/damdfe/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mdfe/[id]/encerrar",
    metodos: {"POST":{"descricao":"Encerra na SEFAZ um MDF-e autorizado ao fim do transporte. Corpo opcional: municipioIbge e uf do encerramento (padrao: municipio de descarga/UF de destino). Irreversivel. Retorna 422 se rejeitado.","chama":["encerrarMdfe"],"modulo":"fiscal","corpo":[{"nome":"municipioIbge","tipo":"string | undefined","opcional":true},{"nome":"uf","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/mdfe/[id]/encerrar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mdfe",
    metodos: {"GET":{"descricao":"Lista os MDF-e da empresa (ultimos 100) e as NF-e autorizadas recentes disponiveis para vincular a um novo manifesto.","chama":["listarMdfe","listarNfesParaManifesto"],"modulo":"fiscal"},"POST":{"descricao":"Emite MDF-e (modelo 58, carga propria) na SEFAZ com o certificado A1. Corpo: ufInicio, ufFim, percurso, municipioDescarga, veiculo (placa, tara), condutor (nome, cpf), chavesNfe, valorCarga, pesoBrutoKg. Autorizado e irreversivel (cancelar ou encerrar depois). Retorna 422 se rejeitado.","chama":["emitirMdfe"],"modulo":"fiscal","corpo":[{"nome":"ufInicio","tipo":"string"},{"nome":"ufFim","tipo":"string"},{"nome":"percurso","tipo":"string[] | undefined","opcional":true},{"nome":"municipioDescarga","tipo":"{ codigoIbge: string; nome: string; }"},{"nome":"veiculo","tipo":"{ placa: string; tara: number; tipoRodado?: string; tipoCarroceria?: string; }"},{"nome":"condutor","tipo":"{ nome: string; cpf: string; }"},{"nome":"chavesNfe","tipo":"string[]"},{"nome":"valorCarga","tipo":"number"},{"nome":"pesoBrutoKg","tipo":"number"},{"nome":"observacao","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"EmitirMdfeInput"}},
    carregar: () => import("@/app/api/erp/mdfe/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mercadopago/callback",
    metodos: {"GET":{"descricao":"Callback do OAuth Mercado Pago: valida o state (conta+tenant criptografados, expira em 15 min), troca o code pelos tokens e grava na ContaBancaria. Redireciona de volta às contas financeiras.","chama":["decryptSecret","conectarContaMp"],"modulo":"financeiro","query":["code","state"]}},
    carregar: () => import("@/app/api/erp/mercadopago/callback/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/mercadopago/conectar",
    metodos: {"GET":{"descricao":"Inicia a conexão OAuth da conta Mercado Pago (?conta=<contaBancariaId>): redireciona o usuário para autorizar no MP. O state carrega conta+tenant criptografados (validado no callback).","chama":["getMpAppCreds","encryptSecret","montarUrlAutorizacao"],"modulo":"financeiro","query":["conta"]}},
    carregar: () => import("@/app/api/erp/mercadopago/conectar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/nfse-recebidas/[id]/[kind]",
    metodos: {"GET":{"descricao":"Baixa o DANFSE (PDF) ou o XML de uma NFS-e da distribuição do Ambiente Nacional.","chama":["downloadNfseDistribuido"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/nfse-recebidas/[id]/[kind]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/nfse-recebidas/[id]/importar",
    metodos: {"POST":{"descricao":"Lança a NFS-e recebida (tomador) como DESPESA (ContaPagar) com forma/conta/classificação.","chama":["importarNfseComoDespesa"],"modulo":"fiscal","corpo":[{"nome":"vencimento","tipo":"string | null | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"contaBancariaId","tipo":"string | null | undefined","opcional":true},{"nome":"classificacaoId","tipo":"string | null | undefined","opcional":true},{"nome":"descricao","tipo":"string | null | undefined","opcional":true},{"nome":"confirmarMesmoComDuplicidade","tipo":"boolean | undefined","opcional":true},{"nome":"vincularContaPagarId","tipo":"string | null | undefined","opcional":true}],"corpoTipo":"ImportarNfseDespesaInput"}},
    carregar: () => import("@/app/api/erp/nfse-recebidas/[id]/importar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/nfse-recebidas",
    metodos: {"GET":{"descricao":"Lista as NFS-e da empresa obtidas do Ambiente de Dados Nacional (ADN), emitidas e recebidas, e a data da ultima sincronizacao. Query opcional: papel=PRESTADOR|TOMADOR.","chama":["listNfseDistributionDocuments"],"modulo":"fiscal","query":["papel"]},"POST":{"descricao":"Sincroniza com o ADN (Sistema Nacional da NFS-e, via certificado A1) as NFS-e emitidas e recebidas pela empresa, incrementalmente por NSU, e devolve a lista atualizada. Apenas consulta; nao cria despesas.","chama":["syncNfseDistribution","listNfseDistributionDocuments"],"modulo":"fiscal"}},
    carregar: () => import("@/app/api/erp/nfse-recebidas/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/oficina/painel",
    metodos: {"GET":{"descricao":"Painel da oficina (TV): ate 120 OS em aberto (ABERTA, AGUARDANDO_PECAS, EM_ANDAMENTO, FINALIZADA_NAO_FATURADA) com cliente, tecnico, previsao e flag atrasada, mais contagem por status. Somente leitura, sem valores financeiros.","modulo":"os"}},
    carregar: () => import("@/app/api/erp/oficina/painel/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/aprovar",
    metodos: {"POST":{"descricao":"Aprova o orcamento (status APROVADO), liberando a conversao em pedido. Sem corpo. Aceita RASCUNHO, EM_ANALISE ou AGUARDANDO_CLIENTE; se ja vencido, marca EXPIRADO e falha. Idempotente se ja aprovado.","chama":["approveQuote"],"modulo":"orcamentos"}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/aprovar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/converter",
    metodos: {"POST":{"descricao":"Converte o orcamento APROVADO em pedido de venda (RASCUNHO, deposito padrao) e RESERVA o estoque dos itens. Sem corpo. Marca o orcamento como CONVERTIDO (irreversivel). Retorna pedidoId e numeroPedido.","chama":["convertQuoteToPedido"],"modulo":"orcamentos"}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/converter/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/enviar",
    metodos: {"POST":{"descricao":"Envia o orçamento ao cliente por e-mail e/ou WhatsApp (contato principal por padrão).","chama":["enviarOrcamento"],"modulo":"orcamentos","corpo":[{"nome":"canais","tipo":"CanalEnvio[] | undefined","opcional":true},{"nome":"email","tipo":"string | null | undefined","opcional":true},{"nome":"telefone","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/enviar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/imprimir",
    metodos: {"GET":{"descricao":"Documento de orçamento imprimível em A4 (logo + dados da empresa, cliente, itens, totais, validade e condições). Abre com window.print() para imprimir ou salvar como PDF.","chama":["getOrcamentoParaImpressao"]}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/imprimir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/rejeitar",
    metodos: {"POST":{"descricao":"Rejeita o orcamento (status REJEITADO). Sem corpo. Falha se ja CONVERTIDO; idempotente se ja rejeitado. Orcamento rejeitado nao pode ser renovado nem convertido.","chama":["rejectQuote"],"modulo":"orcamentos"}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/rejeitar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]/renovar",
    metodos: {"POST":{"descricao":"Renova o orcamento (ex.: EXPIRADO): volta para EM_ANALISE e estende a validade. Corpo opcional { validadeDias } (padrao 7, entre 1 e 180). Falha se CONVERTIDO ou REJEITADO. Audita.","chama":["renovarQuote"],"modulo":"orcamentos","corpo":[{"nome":"validadeDias","tipo":"number | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/renovar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos/[id]",
    metodos: {"DELETE":{"descricao":"EXCLUIR orçamento — restrito a perfil ADMIN (gate de servidor).","chama":["deleteQuote"],"admin":true}},
    carregar: () => import("@/app/api/erp/orcamentos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/orcamentos",
    metodos: {"POST":{"descricao":"Cria orcamento EM_ANALISE. Obrigatorios: clienteId e itens[] { produtoId, quantidade, precoUnitario }. Opcionais: validadeDias, vendedorId/vendedor, condicaoPagamento, desconto (valor), observacaoVendedor, canal. Nao reserva estoque. Exige modulo de orcamento liberado. Retorna { id, numero }.","chama":["createQuote"],"modulo":"orcamentos","corpo":[{"nome":"clienteId","tipo":"?"},{"nome":"itens","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/orcamentos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/apontamento",
    metodos: {"POST":{"descricao":"APONTAMENTO: o técnico registra o que foi feito + horas. O técnico é RESOLVIDO pelo usuário logado (vínculo Tecnico.usuarioId); um coordenador pode informar tecnicoId explicitamente.","chama":["tecnicoDoUsuario","addApontamento"],"modulo":"os","corpo":[{"nome":"descricao","tipo":"string | undefined","opcional":true},{"nome":"horas","tipo":"number | undefined","opcional":true},{"nome":"tecnicoId","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/os/[id]/apontamento/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/faturar",
    metodos: {"POST":{"descricao":"Fatura a OS (FINALIZADA_NAO_FATURADA, EM_ANDAMENTO ou AGUARDANDO_PECAS): marca FATURADA, BAIXA o estoque das pecas e gera contas a receber pelas parcelas da condicaoPagamento. Corpo: emitirNfse, emitirNfePecas (booleans), condicaoPagamento, formaPagamento. Irreversivel; falha fiscal nao desfaz o faturamento (reemitir depois).","chama":["faturarOrdemServico"],"modulo":"os","corpo":[{"nome":"emitirNfse","tipo":"?"},{"nome":"emitirNfePecas","tipo":"?"},{"nome":"condicaoPagamento","tipo":"?"},{"nome":"formaPagamento","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/os/[id]/faturar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/pdf",
    metodos: {"GET":{"descricao":"Gera o PDF imprimivel da OS (empresa/logo, cliente, equipamento, servicos, pecas, apontamentos e totais), para autorizacao do cliente e comprovante de retirada. Retorna application/pdf. Somente leitura.","chama":["gerarOrdemServicoPdf"],"modulo":"os"}},
    carregar: () => import("@/app/api/erp/os/[id]/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/peca",
    metodos: {"POST":{"descricao":"Adiciona peca a OS. Corpo: produtoId, quantidade e precoUnitario (>0); aguardandoCompra=true marca peca a comprar. Peca em estoque RESERVA o saldo no deposito da OS (baixa so no faturamento); recalcula totais. Bloqueado em OS FATURADA/CANCELADA.","chama":["addPeca"],"modulo":"os","corpo":[{"nome":"produtoId","tipo":"?"},{"nome":"quantidade","tipo":"?"},{"nome":"precoUnitario","tipo":"?"},{"nome":"aguardandoCompra","tipo":"?"}]},"DELETE":{"descricao":"Remove uma peca da OS. Corpo JSON: { pecaId }. Libera a reserva de estoque da peca e recalcula os totais. Bloqueado em OS FATURADA/CANCELADA. Exclusao definitiva do item.","chama":["removePeca"],"modulo":"os","corpo":[{"nome":"pecaId","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/os/[id]/peca/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/reemitir",
    metodos: {"POST":{"descricao":"Reemite a nota da OS (NFS-e dos serviços ou NF-e das peças) — reaproveita a rejeitada quando há.","chama":["reemitirNotaOrdemServico"],"modulo":"os","corpo":[{"nome":"tipo","tipo":"\"SERVICOS\" | \"PECAS\" | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/os/[id]/reemitir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]",
    metodos: {"PATCH":{"descricao":"Edita o cabeçalho da OS: dados do veículo/diagnóstico, técnico responsável, previsão, desconto.","chama":["updateOrdemServico"],"modulo":"os","corpo":[{"nome":"equipamento","tipo":"string | undefined","opcional":true},{"nome":"placaOuSerial","tipo":"string | null | undefined","opcional":true},{"nome":"km","tipo":"string | null | undefined","opcional":true},{"nome":"problemaRelatado","tipo":"string | null | undefined","opcional":true},{"nome":"diagnostico","tipo":"string | null | undefined","opcional":true},{"nome":"previsaoEm","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"tecnicoResponsavelId","tipo":"string | null | undefined","opcional":true},{"nome":"desconto","tipo":"number | null | undefined","opcional":true}],"corpoTipo":"UpdateOrdemServicoInput"}},
    carregar: () => import("@/app/api/erp/os/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/servico",
    metodos: {"POST":{"descricao":"Adiciona servico (mao de obra) a OS. Corpo: descricao, horas e valorHora (>0); opcionais codigoServicoLc116 (validado, usado na NFS-e) e tecnicoId. Recalcula os totais. Bloqueado em OS FATURADA/CANCELADA.","chama":["addServico"],"modulo":"os","corpo":[{"nome":"descricao","tipo":"?"},{"nome":"horas","tipo":"?"},{"nome":"valorHora","tipo":"?"},{"nome":"codigoServicoLc116","tipo":"?"},{"nome":"tecnicoId","tipo":"?"}]},"DELETE":{"descricao":"Remove um servico (mao de obra) da OS. Corpo JSON: { servicoId }. Recalcula os totais. Bloqueado em OS FATURADA/CANCELADA. Exclusao definitiva do item.","chama":["removeServico"],"modulo":"os","corpo":[{"nome":"servicoId","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/os/[id]/servico/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os/[id]/status",
    metodos: {"POST":{"descricao":"Muda o status da OS. Corpo: { status } entre ABERTA, EM_ANDAMENTO, AGUARDANDO_PECAS, FINALIZADA_NAO_FATURADA, respeitando as transicoes validas (ex.: ABERTA->EM_ANDAMENTO). Nao fatura nem cancela. Atualiza o painel da oficina.","chama":["updateStatus"],"modulo":"os","corpo":[{"nome":"status","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/os/[id]/status/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/os",
    metodos: {"POST":{"descricao":"Abre uma ordem de servico (status ABERTA, totais zerados). Obrigatorios: clienteId e equipamento. Opcionais: placaOuSerial, km, problemaRelatado, previsaoEm, depositoId, observacoes, tecnicoResponsavelId. Exige modulo de OS liberado. Retorna { id, numero }.","chama":["createOrdemServico"],"modulo":"os","corpo":[{"nome":"clienteId","tipo":"?"},{"nome":"equipamento","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/os/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/pdv/autorizar-admin",
    metodos: {"POST":{"descricao":"Valida a credencial de um administrador para liberar uma ação no PDV (ex.: desconto). É só a pré-validação da UI — o checkout revalida a credencial no servidor.","admin":true,"corpo":[{"nome":"email","tipo":"string | undefined","opcional":true},{"nome":"senha","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/pdv/autorizar-admin/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/pdv/checkout",
    metodos: {"POST":{"descricao":"Finaliza venda do PDV (exige caixa aberto): produtos[] viram pedido com baixa de estoque e NFC-e/NF-e (ou recibo se emitirFiscal=false); servicos[] emitem NFS-e; pagamentos[] entram no caixa; CREDIARIO/BOLETO geram contas a receber (e boletos). Desconto acima do limite exige senhaAdmin; autorizarLimite so vale p/ modulo financeiro.","chama":["pdvCheckout"],"modulo":"vendas","corpo":[{"nome":"clienteId","tipo":"string | null | undefined","opcional":true},{"nome":"vendedorId","tipo":"string | null | undefined","opcional":true},{"nome":"modeloProduto","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true},{"nome":"emitirFiscal","tipo":"boolean | undefined","opcional":true},{"nome":"produtos","tipo":"{ produtoId: string; quantidade: number; precoUnitario: number; desconto?: number; tipoPreco?: TipoPrecoVenda | null; }[]"},{"nome":"servicos","tipo":"{ descricao: string; valor: number; codigoServicoLc116?: string | null; codigoNbs?: string | null; }[]"},{"nome":"pagamentos","tipo":"PagamentoDetalhado[]"},{"nome":"condicaoCrediario","tipo":"string | null | undefined","opcional":true},{"nome":"boletoOpcoes","tipo":"{ contaBancariaId?: string | null; parcelas?: number | null; primeiroVencimento?: string | null; datas?: string[] | null; valores?: number[…","opcional":true},{"nome":"descontoGlobal","tipo":"number | undefined","opcional":true},{"nome":"senhaAdmin","tipo":"string | undefined","opcional":true},{"nome":"retiradaExpedicao","tipo":"boolean | undefined","opcional":true},{"nome":"autorizarLimite","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"PdvCheckoutInput"}},
    carregar: () => import("@/app/api/erp/pdv/checkout/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/perfis/[id]",
    metodos: {"PUT":{"descricao":"Atualiza os módulos de acesso de um perfil (RBAC por módulo).","chama":["updatePerfilModulos"],"admin":true,"corpo":[{"nome":"modulos","tipo":"string[] | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/perfis/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/perfis",
    metodos: {"POST":{"descricao":"Cria um perfil de acesso (papel) no cliente/tenant. Corpo: nome (único no tenant), descricao, permissoes: [{ modulo, acao }]. Restrito a admin; gera auditoria.","chama":["createPerfil"],"admin":true,"corpo":[{"nome":"nome","tipo":"string"},{"nome":"descricao","tipo":"string | undefined","opcional":true},{"nome":"permissoes","tipo":"{ modulo: string; acao: string; }[]"}],"corpoTipo":"CreatePerfilInput"}},
    carregar: () => import("@/app/api/erp/perfis/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/pix/cobranca/[id]/devolver",
    metodos: {"POST":{"descricao":"DEVOLVE ao pagador um Pix pago no caixa/PDV (cliente pagou o QR e desistiu da venda). BACEN: a devolução cai na conta do pagador em segundos.","chama":["devolverPixAvulso"],"modulo":"vendas"}},
    carregar: () => import("@/app/api/erp/pix/cobranca/[id]/devolver/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/pix/cobranca/[id]",
    metodos: {"GET":{"descricao":"Verifica o pagamento da cobrança Pix (consulta o Sicoob; paga + título vinculado = baixa).","chama":["sincronizarPix"],"modulo":"vendas"}},
    carregar: () => import("@/app/api/erp/pix/cobranca/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/pix/cobranca",
    metodos: {"POST":{"descricao":"Cria uma cobrança Pix dinâmica (QR Code) — venda no caixa/PDV ou título do contas a receber. Body: { contaBancariaId, valor, descricao?, pedidoVendaId?, contaReceberId? }.","chama":["criarPixCobranca"],"modulo":"vendas","corpo":[{"nome":"contaBancariaId","tipo":"string"},{"nome":"valor","tipo":"number"},{"nome":"descricao","tipo":"string | null | undefined","opcional":true},{"nome":"pedidoVendaId","tipo":"string | null | undefined","opcional":true},{"nome":"contaReceberId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/pix/cobranca/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/[id]",
    metodos: {"PUT":{"descricao":"Atualiza o produto SUBSTITUINDO o cadastro inteiro (mesmo formato do POST): campos omitidos voltam ao padrao, e availableStock AJUSTA o saldo do deposito (gera movimento de estoque) - envie todos os campos atuais. Atualiza ficha fiscal, aplicacoes, imagem e fornecedor. Valida SKU unico. Audita.","chama":["updateProduct"],"modulo":"produtos"},"DELETE":{"descricao":"Arquiva o produto (ativo, compra, venda e e-commerce = false); nunca apaga o registro nem o historico. Sem corpo. Registra auditoria.","chama":["archiveOrDeleteProduct"],"modulo":"produtos"}},
    carregar: () => import("@/app/api/erp/produtos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/buscar-catalogo",
    metodos: {"GET":{"descricao":"Busca produtos no catalogo externo Cosmos (GTIN/descricao) para pre-preencher cadastro. Query: q (min. 3 caracteres). Retorna ate 15 resultados. Exige integracao Cosmos habilitada e token configurado. Somente leitura.","chama":["buscarProdutosCosmos"],"modulo":"produtos","query":["q"]}},
    carregar: () => import("@/app/api/erp/produtos/buscar-catalogo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/buscar",
    metodos: {"GET":{"descricao":"Busca de produtos para vincular o item da nota de entrada. Existe porque a tela carregava TODOS os produtos ativos de uma vez e filtrava no navegador: com milhares de itens, cada tecla refazia a conta e a lista travava. Aqui o banco faz o trabalho e devolve no máximo 30 — o suficiente para escolher. Devolve também unidade e saldo, que é o que distingue dois produtos de nome parecido.","modulo":"entradas-fiscais","query":["q"]}},
    carregar: () => import("@/app/api/erp/produtos/buscar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/exportar",
    metodos: {"GET":{"descricao":"Exportação COMPLETA do cadastro de produtos da empresa (sem paginação) em CSV para Excel pt-BR (UTF-8 com BOM, separador ;). ?ativos=1 exporta só os ativos.","modulo":"produtos","query":["ativos"]}},
    carregar: () => import("@/app/api/erp/produtos/exportar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/gtin/[gtin]",
    metodos: {"GET":{"descricao":"Consulta dados do produto por GTIN: Dataload primeiro (sem cota), Cosmos como fallback.","chama":["lookupProdutoGtin"],"modulo":"produtos"}},
    carregar: () => import("@/app/api/erp/produtos/gtin/[gtin]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/ia/fiscal",
    metodos: {"POST":{"descricao":"Sugere dados fiscais (descrição, categoria, NCM/CEST) de um produto a partir da descrição/GTIN.","chama":["suggestProductFiscalWithAi"],"modulo":"produtos","corpo":[{"nome":"descricao","tipo":"string | undefined","opcional":true},{"nome":"gtin","tipo":"string | null | undefined","opcional":true},{"nome":"ncmAtual","tipo":"string | null | undefined","opcional":true},{"nome":"marca","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/produtos/ia/fiscal/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/imagem-dataload/[gtin]",
    metodos: {"GET":{"descricao":"Verifica/retorna a imagem do produto pelo GTIN no banco de imagens Dataload.","chama":["consultarImagemDataload"],"modulo":"produtos"}},
    carregar: () => import("@/app/api/erp/produtos/imagem-dataload/[gtin]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos",
    metodos: {"POST":{"descricao":"Cadastra produto. Obrigatorio: name. Campos principais: sku (vazio = gerado), brand, category, type, unit, barcode, ncm, cest, taxRuleId, costValue, priceValue, termPrice, minimumPrice, availableStock (saldo inicial), minimumStock, warehouse, supplier, ecommerceVisible, imageUrl, aplicacoes. Cria categoria/marca/deposito por nome se nao existirem. Audita.","chama":["createProduct"],"modulo":"produtos"}},
    carregar: () => import("@/app/api/erp/produtos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/produtos/sku/sugerir",
    metodos: {"GET":{"descricao":"Sugere o proximo SKU livre da empresa. Query opcional: base (prefixo; sem ele usa a sequencia automatica). Somente leitura: nao reserva o SKU.","chama":["suggestSku"],"modulo":"produtos","query":["base"]}},
    carregar: () => import("@/app/api/erp/produtos/sku/sugerir/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/regras-finalidade/[id]",
    metodos: {"PUT":{"descricao":"Atualiza regra De/Para de finalidade de entrada SUBSTITUINDO todos os campos (mesmo corpo do POST): omitidos voltam ao padrao (ativo=true, prioridade=100, vigenciaInicio=hoje). Afeta a classificacao de itens nas proximas importacoes de NF-e.","chama":["updateRegraFinalidade"],"modulo":"regras-finalidade","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"finalidade","tipo":"string | undefined","opcional":true},{"nome":"ncm","tipo":"string | undefined","opcional":true},{"nome":"cfopOrigem","tipo":"string | undefined","opcional":true},{"nome":"fornecedorId","tipo":"string | undefined","opcional":true},{"nome":"prioridade","tipo":"number | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"vigenciaInicio","tipo":"string | undefined","opcional":true},{"nome":"vigenciaFim","tipo":"string | undefined","opcional":true}],"corpoTipo":"RegraFinalidadePayload"},"DELETE":{"descricao":"Inativa a regra de finalidade (ativo=false); nao apaga. Deixa de valer nas proximas importacoes de NF-e de entrada.","chama":["archiveRegraFinalidade"],"modulo":"regras-finalidade"}},
    carregar: () => import("@/app/api/erp/regras-finalidade/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/regras-finalidade",
    metodos: {"GET":{"descricao":"Lista as regras De/Para de finalidade de entrada (da empresa e globais do tenant), ativas primeiro e por prioridade. Usadas para classificar itens de NF-e de entrada (REVENDA, USO_CONSUMO, IMOBILIZADO...).","chama":["listRegrasFinalidade"],"modulo":"regras-finalidade"},"POST":{"descricao":"Cria regra De/Para que define a finalidade de itens na importacao de NF-e de entrada. Obrigatorios: nome, finalidade (REVENDA, USO_CONSUMO, IMOBILIZADO...) e ao menos um criterio: ncm (prefixo), cfopOrigem ou fornecedorId. Opcionais: prioridade (100), ativo, vigenciaInicio, vigenciaFim. Recusa duplicada ativa.","chama":["createRegraFinalidade"],"modulo":"regras-finalidade","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"finalidade","tipo":"string | undefined","opcional":true},{"nome":"ncm","tipo":"string | undefined","opcional":true},{"nome":"cfopOrigem","tipo":"string | undefined","opcional":true},{"nome":"fornecedorId","tipo":"string | undefined","opcional":true},{"nome":"prioridade","tipo":"number | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true},{"nome":"vigenciaInicio","tipo":"string | undefined","opcional":true},{"nome":"vigenciaFim","tipo":"string | undefined","opcional":true}],"corpoTipo":"RegraFinalidadePayload"}},
    carregar: () => import("@/app/api/erp/regras-finalidade/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/regras-tributarias/[id]",
    metodos: {"PUT":{"descricao":"Atualiza regra tributaria da empresa SUBSTITUINDO todos os campos (mesmo corpo do POST; omitidos ficam vazios/zero, active padrao true). Exige name, tax, operation e validFrom. Afeta o calculo de impostos das proximas notas. Audita.","chama":["updateTaxRule"],"modulo":"regras-tributarias"},"DELETE":{"descricao":"Inativa a regra tributaria (ativo=false); nao apaga. Deixa de ser aplicada nas proximas notas. Audita.","chama":["archiveTaxRule"],"modulo":"regras-tributarias"}},
    carregar: () => import("@/app/api/erp/regras-tributarias/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/regras-tributarias/assistente",
    metodos: {"POST":{"descricao":"Assistente fiscal por IA: envia o rascunho da regra (mesmos campos do POST) ao modelo de IA configurado e devolve { suggestion, warning } com campos sugeridos. Nao grava nada; revisar com o contador antes de salvar.","chama":["suggestTaxRuleWithAi"],"modulo":"regras-tributarias"}},
    carregar: () => import("@/app/api/erp/regras-tributarias/assistente/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/regras-tributarias",
    metodos: {"GET":{"descricao":"Lista as regras tributarias da empresa (ICMS, IPI, PIS, COFINS, ISS, CBS, IBS, IS), ativas primeiro e por nome.","chama":["listTaxRulesForApi"],"modulo":"regras-tributarias"},"POST":{"descricao":"Cria regra tributaria. Obrigatorios: name, tax (ICMS|IPI|PIS|COFINS|ISS|CBS|IBS|IS), operation (VENDA, COMPRA...) e validFrom. Opcionais: originState, destinationState, companyRegime, ncm, cest, cfop, cst, csosn, rate, baseReduction, mva, stRate, fcp, campos gnre*, validUntil, active. Recusa duplicada ativa com os mesmos criterios. Audita.","chama":["createTaxRule"],"modulo":"regras-tributarias"}},
    carregar: () => import("@/app/api/erp/regras-tributarias/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/apuracao/csv",
    metodos: {"GET":{"descricao":"Baixa em CSV (separador ;) a apuração mensal de impostos: crédito das entradas × débito das saídas por tributo. Query: mes (1-12) e ano; sem eles, usa o mês corrente.","chama":["apuracaoImpostosReport","apuracaoCsv"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/apuracao/csv/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/apuracao/html",
    metodos: {"GET":{"descricao":"Abre em HTML (para visualizar/imprimir) a apuração mensal de impostos: crédito das entradas × débito das saídas por tributo. Query: mes (1-12) e ano; sem eles, usa o mês corrente.","chama":["apuracaoImpostosReport","apuracaoHtml"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/apuracao/html/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/fechamento-contabil",
    metodos: {"GET":{"descricao":"Exporta o fechamento do mês para a contabilidade em CSV (abre no Excel).","chama":["fechamentoContabilReport","fechamentoContabilCsv"],"modulo":"relatorios","query":["ano","mes"]}},
    carregar: () => import("@/app/api/erp/relatorios/fechamento-contabil/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/fechamento/csv",
    metodos: {"GET":{"descricao":"Baixa em CSV (separador ;) o fechamento mensal gerencial: IDEAL (orçamento) × REAL por classificação, receitas, totais de entradas/saídas e títulos pagos por classificação. Query: mes e ano (padrão: mês corrente).","chama":["fechamentoMensalReport"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/fechamento/csv/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/financeiro/csv",
    metodos: {"GET":{"descricao":"CSV do relatório financeiro: fluxo projetado, previsto×realizado, ranking e aging (Excel pt-BR, ;).","chama":["financeReport","getCashFlow","financeRankingReport","previstoRealizadoReport"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/financeiro/csv/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/livro-entradas/csv",
    metodos: {"GET":{"descricao":"Baixa em CSV (separador ;) o Livro Registro de Entradas (modelo P1) da competência, agrupado por CFOP, com valor contábil, base, imposto creditado, isentas e outras (mesma base do SPED Fiscal). Query: mes e ano.","chama":["livroEntradasReport","livroEntradasCsv"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/livro-entradas/csv/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/pacote-contabil/csv",
    metodos: {"GET":{"descricao":"Baixa em CSV (separador ;) o pacote contábil do mês para o contador: resumo, checklist, notas de saída, entradas fiscais, contas a receber/pagar do mês e movimentos de estoque. Query: mes e ano (padrão: mês corrente).","chama":["accountingPackageReport","accountingPackageCsv"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/pacote-contabil/csv/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/pacote-contabil/html",
    metodos: {"GET":{"descricao":"Abre em HTML (com botão de imprimir/salvar PDF) o pacote contábil do mês: resumo, checklist, notas de saída, entradas fiscais, contas a receber/pagar e movimentos de estoque. Query: mes e ano (padrão: mês corrente).","chama":["accountingPackageReport","accountingPackageHtml"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/pacote-contabil/html/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/pacote-contabil/xml",
    metodos: {"GET":{"descricao":"ZIP com os XMLs das notas de saída (NF-e/NFC-e/NFS-e) do mês, para o contador.","chama":["buildOutboundXmlPackage"],"modulo":"relatorios"}},
    carregar: () => import("@/app/api/erp/relatorios/pacote-contabil/xml/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/relatorios/pdf",
    metodos: {"GET":{"descricao":"Gera relatório em PDF com o logotipo da empresa. Query: tipo (vendas | estoque | financeiro | fiscal | dre | fluxo-caixa | fechamento | ranking | previsto); dias (1-365, padrão 30) para vendas e dre; mes/ano para fechamento e previsto.","chama":["salesReport","stockReport","financeReport","fiscalReport","dreSimplificado","getCashFlow","fechamentoMensalReport","financeRankingReport"],"modulo":"relatorios","query":["tipo","dias","mes","ano"]}},
    carregar: () => import("@/app/api/erp/relatorios/pdf/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/[id]/analise-ia",
    metodos: {"POST":{"descricao":"Auditoria da apuração pela IA (OpenRouter). Respeita os gates: módulo SPED do tenant, módulo de IA do tenant (iaHabilitada) e configuração de IA da empresa.","chama":["analisarSpedComIa"],"modulo":"sped-fiscal"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/[id]/analise-ia/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/[id]/download",
    metodos: {"GET":{"descricao":"Download do arquivo .txt da EFD ICMS/IPI (enviado ao contador para validar no PVA).","chama":["getSpedArquivoConteudo"],"modulo":"sped-fiscal"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/[id]/download/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/[id]/enviado",
    metodos: {"POST":{"descricao":"Marca o arquivo como enviado ao contador (controle do fechamento mensal).","chama":["marcarEnviadoContador"],"modulo":"sped-fiscal"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/[id]/enviado/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/[id]",
    metodos: {"DELETE":{"descricao":"EXCLUIR um arquivo SPED gerado (o .txt é apenas um espelho dos dados; pode ser regerado). Restrito a ADMIN do cliente.","chama":["excluirSpedArquivo"],"modulo":"sped-fiscal","admin":true}},
    carregar: () => import("@/app/api/erp/sped-fiscal/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/ciap/[ciapId]",
    metodos: {"PUT":{"descricao":"Baixa do bem (encerra a apropriação das parcelas a partir de agora).","chama":["baixarCiapBem"],"modulo":"sped-fiscal"},"DELETE":{"descricao":"Exclui um bem do CIAP (bloco G do SPED Fiscal) e deixa de apropriar suas parcelas de credito de ICMS. Irreversivel; para venda/perda do bem prefira a baixa (PUT). Exige o modulo SPED liberado na conta.","chama":["excluirCiapBem"],"modulo":"sped-fiscal"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/ciap/[ciapId]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/ciap",
    metodos: {"GET":{"descricao":"Bens do ativo imobilizado controlados no CIAP (bloco G do SPED).","chama":["listCiapBens"],"modulo":"sped-fiscal"},"POST":{"descricao":"Cadastra manualmente um bem do ativo imobilizado no CIAP para credito de ICMS em parcelas (bloco G do SPED). Corpo: descricao, valorIcms (> 0), imobilizadoEm (yyyy-mm-dd), parcelasTotal (1-48, padrao 48), fornecedorNome, docNumero, chaveAcesso. Recusa descricao duplicada de bem ativo.","chama":["criarCiapBem"],"modulo":"sped-fiscal","corpo":[{"nome":"descricao","tipo":"string"},{"nome":"valorIcms","tipo":"number"},{"nome":"imobilizadoEm","tipo":"string"},{"nome":"parcelasTotal","tipo":"number | undefined","opcional":true},{"nome":"fornecedorNome","tipo":"string | undefined","opcional":true},{"nome":"docNumero","tipo":"string | undefined","opcional":true},{"nome":"chaveAcesso","tipo":"string | undefined","opcional":true}],"corpoTipo":"CriarCiapBemInput"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/ciap/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/configuracao",
    metodos: {"GET":{"descricao":"Configuração do SPED (perfil do arquivo, contador, E116).","chama":["getSpedConfiguracao"],"modulo":"sped-fiscal"},"PUT":{"descricao":"Salva a configuracao do SPED Fiscal: perfil (A/B/C), contador, codigo de receita e vencimento do ICMS, antecipacao parcial, ajuste CIAP, bloco K e credito presumido. Envie o objeto completo: campos omitidos sao limpos/desligados. Exige o modulo SPED liberado na conta.","chama":["saveSpedConfiguracao"],"modulo":"sped-fiscal","corpo":[{"nome":"perfilArquivo","tipo":"string | undefined","opcional":true},{"nome":"indAtividade","tipo":"string | undefined","opcional":true},{"nome":"contadorNome","tipo":"string | undefined","opcional":true},{"nome":"contadorCpf","tipo":"string | undefined","opcional":true},{"nome":"contadorCrc","tipo":"string | undefined","opcional":true},{"nome":"contadorCnpj","tipo":"string | undefined","opcional":true},{"nome":"contadorCep","tipo":"string | undefined","opcional":true},{"nome":"contadorEndereco","tipo":"string | undefined","opcional":true},{"nome":"contadorNumero","tipo":"string | undefined","opcional":true},{"nome":"contadorComplemento","tipo":"string | undefined","opcional":true},{"nome":"contadorBairro","tipo":"string | undefined","opcional":true},{"nome":"contadorTelefone","tipo":"string | undefined","opcional":true},{"nome":"contadorEmail","tipo":"string | undefined","opcional":true},{"nome":"contadorCodigoMunicipioIbge","tipo":"string | undefined","opcional":true},{"nome":"codigoReceitaIcms","tipo":"string | undefined","opcional":true},{"nome":"diaVencimentoIcms","tipo":"number | undefined","opcional":true},{"nome":"antecipacaoParcialAtiva","tipo":"boolean | undefined","opcional":true},{"nome":"codAjusteDebitoAntecipacao","tipo":"string | undefined","opcional":true},{"nome":"codAjusteCreditoAntecipacao","tipo":"string | undefined","opcional":true},{"nome":"codigoReceitaAntecipacao","tipo":"string | undefined","opcional":true},{"nome":"diaVencimentoAntecipacao","tipo":"number | undefined","opcional":true},{"nome":"codAjusteCreditoCiap","tipo":"string | undefined","opcional":true},{"nome":"gerarBlocoK","tipo":"boolean | undefined","opcional":true},{"nome":"creditoPresumidoAtivo","tipo":"boolean | undefined","opcional":true},{"nome":"creditoPresumidoPercentual","tipo":"number | undefined","opcional":true},{"nome":"creditoPresumidoCodAjuste","tipo":"string | undefined","opcional":true},{"nome":"creditoPresumidoCodEstorno","tipo":"string | undefined","opcional":true},{"nome":"creditoPresumidoCodIncentivo","tipo":"string | undefined","opcional":true},{"nome":"creditoPresumidoNcms","tipo":"string | undefined","opcional":true},{"nome":"creditoPresumidoCfops","tipo":"string | undefined","opcional":true}],"corpoTipo":"Partial<SpedConfiguracaoView>"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/configuracao/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal",
    metodos: {"GET":{"descricao":"Lista os arquivos SPED gerados da empresa.","chama":["listSpedArquivos"],"modulo":"sped-fiscal"},"POST":{"descricao":"Gera (ou regera) o arquivo SPED de uma competência.","chama":["gerarSpedArquivo"],"modulo":"sped-fiscal","corpo":[{"nome":"ano","tipo":"number | undefined","opcional":true},{"nome":"mes","tipo":"number | undefined","opcional":true},{"nome":"finalidade","tipo":"string | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/sped-fiscal/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/xml/[xmlId]",
    metodos: {"GET":{"descricao":"Detalhe do XML de entrada: itens com a finalidade efetiva (manual/regra/heurística) e crédito.","chama":["getSpedXmlDetalhe"],"modulo":"sped-fiscal"},"PUT":{"descricao":"Define a finalidade manual da nota (\"*\" aplica a todos os itens) ou por item.","chama":["definirFinalidadesSpedXml"],"modulo":"sped-fiscal","corpo":[{"nome":"finalidade","tipo":"string | null | undefined","opcional":true},{"nome":"itens","tipo":"Record<string, string | null> | undefined","opcional":true}]},"DELETE":{"descricao":"Remove um XML avulso do SPED (ele deixa de entrar nas próximas gerações).","chama":["excluirSpedXmlDocumento"],"modulo":"sped-fiscal"}},
    carregar: () => import("@/app/api/erp/sped-fiscal/xml/[xmlId]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/sped-fiscal/xml",
    metodos: {"GET":{"descricao":"Lista os XMLs avulsos importados para o SPED.","chama":["listSpedXmlDocumentos"],"modulo":"sped-fiscal"},"DELETE":{"descricao":"Remove TODOS os XMLs de uma competência (?ano=2026&mes=5) — para recomeçar o mês.","chama":["excluirSpedXmlsDaCompetencia"],"modulo":"sped-fiscal","query":["ano","mes"]},"POST":{"descricao":"Importa um lote de XMLs (NF-e/NFC-e processadas e eventos de cancelamento).","chama":["importarSpedXmls"],"modulo":"sped-fiscal","corpo":[{"nome":"xmls","tipo":"string[] | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/sped-fiscal/xml/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/tecnicos/[id]",
    metodos: {"PATCH":{"descricao":"Atualiza um técnico/mecânico; só os campos enviados mudam (nome, especialidade, telefone, custoHora, usuarioId, ativo). usuarioId vincula um login da empresa (um usuário só pode ser um técnico). Gera auditoria.","chama":["updateTecnico"],"modulo":"tecnicos","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"especialidade","tipo":"string | null | undefined","opcional":true},{"nome":"telefone","tipo":"string | null | undefined","opcional":true},{"nome":"custoHora","tipo":"number | null | undefined","opcional":true},{"nome":"usuarioId","tipo":"string | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"TecnicoInput"},"DELETE":{"descricao":"Inativa o técnico (ativo=false); não apaga nem altera as OS já atribuídas. Reversível via PATCH com ativo=true. Gera auditoria.","chama":["archiveTecnico"],"modulo":"tecnicos"}},
    carregar: () => import("@/app/api/erp/tecnicos/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/tecnicos",
    metodos: {"GET":{"descricao":"Lista os técnicos/mecânicos da oficina (ativos e inativos) com especialidade, custoHora, login vinculado e quantidade de OS em aberto.","chama":["listTecnicos"],"modulo":"tecnicos"},"POST":{"descricao":"Cadastra técnico/mecânico. Corpo: nome (obrigatório), especialidade, telefone, custoHora (custo interno), usuarioId (login da empresa para auto-atribuir apontamentos na OS), ativo. Gera auditoria.","chama":["createTecnico"],"modulo":"tecnicos","corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"especialidade","tipo":"string | null | undefined","opcional":true},{"nome":"telefone","tipo":"string | null | undefined","opcional":true},{"nome":"custoHora","tipo":"number | null | undefined","opcional":true},{"nome":"usuarioId","tipo":"string | null | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"TecnicoInput"}},
    carregar: () => import("@/app/api/erp/tecnicos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/boletos",
    metodos: {"GET":{"descricao":"Boletos das parcelas de um pedido de venda (para imprimir direto da tela de vendas/atendimento, sem passar pelo financeiro). Inclui parcelas ainda sem boleto (para orientar o \"Gerar boleto\").","modulo":"vendas"}},
    carregar: () => import("@/app/api/erp/vendas/[id]/boletos/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/cancelar",
    metodos: {"POST":{"descricao":"Cancela o pedido de venda: estorna o estoque (ou libera reservas), cancela contas a receber em aberto, comissao, retiradas e lancamentos no caixa aberto, e baixa boletos/Pix no banco. Sem corpo. Irreversivel. Bloqueado se houver nota fiscal autorizada (cancele a nota antes).","chama":["cancelSale"],"modulo":"vendas"}},
    carregar: () => import("@/app/api/erp/vendas/[id]/cancelar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/cliente",
    metodos: {"PUT":{"descricao":"Identifica/troca o cliente de um pedido (ex.: no caixa, consumidor antes anônimo).","chama":["setSaleCliente"],"modulo":"caixa","corpo":[{"nome":"clienteId","tipo":"string | null | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/vendas/[id]/cliente/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/confirmar",
    metodos: {"POST":{"descricao":"Confirma o pedido (RASCUNHO ou AGUARDANDO_PAGAMENTO -> AGUARDANDO_NOTA): BAIXA o estoque reservado, gera contas a receber pela condicao de pagamento (se ha cliente), cria comissao e, se forma BOLETO, emite os boletos. Sem corpo. Venda a prazo exige cliente liberado para faturado.","chama":["confirmSale"],"modulo":"vendas"}},
    carregar: () => import("@/app/api/erp/vendas/[id]/confirmar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/devolver",
    metodos: {"POST":{"descricao":"Devolucao de venda faturada (ENVIADO/ENTREGUE): emite NF-e de devolucao referenciando a nota original, reentra o estoque e abate o valor das parcelas em aberto. Corpo opcional: itens[] { produtoId, quantidade } (padrao: tudo) e motivo. Retorna reembolsoPendente quando o cliente ja pagou. Irreversivel.","chama":["returnSale"],"modulo":"vendas","corpo":[{"nome":"itens","tipo":"{ produtoId: string; quantidade: number; }[] | undefined","opcional":true},{"nome":"motivo","tipo":"string | undefined","opcional":true}],"corpoTipo":"ReturnSaleInput"}},
    carregar: () => import("@/app/api/erp/vendas/[id]/devolver/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/faturar",
    metodos: {"POST":{"descricao":"Emite a nota fiscal do pedido AGUARDANDO_NOTA e, se autorizada, marca o pedido ENVIADO e vincula as contas a receber. Corpo opcional: { modelo: \"NFE\" | \"NFCE\" } (padrao NFE; NF-e exige cliente com endereco completo). Falha se ja houver nota autorizada. Emissao na SEFAZ e irreversivel.","chama":["invoiceSale"],"modulo":"vendas","corpo":[{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/vendas/[id]/faturar/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/preview-nota",
    metodos: {"POST":{"descricao":"Espelho fiscal de um pedido de venda: prévia dos tributos da NF-e/NFC-e antes de emitir.","chama":["previewSaleInvoice"],"modulo":"vendas","corpo":[{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/vendas/[id]/preview-nota/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]/recibo",
    metodos: {"GET":{"descricao":"Recibo de venda imprimível. ?formato=a4 → A4 (impressora comum/PDF); padrão → 80mm térmico.","chama":["getPedidoVendaParaRecibo"],"modulo":"caixa","query":["formato"]}},
    carregar: () => import("@/app/api/erp/vendas/[id]/recibo/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/[id]",
    metodos: {"PUT":{"descricao":"EDITAR pedido em 'Aguardando nota' (antes de emitir a NF): troca itens/dados com estorno e reaplicação transacional de estoque, contas a receber e comissão.","chama":["editConfirmedSale"],"modulo":"vendas","corpo":[{"nome":"clienteId","tipo":"string | null | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | null | undefined","opcional":true},{"nome":"observacoes","tipo":"string | null | undefined","opcional":true},{"nome":"vendedorId","tipo":"string | null | undefined","opcional":true},{"nome":"desconto","tipo":"number | undefined","opcional":true},{"nome":"frete","tipo":"number | undefined","opcional":true},{"nome":"senhaAdmin","tipo":"string | undefined","opcional":true},{"nome":"itens","tipo":"{ produtoId: string; quantidade: number; precoUnitario: number; desconto?: number; tipoPreco?: TipoPrecoVenda | null; }[]"}],"corpoTipo":"EditSaleInput"},"DELETE":{"descricao":"EXCLUIR pedido de venda — restrito a perfil ADMIN (gate de servidor).","chama":["deleteSale"],"admin":true}},
    carregar: () => import("@/app/api/erp/vendas/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas/checkout",
    metodos: {"POST":{"descricao":"Checkout de balcão em um clique: cria + confirma + emite a nota (NFC-e/NF-e). Erros de emissão NÃO derrubam a requisição — voltam em `emitErro`, com a venda preservada.","chama":["checkoutSale"],"modulo":"vendas","corpo":[{"nome":"clienteId","tipo":"string | null | undefined","opcional":true},{"nome":"depositoId","tipo":"string | undefined","opcional":true},{"nome":"canal","tipo":"string | undefined","opcional":true},{"nome":"statusInicial","tipo":"\"RASCUNHO\" | \"AGUARDANDO_PAGAMENTO\" | undefined","opcional":true},{"nome":"naturezaOperacao","tipo":"string | undefined","opcional":true},{"nome":"vendedor","tipo":"string | undefined","opcional":true},{"nome":"vendedorId","tipo":"string | null | undefined","opcional":true},{"nome":"condicaoPagamento","tipo":"string | undefined","opcional":true},{"nome":"formaPagamento","tipo":"string | undefined","opcional":true},{"nome":"boletoOpcoes","tipo":"{ contaBancariaId?: string | null; parcelas?: number | null; primeiroVencimento?: string | null; datas?: string[] | null; valores?: number[…","opcional":true},{"nome":"observacoes","tipo":"string | undefined","opcional":true},{"nome":"observacoesInternas","tipo":"string | undefined","opcional":true},{"nome":"desconto","tipo":"number | undefined","opcional":true},{"nome":"frete","tipo":"number | undefined","opcional":true},{"nome":"reservarEstoque","tipo":"boolean | undefined","opcional":true},{"nome":"senhaAdmin","tipo":"string | undefined","opcional":true},{"nome":"itens","tipo":"{ produtoId: string; quantidade: number; precoUnitario: number; desconto?: number; tipoPreco?: TipoPrecoVenda | null; }[]"},{"nome":"modelo","tipo":"\"NFE\" | \"NFCE\" | undefined","opcional":true},{"nome":"emitirFiscal","tipo":"boolean | undefined","opcional":true}]}},
    carregar: () => import("@/app/api/erp/vendas/checkout/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendas",
    metodos: {"POST":{"descricao":"Cria pedido de venda (RASCUNHO) e RESERVA o estoque. Corpo: itens[] { produtoId, quantidade, precoUnitario, desconto?, tipoPreco? } e clienteId (opcional so em canal BALCAO/PDV). Opcionais: canal, depositoId, vendedorId, condicaoPagamento, formaPagamento, desconto, frete, observacoes, reservarEstoque, statusInicial. Desconto acima do limite exige senhaAdmin.","chama":["createSale"],"modulo":"vendas","corpo":[{"nome":"canal","tipo":"?"},{"nome":"clienteId","tipo":"?"},{"nome":"itens","tipo":"?"}]}},
    carregar: () => import("@/app/api/erp/vendas/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendedores/[id]",
    metodos: {"PATCH":{"descricao":"Atualiza vendedor (nome, percentual, ativo) — restrito a ADMIN.","chama":["updateVendedor"],"admin":true,"corpo":[{"nome":"nome","tipo":"string | undefined","opcional":true},{"nome":"email","tipo":"string | null | undefined","opcional":true},{"nome":"percentualComissao","tipo":"number | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"Partial<VendedorInput>"}},
    carregar: () => import("@/app/api/erp/vendedores/[id]/route") as unknown as Promise<RouteModule>
  },
  {
    rota: "/api/erp/vendedores",
    metodos: {"GET":{"descricao":"Lista os vendedores da empresa (ativos e inativos) com e-mail e percentual de comissão.","chama":["listVendedores"]},"POST":{"descricao":"Cadastro de vendedor (percentual de comissão) — restrito a ADMIN.","chama":["createVendedor"],"admin":true,"corpo":[{"nome":"nome","tipo":"string"},{"nome":"email","tipo":"string | null | undefined","opcional":true},{"nome":"percentualComissao","tipo":"number | undefined","opcional":true},{"nome":"ativo","tipo":"boolean | undefined","opcional":true}],"corpoTipo":"VendedorInput"}},
    carregar: () => import("@/app/api/erp/vendedores/route") as unknown as Promise<RouteModule>
  }
];
