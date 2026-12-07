/**
 * Gera src/mcp/erp-catalog.generated.ts: o catálogo de TODAS as operações do ERP
 * (rotas src/app/api/erp/**) que o MCP expõe pelas ferramentas erp_listar_operacoes,
 * erp_consultar e erp_executar.
 *
 * Para cada método (GET/POST/PUT/PATCH/DELETE) extrai, com o compilador do TypeScript:
 * - descrição: comentário imediatamente acima do handler (ou o do topo do arquivo);
 * - módulo exigido (`requireModulo("x")`) e se exige perfil admin (`requireAdmin()`);
 * - parâmetros de query (`searchParams.get("x")`);
 * - campos do corpo JSON: pelo TIPO real (asserção `as X`, parâmetro do caso de uso que
 *   recebe o corpo, ou anotação), ou pelos acessos `body.x` / desestruturação;
 * - campos multipart (`formData.get("x")`).
 *
 * Rode sempre que criar/alterar rotas do ERP:  npm run mcp:catalogo
 * O teste `npx tsx scripts/test-mcp-erp.ts` falha se o catálogo estiver desatualizado.
 */
import * as ts from "typescript";
import { readdirSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = join(__dirname, "..");
const API_DIR = join(ROOT, "src/app/api/erp");
const OUT = join(ROOT, "src/mcp/erp-catalog.generated.ts");
const METODOS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

/**
 * Rotas que NÃO entram no MCP:
 * - assistente: é o próprio chat de IA do ERP (evita IA chamando IA);
 * - realtime: stream SSE para o navegador;
 * - qz: assinatura da impressora local do navegador (QZ Tray);
 * - configuracoes/agente: chaves de API e telefones autorizados do agente — uma chave
 *   não pode emitir outra chave nem autorizar novos números (escalada de acesso).
 */
const EXCLUIDAS = [/^assistente(\/|$)/, /^realtime(\/|$)/, /^qz(\/|$)/, /^configuracoes\/agente(\/|$)/];

export function listarRotas(dir = API_DIR): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...listarRotas(p));
    else if (nome === "route.ts") out.push(p);
  }
  return out.sort();
}

export function caminhoRelativo(arquivo: string): string {
  return relative(API_DIR, arquivo).split(sep).slice(0, -1).join("/");
}

export function rotaIncluida(rel: string): boolean {
  return !EXCLUIDAS.some((re) => re.test(rel));
}

type Campo = { nome: string; tipo: string; opcional?: boolean };
type OperacaoMeta = {
  descricao: string;
  modulo?: string;
  admin?: boolean;
  query?: string[];
  corpo?: Campo[];
  corpoTipo?: string;
  multipart?: string[];
  chama?: string[];
};

