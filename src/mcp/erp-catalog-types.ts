/** Tipos do catálogo de operações do ERP exposto pelo MCP (ver erp-catalog.generated.ts). */

export type ErpMetodo = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ErpCampo = { nome: string; tipo: string; opcional?: boolean };

export type ErpOperacaoMeta = {
  /** Comentário do handler (o que a operação faz). */
  descricao: string;
  /** Módulo exigido do usuário (requireModulo). */
  modulo?: string;
  /** Exige perfil administrador (requireAdmin). */
  admin?: boolean;
  /** Parâmetros aceitos na query string. */
  query?: string[];
  /** Campos do corpo JSON ("?" = tipo não inferido). */
  corpo?: ErpCampo[];
  /** Nome do tipo do corpo, quando nomeado. */
  corpoTipo?: string;
  /** Campos de formulário multipart (upload de arquivos). */
  multipart?: string[];
  /** Funções de domínio chamadas (pista do que a operação faz quando falta comentário). */
  chama?: string[];
};

type RouteContext = { params: Record<string, string> };
type RouteHandler = (request: Request, context: RouteContext) => Response | Promise<Response>;
export type RouteModule = Partial<Record<ErpMetodo, RouteHandler>>;

export type ErpOperacaoCatalogo = {
  /** Padrão da rota, ex.: /api/erp/fiscal/[id]/cancelar */
  rota: string;
  metodos: Partial<Record<ErpMetodo, ErpOperacaoMeta>>;
  carregar: () => Promise<RouteModule>;
};
