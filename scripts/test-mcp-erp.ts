/**
 * Teste do MCP "sistema completo" (erp_listar_operacoes / erp_consultar / erp_executar).
 *
 * 1. Catálogo em dia: toda rota de src/app/api/erp (menos as excluídas) está no catálogo
 *    gerado, e vice-versa. Falhou? Rode `npm run mcp:catalogo`.
 * 2. Roteamento: segmentos fixos ganham dos dinâmicos; ids são extraídos.
 * 3. Com banco (DATABASE_URL + seed): executa operações reais como o admin do seed,
 *    confere auditoria, confirmação obrigatória, chave sem usuário, usuário inativo e
 *    usuário sem permissão de módulo. Cria e remove os próprios dados de teste.
 *
 * Uso: npx tsx scripts/test-mcp-erp.ts   (sem DATABASE_URL roda só as partes 1 e 2)
 */
import assert from "node:assert/strict";
import { ERP_CATALOGO } from "../src/mcp/erp-catalog.generated";
import { caminhoRelativo, listarRotas, rotaIncluida } from "./gerar-catalogo-mcp";
import { encontrarRota } from "../src/mcp/erp-ops";

async function main() {
  // 1. Catálogo em dia ------------------------------------------------------------------
  const noDisco = listarRotas()
    .map(caminhoRelativo)
    .filter(rotaIncluida)
    .map((r) => `/api/erp/${r}`)
    .sort();
  const noCatalogo = ERP_CATALOGO.map((o) => o.rota).sort();
  const faltando = noDisco.filter((r) => !noCatalogo.includes(r));
  const sobrando = noCatalogo.filter((r) => !noDisco.includes(r));
  assert.deepEqual(
    { faltando, sobrando },
    { faltando: [], sobrando: [] },
    "Catálogo MCP desatualizado — rode: npm run mcp:catalogo"
  );
  assert.ok(!noCatalogo.some((r) => r.startsWith("/api/erp/configuracoes/agente")), "rotas de chave do agente não podem estar no MCP");
  assert.ok(!noCatalogo.some((r) => r.startsWith("/api/erp/assistente")), "o chat de IA não entra no MCP");
  console.log(`OK catálogo: ${noCatalogo.length} rotas em dia`);

  // 2. Roteamento ------------------------------------------------------------------------
  const cancelar = encontrarRota("/api/erp/fiscal/abc123/cancelar");
  assert.equal(cancelar?.op.rota, "/api/erp/fiscal/[id]/cancelar");
  assert.deepEqual(cancelar?.params, { id: "abc123" });
  assert.equal(encontrarRota("fiscal/configuracao")?.op.rota, "/api/erp/fiscal/configuracao", "fixo ganha do [id]");
  assert.equal(encontrarRota("https://x/api/erp/sped-fiscal?ano=2026")?.op.rota, "/api/erp/sped-fiscal");
  assert.equal(encontrarRota("/api/admin/empresas"), null, "fora de /api/erp não é alcançável");
  assert.equal(encontrarRota("/api/erp/configuracoes/agente/chaves"), null, "chaves do agente fora do MCP");
  console.log("OK roteamento");

  if (!process.env.DATABASE_URL) {
    console.log("Sem DATABASE_URL: partes com banco puladas.");
    return;
  }

  // 3. Com banco -------------------------------------------------------------------------
  const { prisma } = await import("../src/lib/db/prisma");
  const { createAgentApiKey, resolveTenantFromApiKey } = await import("../src/mcp/auth");
  const { handleMcpRequest } = await import("../src/mcp/server");

  const admin = await prisma.usuario.findFirst({
    where: { vinculos: { some: { ativo: true, perfil: { nome: { in: ["SUPER_ADMIN", "COMPANY_ADMIN", "TENANT_ADMIN"] } } } } },
    include: { vinculos: { where: { ativo: true }, take: 1 } }
  });
  assert.ok(admin, "Seed sem usuário admin — rode `npx prisma db seed`.");
  const v = admin.vinculos[0];
  const scope = { tenantId: v.tenantId, empresaId: v.empresaId! };
  const criados: { chaves: string[]; clientes: string[]; usuarios: string[]; perfis: string[] } = {
    chaves: [],
    clientes: [],
    usuarios: [],
    perfis: []
  };

  type Resp = { result?: { content?: Array<{ text: string }>; isError?: boolean; tools?: Array<{ name: string }> }; error?: { message: string } };
  const chamar = async (chave: string, method: string, params?: Record<string, unknown>) => {
    const ctx = await resolveTenantFromApiKey(chave);
    assert.ok(ctx, "chave não resolveu");
    return (await handleMcpRequest({ jsonrpc: "2.0", id: 1, method, params }, ctx)) as Resp;
  };
  const ferramenta = async (chave: string, name: string, args: Record<string, unknown>) => {
    const r = await chamar(chave, "tools/call", { name, arguments: args });
    if (r.error) return { isError: true, dados: { error: r.error.message } as Record<string, unknown> };
    return { isError: Boolean(r.result?.isError), dados: JSON.parse(r.result!.content![0].text) as Record<string, unknown> };
  };

  try {
    const k = await createAgentApiKey(scope, { nome: "teste mcp", role: "GESTOR", usuarioId: admin.id });
    criados.chaves.push(k.id);

    const lista = await chamar(k.chave, "tools/list");
    const nomes = lista.result!.tools!.map((t) => t.name);
    assert.ok(nomes.includes("erp_executar") && nomes.includes("erp_consultar") && nomes.includes("buscar_produto"));

    const init = await chamar(k.chave, "initialize", { protocolVersion: "2025-06-18" });
    assert.equal((init.result as unknown as { protocolVersion: string }).protocolVersion, "2025-06-18");

    const busca = await ferramenta(k.chave, "erp_listar_operacoes", { busca: "entradas xml" });
    assert.ok((busca.dados.operacoes as Array<{ rota: string }>).some((o) => o.rota === "/api/erp/entradas-fiscais/xml"));
    const sped = await ferramenta(k.chave, "erp_listar_operacoes", { area: "sped-fiscal" });
    assert.ok((sped.dados.total as number) >= 10, "SPED no catálogo");
    console.log("OK listagem/busca do catálogo");

    const consulta = await ferramenta(k.chave, "erp_consultar", { caminho: "/api/erp/regras-tributarias" });
    assert.equal(consulta.isError, false, JSON.stringify(consulta.dados));
    assert.equal(consulta.dados.status, 200);
    console.log("OK erp_consultar GET /api/erp/regras-tributarias");

    const corpo = { razaoSocial: "Cliente Teste MCP LTDA", documento: "11222333000181" };
    const semConfirmar = await ferramenta(k.chave, "erp_executar", { metodo: "POST", caminho: "/api/erp/clientes", corpo });
    assert.equal(semConfirmar.isError, true);
    assert.match(String(semConfirmar.dados.error), /confirmar=true/);
    assert.equal(await prisma.cliente.count({ where: { ...scope, documento: corpo.documento } }), 0, "nada criado sem confirmar");

    const criou = await ferramenta(k.chave, "erp_executar", { metodo: "POST", caminho: "/api/erp/clientes", corpo, confirmar: true });
    assert.equal(criou.isError, false, JSON.stringify(criou.dados));
    const clienteId = (criou.dados.dados as { id: string }).id;
    criados.clientes.push(clienteId);
    const cliente = await prisma.cliente.findUnique({ where: { id: clienteId } });
    assert.equal(cliente?.empresaId, scope.empresaId, "criado na empresa da chave");
    const audit = await prisma.auditoria.findFirst({ where: { entidade: "MCP", entidadeId: k.id, acao: "MCP_POST" } });
    assert.equal(audit?.usuarioId, admin.id, "auditoria com o usuário da chave");
    console.log("OK erp_executar POST (confirmação obrigatória + auditoria)");

    const detalhe = await ferramenta(k.chave, "erp_consultar", { caminho: `/api/erp/clientes/${clienteId}` });
    assert.equal(detalhe.dados.status, 200, JSON.stringify(detalhe.dados).slice(0, 300));
    console.log("OK rota com [id]");

    const naoExiste = await ferramenta(k.chave, "erp_consultar", { caminho: "/api/erp/nao-existe" });
    assert.equal(naoExiste.dados.status, 404);

    // Chave antiga, sem usuário: só ferramentas curadas.
    const legada = await createAgentApiKey(scope, { nome: "legada", role: "GESTOR" });
    criados.chaves.push(legada.id);
    const listaLegada = (await chamar(legada.chave, "tools/list")).result!.tools!.map((t) => t.name);
    assert.ok(!listaLegada.includes("erp_executar") && listaLegada.includes("dashboard"));
    const negada = await chamar(legada.chave, "tools/call", { name: "erp_consultar", arguments: { caminho: "/api/erp/clientes" } });
    assert.ok(negada.error, "chave sem usuário não executa erp_*");

    // Chave de vendedor: sem sistema completo, mesmo com usuário.
    const vend = await createAgentApiKey(scope, { nome: "vendedor", role: "VENDEDOR", usuarioId: admin.id });
    criados.chaves.push(vend.id);
    assert.ok(!(await chamar(vend.chave, "tools/list")).result!.tools!.some((t) => t.name === "erp_executar"));
    console.log("OK chave sem usuário / vendedor sem sistema completo");

    // Usuário sem o módulo "regras-tributarias": a própria rota nega (403), como na tela.
    const perfil = await prisma.perfil.create({
      data: { tenantId: scope.tenantId, nome: `MCP_TESTE_${Date.now()}`, permissoes: { create: [{ tenantId: scope.tenantId, modulo: "dashboard", acao: "acessar" }] } }
    });
    criados.perfis.push(perfil.id);
    const restrito = await prisma.usuario.create({
      data: {
        nome: "Restrito MCP",
        email: `restrito.mcp.${Date.now()}@teste.local`,
        senhaHash: "x",
        status: "ATIVO",
        vinculos: { create: { tenantId: scope.tenantId, empresaId: scope.empresaId, perfilId: perfil.id, ativo: true } }
      }
    });
    criados.usuarios.push(restrito.id);
    const kr = await createAgentApiKey(scope, { nome: "restrito", role: "GESTOR", usuarioId: restrito.id });
    criados.chaves.push(kr.id);
    const proibido = await ferramenta(kr.chave, "erp_consultar", { caminho: "/api/erp/regras-tributarias" });
    assert.equal(proibido.dados.status, 403, JSON.stringify(proibido.dados));
    const listaRestrita = await ferramenta(kr.chave, "erp_listar_operacoes", { area: "regras-tributarias", limite: 1 });
    assert.equal((listaRestrita.dados.operacoes as Array<{ semPermissao?: boolean }>)[0].semPermissao, true);

    // Usuário desativado: a chave para de operar.
    await prisma.usuario.update({ where: { id: restrito.id }, data: { status: "INATIVO" } });
    const inativo = await ferramenta(kr.chave, "erp_consultar", { caminho: "/api/erp/regras-tributarias" });
    assert.equal(inativo.isError, true);
    assert.match(String(inativo.dados.error), /não tem mais acesso/);
    console.log("OK permissão por módulo (403) e usuário inativo bloqueado");
  } finally {
    await prisma.auditoria.deleteMany({ where: { entidade: "MCP", entidadeId: { in: criados.chaves } } });
    for (const id of criados.clientes) {
      await prisma.auditoria.deleteMany({ where: { entidadeId: id } });
      await prisma.clienteContato.deleteMany({ where: { clienteId: id } }).catch(() => undefined);
      await prisma.clienteEndereco.deleteMany({ where: { clienteId: id } }).catch(() => undefined);
      await prisma.cliente.delete({ where: { id } }).catch(() => undefined);
    }
    await prisma.chaveApiAgente.deleteMany({ where: { id: { in: criados.chaves } } });
    await prisma.usuarioVinculo.deleteMany({ where: { usuarioId: { in: criados.usuarios } } });
    await prisma.usuario.deleteMany({ where: { id: { in: criados.usuarios } } });
    await prisma.permissao.deleteMany({ where: { perfilId: { in: criados.perfis } } });
    await prisma.perfil.deleteMany({ where: { id: { in: criados.perfis } } });
    await prisma.$disconnect();
  }
  console.log("MCP sistema completo: todos os testes passaram.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
