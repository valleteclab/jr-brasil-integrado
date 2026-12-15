# JR Brasil Integrado

Base inicial da plataforma integrada ERP + ecommerce B2B da JR Brasil Peças & Serviços.

## O que já foi criado

- App Next.js com TypeScript.
- Prisma configurado para PostgreSQL.
- Schema inicial cobrindo ERP, ecommerce, estoque, financeiro, fiscal, compras e OS.
- Manual de agentes de IA em `AGENTS.md`.
- Design system em `DESIGN_SYSTEM.md`.
- Regras de segurança e multiempresa em `SECURITY_MULTI_TENANCY.md`.
- Acompanhamento de desenvolvimento em `STATUS.md`.
- Páginas iniciais:
  - `/` visão da plataforma.
  - `/loja` vitrine B2B inicial.
  - `/erp` shell inicial do backoffice.

## Leitura obrigatória para agentes de IA

Antes de modificar código, todo agente deve ler:

1. `AGENTS.md`
2. `STATUS.md`
3. `DESIGN_SYSTEM.md`
4. `SECURITY_MULTI_TENANCY.md`
5. `README.md`

O projeto será desenvolvido com foco em rastreabilidade, commits pequenos e atualização de status a cada push.

Toda feature deve considerar multiempresa, isolamento por tenant/company, RBAC, auditoria e proteção contra perda/vazamento de dados.

## Como rodar

1. Instale as dependências:

```bash
npm install
```

2. Copie `.env.example` para `.env` e ajuste `DATABASE_URL`.

3. Gere o client Prisma:

```bash
npm run prisma:generate
```

4. Rode o projeto:

```bash
npm run dev
```

## MCP — operar o ERP por IA

Claude e outros clientes MCP operam o sistema inteiro: entradas, SPED, NF-e/NFC-e/NFS-e,
financeiro, cadastros e configurações. Endpoint: `/api/mcp/http`. O claude.ai e o
ChatGPT conectam com login OAuth do próprio usuário; Claude Code e Desktop podem usar uma
chave de Gestor gerada em Configurações → IA. Como conectar, segurança e manutenção do
catálogo: `docs/MCP.md`.

## Agente operador

Módulo liberado por cliente pelo dono do SaaS (`/admin` → cliente → Agente operador; desligado
por padrão). Faz sozinho rotinas do dia a dia e avisa o que fez (painel ERP → Agente operador, sino e
WhatsApp). Primeira rotina: entrada das NF-e recebidas da SEFAZ. Só lança notas com vínculo,
finalidade e duplicatas confiáveis; o resto vira pendência com o motivo, e todo lançamento
pode ser desfeito. Roda pelo cron `/api/cron/agente-operador` (mesmo `CRON_SECRET` da
distribuição). Nota com confiança total é lançada sozinha; as demais viram pendência mostrando,
item a item, o produto, a finalidade e o CFOP que serão usados, e a pessoa só clica em **Confirmar
e lançar** (informando o preço de venda dos produtos novos, já sugerido pela margem padrão). Há
também o modo opcional **só observar**, que analisa as notas sem gravar nada. Teste: `npm run test:agente-operador`; simulação com notas
fictícias: `npm run simular:agente-operador`. Detalhes em `STATUS.md` (2026-12-08, "Agente operador").

## Contratos e licitações

`/erp/contratos` (Financeiro & Fiscal): cadastro dos contratos ganhos em licitação ou firmados com
clientes, com vigência, valor global, aditivos (prazo/valor) e empenhos. As notas emitidas são
vinculadas ao contrato (o sistema sugere as do mesmo órgão/CNPJ) e a tela mostra faturado, saldo a
faturar, saldo de empenho, recebido e os contratos vencendo. É um módulo liberado por cliente pelo
dono do SaaS (`/admin` → cliente → "Contratos e licitações"; desligado por padrão). Avisa o
vencimento no sino e no WhatsApp (roda junto do cron da distribuição), deixa escolher o contrato na
emissão da NF-e/NFS-e e guarda os PDFs do contrato, aditivos e empenhos. Teste: `npm run test:contratos`.

## WhatsApp comercial próprio

O painel `/admin/agente-comercial` pode conectar um número exclusivo pela Evolution API
hospedada na VPS. O administrador gera o QR Code, verifica a conexão, configura a IA e
ativa as respostas aos interessados. A integração é global da plataforma e não acessa
dados operacionais dos clientes. O transporte dos WhatsApps das empresas permanece independente.

O atendimento comercial passa por classificação de escopo, geração e revisão independente
antes do envio. Perguntas alheias ao XERP são redirecionadas; dúvidas sem informação
confirmada ou falhas na validação sinalizam atendimento humano, sem enviar a resposta
livre. A base diferencia CHAT, ERP completo e SPED Fiscal adicional. Instruções
complementares servem apenas como preferências de estilo, não para ampliar o escopo ou
inventar condições comerciais. Respostas pendentes anteriores à proteção são revalidadas.

Uma resposta livre pode consumir três chamadas à IA (escopo, geração e revisão), com
limites de 10s/30s/10s. A classificação e a revisão são probabilísticas: os testes locais
simulam a IA e não substituem a avaliação real após deploy. Não há garantia absoluta
contra desvios. Teste seguro: `npx tsx scripts/test-commercial-delivery.ts`.

Provisionamento, segredos, implantação e limites: `deploy/DEPLOY.md`, seção
“WhatsApp comercial com Evolution”. Não é necessário alterar o schema ou executar seed.

## Próximas etapas técnicas

- Criar migrations do banco.
- Adicionar seed dos dados atuais do protótipo.
- Implementar autenticação e permissões.
- Migrar componentes reais do ERP/ecommerce standalone para módulos Next.js.
- Criar APIs para produtos, clientes, estoque, pedidos e orçamentos.