function textoComentarios(sf: ts.SourceFile, pos: number): string {
  const ranges = ts.getLeadingCommentRanges(sf.text, pos) ?? [];
  return ranges
    .map((r) =>
      sf.text
        .slice(r.pos, r.end)
        .replace(/^\/\*\*?|\*\/$/g, "")
        .split("\n")
        .map((l) => l.replace(/^\s*(\/\/+|\*)\s?/, "").trim())
        .filter(Boolean)
        .join(" ")
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function encurtar(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function main() {
  const configPath = join(ROOT, "tsconfig.json");
  const cfg = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, ROOT);
  const todas = listarRotas();
  const rotas = todas.filter((f) => rotaIncluida(caminhoRelativo(f)));
  const program = ts.createProgram(rotas, { ...parsed.options, noEmit: true, incremental: false });
  const checker = program.getTypeChecker();

  function camposDoTipo(type: ts.Type, ctx: ts.Node): Campo[] | null {
    if (type.flags & ts.TypeFlags.Any || type.flags & ts.TypeFlags.Unknown) return null;
    const alvo = type.isUnion() ? type.types.find((t) => t.getProperties().length > 0) ?? type : type;
    const props = checker.getPropertiesOfType(alvo);
    if (!props.length) return null;
    return props.slice(0, 60).map((p) => {
      const t = checker.getTypeOfSymbolAtLocation(p, ctx);
      const opcional = (p.flags & ts.SymbolFlags.Optional) !== 0;
      return {
        nome: p.getName(),
        tipo: encurtar(checker.typeToString(t, ctx, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseFullyQualifiedType).replace(/import\("[^"]+"\)\./g, ""), 140),
        ...(opcional ? { opcional: true } : {})
      };
    });
  }

  /** Campos acessados numa variável sem tipo (`body.x`, `const { a } = body`). */
  function camposPorUso(fn: ts.Node, nomeVar: string): Campo[] {
    const nomes = new Set<string>();
    const visitar = (n: ts.Node) => {
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === nomeVar) {
        nomes.add(n.name.text);
      }
      if (
        ts.isVariableDeclaration(n) &&
        ts.isObjectBindingPattern(n.name) &&
        n.initializer &&
        ts.isIdentifier(n.initializer) &&
        n.initializer.text === nomeVar
      ) {
        for (const el of n.name.elements) nomes.add((el.propertyName ?? el.name).getText());
      }
      ts.forEachChild(n, visitar);
    };
    visitar(fn);
    return [...nomes].map((nome) => ({ nome, tipo: "?" }));
  }

  function corpoDaRequisicao(fn: ts.Node): { campos?: Campo[]; tipo?: string } {
    let achado: { campos?: Campo[]; tipo?: string } = {};
    const visitar = (n: ts.Node) => {
      if (achado.campos) return;
      if (
        ts.isCallExpression(n) &&
        ts.isPropertyAccessExpression(n.expression) &&
        n.expression.name.text === "json" &&
        n.arguments.length === 0 &&
        /^(request|req)$/.test(n.expression.expression.getText())
      ) {
        // Sobe por `.catch(...)`, parênteses e `await` até o uso do corpo.
        let atual: ts.Node = n;
        for (;;) {
          const p = atual.parent;
          if (ts.isParenthesizedExpression(p) || ts.isAwaitExpression(p)) { atual = p; continue; }
          if (ts.isPropertyAccessExpression(p) && p.name.text === "catch" && ts.isCallExpression(p.parent)) { atual = p.parent; continue; }
          break;
        }
        const pai = atual.parent;
        let tipo: ts.Type | undefined;
        if (ts.isAsExpression(pai) || ts.isTypeAssertionExpression(pai)) {
          tipo = checker.getTypeFromTypeNode(pai.type);
        } else if (ts.isCallExpression(pai) && pai.arguments.includes(atual as ts.Expression)) {
          tipo = checker.getContextualType(atual as ts.Expression);
        } else if (ts.isVariableDeclaration(pai)) {
          if (pai.type) tipo = checker.getTypeFromTypeNode(pai.type);
          else if (ts.isObjectBindingPattern(pai.name)) {
            achado = { campos: pai.name.elements.map((el) => ({ nome: (el.propertyName ?? el.name).getText(), tipo: "?" })) };
            return;
          } else if (ts.isIdentifier(pai.name)) {
            const usados = camposPorUso(fn, pai.name.text);
            if (usados.length) { achado = { campos: usados }; return; }
          }
        }
        if (tipo) {
          const campos = camposDoTipo(tipo, atual);
          if (campos) {
            const nomeTipo = checker.typeToString(tipo, atual);
            achado = { campos, ...(/^[A-Za-z_][\w.]*(<.*>)?$/.test(nomeTipo) ? { tipo: nomeTipo } : {}) };
            return;
          }
        }
        // Sem tipo útil: a variável costuma ser repassada a um caso de uso tipado
        // (`createCliente(scope, body)`) — usa o tipo do parâmetro que a recebe.
        if (ts.isVariableDeclaration(pai) && ts.isIdentifier(pai.name)) {
          const nomeVar = pai.name.text;
          let doParametro: Campo[] | null = null;
          let nomeTipoParam: string | undefined;
          const buscar = (m: ts.Node) => {
            if (doParametro) return;
            if (ts.isCallExpression(m)) {
              for (const arg of m.arguments) {
                if (ts.isIdentifier(arg) && arg.text === nomeVar) {
                  const t = checker.getContextualType(arg);
                  const c = t ? camposDoTipo(t, arg) : null;
                  if (c) {
                    doParametro = c;
                    const nt = checker.typeToString(t!, arg);
                    if (/^[A-Za-z_][\w.]*(<.*>)?$/.test(nt)) nomeTipoParam = nt;
                    return;
                  }
                }
              }
            }
            ts.forEachChild(m, buscar);
          };
          buscar(fn);
          if (doParametro) { achado = { campos: doParametro, ...(nomeTipoParam ? { tipo: nomeTipoParam } : {}) }; return; }
        }
        // Último recurso: os acessos `body.x` à variável que recebeu o corpo.
        if (ts.isVariableDeclaration(pai) && ts.isIdentifier(pai.name)) {
          const usados = camposPorUso(fn, pai.name.text);
          if (usados.length) achado = { campos: usados };
        }
      }
      ts.forEachChild(n, visitar);
    };
    visitar(fn);
    return achado;
  }

  function literaisDeGet(fn: ts.Node, filtro: (receptor: string) => boolean): string[] {
    const out = new Set<string>();
    const visitar = (n: ts.Node) => {
      if (
        ts.isCallExpression(n) &&
        ts.isPropertyAccessExpression(n.expression) &&
        (n.expression.name.text === "get" || n.expression.name.text === "getAll") &&
        n.arguments.length === 1 &&
        ts.isStringLiteral(n.arguments[0]) &&
        filtro(n.expression.expression.getText())
      ) {
        out.add(n.arguments[0].text);
      }
      ts.forEachChild(n, visitar);
    };
    visitar(fn);
    return [...out];
  }

  /** Funções de domínio/serviço chamadas pelo handler (pista do que a operação faz). */
  function chamadasDeDominio(fn: ts.Node): string[] {
    const out = new Set<string>();
    const visitar = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const sym = checker.getSymbolAtLocation(n.expression);
        const decl = sym?.declarations?.[0];
        if (decl && (ts.isImportSpecifier(decl) || ts.isImportClause(decl))) {
          const origem = (decl.parent.parent.parent as ts.ImportDeclaration).moduleSpecifier;
          const mod = ts.isStringLiteral(origem) ? origem.text : "";
          if (/^@\/(domains|lib\/services|lib\/fiscal|lib\/integrations)/.test(mod) || (/^@\//.test(mod) && !/^@\/lib\/(auth|db|http)/.test(mod))) {
            out.add(n.expression.text);
          }
        }
      }
      ts.forEachChild(n, visitar);
    };
    visitar(fn);
    return [...out].slice(0, 8);
  }

  const entradas: string[] = [];
  for (const arquivo of rotas) {
    const sf = program.getSourceFile(arquivo);
    if (!sf) throw new Error(`Arquivo não carregado: ${arquivo}`);
    const rel = caminhoRelativo(arquivo);
    const comentarioArquivo = sf.statements.length ? textoComentarios(sf, sf.statements[0].getFullStart()) : "";
    const metodos: Record<string, OperacaoMeta> = {};

    for (const st of sf.statements) {
      let nome: string | undefined;
      let corpoFn: ts.Node | undefined;
      const exportado = ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (!exportado) continue;
      if (ts.isFunctionDeclaration(st) && st.name) { nome = st.name.text; corpoFn = st; }
      else if (ts.isVariableStatement(st)) {
        const d = st.declarationList.declarations[0];
        if (ts.isIdentifier(d.name)) { nome = d.name.text; corpoFn = d.initializer; }
      }
      if (!nome || !corpoFn || !(METODOS as readonly string[]).includes(nome)) continue;

      const texto = corpoFn.getText();
      const descricao = textoComentarios(sf, st.getFullStart()) || comentarioArquivo;
      const modulo = /requireModulo\(\s*"([^"]+)"/.exec(texto)?.[1];
      const admin = /requireAdmin\(\)/.test(texto);
      const query = literaisDeGet(corpoFn, (r) => /searchParams/.test(r));
      const multipart = /\.formData\(\)/.test(texto) ? literaisDeGet(corpoFn, (r) => !/searchParams/.test(r)) : [];
      const corpo = nome === "GET" ? {} : corpoDaRequisicao(corpoFn);

      const chama = chamadasDeDominio(corpoFn);
      const meta: OperacaoMeta = { descricao: encurtar(descricao || `${nome} ${rel}`, 600) };
      if (chama.length) meta.chama = chama;
      if (modulo) meta.modulo = modulo;
      if (admin) meta.admin = true;
      if (query.length) meta.query = query;
      if (corpo.campos?.length) meta.corpo = corpo.campos;
      if (corpo.tipo) meta.corpoTipo = corpo.tipo;
      if (multipart.length) meta.multipart = multipart;
      metodos[nome] = meta;
    }
    if (!Object.keys(metodos).length) continue;

    entradas.push(
      `  {\n    rota: ${JSON.stringify(`/api/erp/${rel}`)},\n    metodos: ${JSON.stringify(metodos)},\n    carregar: () => import(${JSON.stringify(`@/app/api/erp/${rel}/route`)}) as unknown as Promise<RouteModule>\n  }`
    );
  }

  const conteudo = `/* eslint-disable */
// ARQUIVO GERADO por scripts/gerar-catalogo-mcp.ts — NÃO EDITE À MÃO.
// Regenere com: npm run mcp:catalogo
import type { ErpOperacaoCatalogo, RouteModule } from "./erp-catalog-types";

export const ERP_CATALOGO: ErpOperacaoCatalogo[] = [
${entradas.join(",\n")}
];
`;
  const anterior = (() => { try { return readFileSync(OUT, "utf8"); } catch { return ""; } })();
  if (anterior !== conteudo) writeFileSync(OUT, conteudo);
  console.log(`Catálogo MCP: ${entradas.length} rotas (de ${todas.length}; ${todas.length - rotas.length} excluídas) → ${relative(ROOT, OUT)}${anterior === conteudo ? " (sem mudanças)" : ""}`);
}

if (require.main === module) main();
