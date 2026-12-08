# MCP do XERP — operar o sistema inteiro por IA

O XERP expõe um servidor **MCP (Model Context Protocol)**. Com ele, Claude e outros
assistentes compatíveis operam o ERP da empresa: emitem e cancelam NF-e, NFC-e, NFS-e e
MDF-e, importam entradas, manifestam NF-e da SEFAZ, geram SPED, apuram impostos, lançam e
baixam contas, conciliam OFX, cadastram e configuram.

## Como funciona

| Ferramenta | O que faz |
| --- | --- |
| `erp_listar_operacoes` | Catálogo de **todas** as operações das telas (≈310 operações em 249 rotas). Busca por palavra (`"entrada xml"`, `"sped"`, `"cancelar nota"`) ou por área (`fiscal`, `entradas-fiscais`, `sped-fiscal`, `financeiro`…). Devolve rota, descrição, módulo exigido, parâmetros de query e campos do corpo. |
| `erp_consultar` | Leitura (GET): listas, detalhes, relatórios, apurações e downloads (XML/CSV/TXT como texto; PDF/ZIP em base64). |
| `erp_executar` | Escrita (POST/PUT/PATCH/DELETE). Exige `confirmar: true`, que a IA só envia depois que você confirma. Aceita upload de arquivo (certificado A1, OFX, logotipo). |
| Ferramentas curadas | `buscar_produto`, `emitir_nfse`, `faturar_pedido`… As mesmas do chat interno, com fluxos guiados. |

As ferramentas `erp_*` **não reimplementam regra nenhuma**. Elas executam, dentro do
servidor, as mesmas rotas `/api/erp/**` usadas pelas telas, com a sessão do **usuário que
criou a chave**. Por isso valem as mesmas validações:

- isolamento por empresa;
- módulos liberados ao perfil e ao plano da conta;
- ações restritas a administrador;
- auditoria própria de cada caso de uso.

Cada escrita feita pelo MCP também gera uma linha na `Auditoria` (entidade `MCP`, ação
`MCP_POST`/`MCP_PUT`/…, com a rota e o status, sem o corpo).

Ficam de fora do MCP:

- o chat de IA interno;
- o stream em tempo real;
- a assinatura da impressora QZ;
- as configurações do próprio agente (chaves e telefones). Uma chave não cria outra chave.

## 1. Gerar a chave

1. No ERP, abra **Configurações → IA → Chaves de API do Agente (MCP)**. A ação é restrita
   a administradores.
2. Escolha o papel **Gestor (sistema completo)**, dê um nome e clique em **Gerar chave**.
3. Copie a chave `jrb_agent_…`. Ela aparece uma única vez.

> Para claude.ai e ChatGPT, prefira o login OAuth (abaixo): não há chave para copiar
> nem guardar.

A chave opera com as permissões **do seu usuário** naquela empresa. Se o usuário for
desativado ou perder o vínculo, a chave para de operar. Chaves criadas antes de
2026-12-07 não têm usuário e só dão acesso às ferramentas curadas: gere uma nova.

> **Segurança:** a chave equivale ao seu login no ERP. Não cole a chave em conversas e
> não a commite. Revogue-a na mesma tela se vazar.

## 2. Conectar

Endpoint: `https://erp.sisgov.app.br/api/mcp/http` (Streamable HTTP/JSON-RPC), com o
cabeçalho `Authorization: Bearer <chave>`.

### Claude Code

```bash
claude mcp add --transport http xerp https://erp.sisgov.app.br/api/mcp/http --header "Authorization: Bearer SUA_CHAVE"
```

### Claude Desktop

Use a ponte `mcp-remote`, que precisa do Node.js. Em `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "xerp": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "https://erp.sisgov.app.br/api/mcp/http", "--header", "Authorization:${XERP_AUTH}"],
      "env": { "XERP_AUTH": "Bearer SUA_CHAVE" }
    }
  }
}
```

### Cursor, VS Code e outros clientes MCP com cabeçalho personalizado

Use a URL e o cabeçalho acima.

### claude.ai (web/celular) e ChatGPT, com login OAuth (sem chave)

1. **claude.ai:** em Configurações → Conectores, adicione um conector personalizado com a
   URL `https://erp.sisgov.app.br/api/mcp/http`. Deixe client ID e client secret em branco.
   **ChatGPT:** o caminho equivalente é um conector MCP personalizado com a mesma URL.
2. O aplicativo abre a tela de login do XERP. Entre com seu usuário. Se você tiver mais de
   uma empresa, entre primeiro na empresa que quer conectar.
3. Confira na tela de consentimento o aplicativo, a empresa e o usuário, e clique em
   **Autorizar**.
4. Pronto. O acesso vale para aquela empresa, com as **suas** permissões. Ele se renova
   sozinho por até 30 dias de inatividade.
5. Para desconectar, use **Configurações → IA → Aplicativos conectados**. O administrador
   desconecta qualquer aplicativo; os demais usuários, só os que eles mesmos autorizaram.
   O aplicativo também pode revogar o próprio acesso.

**Como funciona por dentro** (spec MCP Authorization):
- descoberta por `/.well-known/oauth-protected-resource` e
  `/.well-known/oauth-authorization-server`, indicada no `WWW-Authenticate` do 401;
- registro dinâmico de cliente em `/api/oauth/registrar`;
- código de autorização com PKCE S256 obrigatório (10 min, uso único);
- token de acesso de 1 h e refresh rotativo de 30 dias, em `/api/oauth/token`;
- revogação em `/api/oauth/revogar`.

Só guardamos hashes. O consentimento exige o login normal do ERP, inclusive o 2FA. A tela
de consentimento não abre dentro de iframe.

O endereço público vem de `ERP_BASE`, já definido no `deploy/erp-stack.yml`. Ele precisa
ser exatamente o domínio HTTPS do ERP, senão a descoberta aponta para o lugar errado.

### stdio (`npm run mcp:stdio`)

Este modo exige acesso direto ao banco (`DATABASE_URL`). Use só em desenvolvimento. Em
produção o Postgres fica fechado na rede interna da VPS e deve continuar assim.

## 3. Exemplos de pedidos

- "Liste as NF-e recebidas da SEFAZ deste mês que ainda não foram importadas e importe a
  da CIA Industrial."
- "Importe este XML de entrada e processe com as finalidades sugeridas."
- "Gere o SPED Fiscal de novembro/2026 e me mostre a análise antes de marcar como enviado."
- "Cancele a NF-e 1234 com a justificativa 'erro no destinatário'."
- "Importe este OFX na conta Sicoob e concilie o que bater com as contas a receber."
- "Qual a apuração do presumido do 3º trimestre? Exporte para o contador."

A IA localiza a operação no catálogo, consulta o que precisa e, antes de qualquer
alteração, mostra o que vai fazer e pede sua confirmação.

## 4. Manutenção (para desenvolvedores e agentes)

- O catálogo é **gerado**: `src/mcp/erp-catalog.generated.ts`. Ao criar ou alterar uma
  rota em `src/app/api/erp/**`, rode `npm run mcp:catalogo` e commite o arquivo gerado.
- Comente o handler (linha `//` ou `/** */` logo acima de `export async function POST`).
  Esse comentário vira a descrição que a IA lê. Tipar o corpo (`as Tipo` ou um parâmetro
  tipado no caso de uso) faz os campos aparecerem no catálogo.
- Testes:
  - `npm run test:mcp`: confere se o catálogo está em dia e, com `DATABASE_URL` e seed,
    executa operações reais, auditoria, confirmação e bloqueios de permissão;
  - `npm run test:mcp-oauth`: fluxo OAuth completo, PKCE, reuso de código/refresh,
    revogação, cliente confidencial e usuário desativado.
- Para excluir uma rota do MCP, use a lista `EXCLUIDAS` em `scripts/gerar-catalogo-mcp.ts`.
- Arquivos principais:
  - `src/mcp/server.ts`: protocolo e ferramentas;
  - `src/mcp/erp-ops.ts`: execução das rotas;
  - `src/lib/auth/agent-context.ts`: sessão do agente (AsyncLocalStorage consultado por
    `getSession`);
  - `src/mcp/auth.ts`: chave ou token OAuth → empresa, usuário e ambiente fiscal;
  - `src/mcp/oauth.ts`: servidor de autorização OAuth;
  - `src/app/oauth/autorizar/page.tsx`: tela de consentimento.
