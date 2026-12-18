# Status do Desenvolvimento JR Brasil Integrado

Este documento acompanha a execução do plano ERP + ecommerce B2B integrado e deve ser atualizado a cada commit/push relevante.

## Repositório

- GitHub: https://github.com/valleteclab/jr-brasil-integrado
- Branch principal: `main`
- Projeto local: `jr-brasil-integrado`

## Convenção de status

- `Concluído`: entregue e commitado.
- `Em andamento`: iniciado, ainda sujeito a alterações.
- `Pendente`: ainda não iniciado.
- `Bloqueado`: depende de decisão, credencial, serviço externo ou infraestrutura.

## Fase 0 — Preparação da base

| Tarefa | Status | Observações |
| --- | --- | --- |
| Criar projeto Next.js + TypeScript | Concluído | Base criada manualmente com App Router. |
| Configurar scripts e dependências iniciais | Concluído | `next`, `react`, `typescript`, `prisma`, `tsx`. |
| Criar configuração Prisma/PostgreSQL | Concluído | `prisma/schema.prisma` criado com datasource PostgreSQL. |
| Modelar entidades centrais ERP + ecommerce | Concluído | Schema refatorado para multiempresa com `Tenant`, `Empresa`, vínculos, RBAC, auditoria e entidades em PT-BR. |
| Criar seed inicial | Concluído | Tenant, empresa, admin, perfil, permissões, categoria, marca, produto, depósito, estoque e cliente B2B. |
| Criar telas iniciais `/`, `/loja`, `/erp` | Concluído | Shell inicial para validar direção visual e rotas. |
| Criar guia de design system para devs | Concluído | `DESIGN_SYSTEM.md` criado com tokens, padrões ERP/loja e regras de implementação. |
| Padronizar tokens CSS globais | Concluído | `globals.css` atualizado com tokens `--jr-*` e aliases `--erp-*`. |
| Versionar MVP ERP standalone como referência | Concluído | Arquivo copiado para `mvp/JR Brasil ERP - Standalone.html`. |
| Criar `.env.example`, `.gitignore` e README | Concluído | Documentação inicial incluída. |
| Inicializar Git local e subir GitHub | Concluído | Repositório privado criado em `valleteclab/jr-brasil-integrado`. |
| Instalar dependências e validar build local | Concluído | `npm install`, `npm run prisma:generate`, `npm run lint` e `npm run build` executados em 2026-05-26. |
| Criar migration inicial do banco | Pendente | Depende de PostgreSQL configurado em `.env`. |

## Fase 1 — Núcleo comercial integrado

| Tarefa | Status | Observações |
| --- | --- | --- |
| Criar camada Prisma client/API base | Concluído | Criado Prisma Client centralizado, escopo temporário de desenvolvimento por `tenantId`/`empresaId` e services iniciais de produtos/clientes. |
| Criar seed operacional completo | Concluído | Empresa fiscal, config fiscal, conta bancária, regras tributárias, fornecedor e catálogo com saldo. |
| Implementar listagem real de produtos na loja | Concluído | `/loja` consome service de produtos com Prisma; sem dados falsos. |
| Implementar cadastro/listagem de clientes no ERP | Concluído | `/erp/clientes` com CRUD completo (contatos, endereços, crédito, aprovação). |
| Implementar CRUD de produtos no ERP | Concluído | `/erp/produtos` cria, edita, inativa e processa XML via APIs reais. |
| Implementar estoque real com saldos e reservas | Concluído | Serviço de estoque transacional (saldo/reserva/baixa/custo médio) + `/erp/estoque`. |
| Implementar pedido de venda entrando no ERP | Concluído | `/erp/vendas`: criar pedido, reservar, confirmar, faturar (NF-e), cancelar. Checkout da loja é evolução futura. |
| Implementar status de pedido e baixa/reserva de estoque | Concluído | Reserva na criação, baixa na confirmação, estorno no cancelamento. |

## Fase 2 — Orçamentos e atendimento

| Tarefa | Status | Observações |
| --- | --- | --- |
| Migrar fluxo de orçamento do protótipo | Concluído | `/erp/orcamentos`: criar, precificar, aprovar, rejeitar. |
| Converter orçamento aprovado em pedido | Concluído | `convertQuoteToPedido` gera `PedidoVenda` e reserva estoque. Portal B2B de aprovação é evolução futura. |
| Criar atendimento unificado ERP | Concluído | `/erp/atendimento`: hub para venda, orçamento e OS. |
| Histórico de interações e notificações | Em andamento | Auditoria registrada em todas as operações; notificações dependem de provedor. |

## Fase 3 — Estoque e compras avançados

| Tarefa | Status | Observações |
| --- | --- | --- |
| Movimentações completas de estoque | Concluído | Entrada, saída, ajuste, transferência, reserva e estorno com idempotência. |
| Inventário físico | Concluído | `/erp/inventarios`: abrir, contar e finalizar gerando ajustes. |
| Pedido de compra completo | Concluído | `/erp/compras`: criar, enviar, receber, cancelar. |
| Recebimento e atualização de custo médio | Concluído | Recebimento aplica entrada de estoque com custo médio e gera conta a pagar. |
| Sugestão de compra por estoque mínimo/giro | Pendente | Depende de histórico de vendas. |

## Fase 4 — Oficina / OS

| Tarefa | Status | Observações |
| --- | --- | --- |
| OS com serviços e peças aplicadas | Concluído | `/erp/os`: lançar serviços (mão de obra) e peças com recálculo de totais. |
| Agenda de técnicos | Pendente | Requer tabela específica de agenda/apontamentos. |
| Apontamento de horas | Em andamento | Horas e valor/hora em `OrdemServicoMaoObra`. |
| OS aguardando peça vinculada a compras | Em andamento | Status `AGUARDANDO_PECAS` disponível; vínculo automático com compras é evolução. |
| Faturamento de OS | Concluído | Baixa de peças no estoque, contas a receber e emissão de NFS-e dos serviços. |

## Fase 5 — Financeiro e fiscal

| Tarefa | Status | Observações |
| --- | --- | --- |
| Contas a pagar/receber reais | Concluído | `/erp/financeiro`: lista, criação avulsa e baixa de contas a pagar/receber. |
| Baixas financeiras | Concluído | Baixa parcial/total com juros/multa/desconto, movimento financeiro e atualização de saldo bancário. |
| Conciliação bancária/OFX | Pendente | Integração futura. |
| NF-e / NFC-e / NFS-e fiscal | Concluído | Emissão funcional (motor tributário, numeração por série, provedor abstrato interno + adapter HTTP Focus/NFe.io/PlugNotas/Webmania), cancelamento e carta de correção. Pronto para plugar credenciais reais. |
| Fluxo de caixa | Concluído | `/erp/fluxo-caixa`: projeção 30/60/90 dias e realizado. |
| Boletos, Pix e cartão | Pendente | Depende de gateway. |

## Fase 6 — BI, automações e escala

| Tarefa | Status | Observações |
| --- | --- | --- |
| Dashboards reais por perfil | Concluído | `/erp` com KPIs reais (vendas, financeiro, fiscal, estoque crítico, OS abertas). |
| Relatórios operacionais e DRE | Concluído | `/erp/relatorios`: vendas, estoque, financeiro, fiscal e DRE simplificado. |
| Notificações WhatsApp/email | Pendente | Depende de provedor definido. |
| Integrações contábeis/transportadoras | Pendente | Futuro. |
| Performance, cache e busca avançada | Pendente | Futuro. |

## Atualizacao operacional - 2026-12-15 - Contratos: modulo por cliente, aviso de vencimento, contrato na emissao e PDF

- **Módulo por cliente**: nova flag `Tenant.contratosHabilitado` (**opt-in, desligada por padrão**, inclusive no plano COMPLETO). O dono do SaaS libera em `/admin` → cliente → Financeiro & Fiscal → "Contratos e licitações". Sem a flag: item some do menu, `/erp/contratos` mostra "Contratos indisponível" e as APIs respondem 403 (guard `src/domains/contratos/contratos-guard.ts`: módulo RBAC `fiscal` + flag). **Valleteclab precisa ser liberada no /admin depois do deploy.**
- **Aviso de vencimento** (`src/domains/contratos/contratos-avisos.ts`): marcos = prazo de aviso do contrato (padrão 60), 30, 15, 7, no dia (0) e vencido (-1); cada marco avisa uma vez (gravado em `ObraContrato.avisoVencimentoMarco/Em`); aditivo de prazo que afasta o vencimento zera o marco. Avisa no sino (usuários com módulo `fiscal`, tipo `CONTRATO_VENCIMENTO`, link `/erp/contratos`) e no WhatsApp configurado na tela (botão "🔔 Avisos", tabela `ContratosConfig`). Roda dentro do `/api/cron/distribuicao` (sem agendamento novo); `/api/cron/contratos` (CRON_SECRET) para disparo manual. "Hoje" no fuso do Brasil.
- **Contrato na emissão**: `FiscalDocumentLinks.obraContratoId` (validado no escopo; contrato encerrado é recusado) e `contratoId` no corpo de `/api/erp/fiscal/emitir/produto` e `/servico`. Componente `ContratoSelect` no wizard de NFS-e e na emissão avulsa de NF-e (some se o módulo não estiver liberado ou não houver contrato ativo; contratos do tomador vêm primeiro com ★; avisa se a nota passa do saldo do contrato/empenho ou se o contrato está vencido). Faturamento de pedido/OS ainda não pergunta o contrato: vincula-se depois na tela do contrato (sugestões).
- **Anexos**: tabela `ContratoAnexo` (bytea no próprio banco, até 10 MB, até 50 por contrato; PDF/PNG/JPEG conferidos pela assinatura; sha256 impede duplicado). Aba "Documentos" no detalhe; `POST /api/erp/contratos/[id]/anexos` (multipart), `GET .../anexos/[anexoId]` (inline ou `?download=1`), exclusão por `DELETE .../itens/[id]?tipo=anexo`.
- **Migration** aditiva `20261215120000_contratos_modulo_anexos` (**pendente em produção**, junto com `20261210140000_contratos_licitacao`).
- **Teste**: `npm run test:contratos` (marcos de aviso, tipo de arquivo; com banco: anexos, avisos sem repetir/vencido/prorrogado, sino, flag). Emissão de NFS-e em homologação local com `contratoId` conferida (nota autorizada já vinculada; contrato de outra empresa recusado).

## Atualizacao operacional - 2026-12-10 - Contratos e licitacoes

- **Pedido**: Valleteclab precisa cadastrar os contratos de licitação para controlar vencimentos e o que já foi faturado em nota.
- **Modelo** (migration aditiva `20261210140000_contratos_licitacao`, **pendente em produção**): o `ObraContrato` do Lucro Presumido virou o cadastro geral de contratos (as medições já vinculadas contam sem retrabalho). Novos campos: `tipoObjeto` (OBRA/SERVICO/FORNECIMENTO), `clienteId`, `modalidadeLicitacao`, `numeroLicitacao`, `numeroProcesso`, `valorGlobal`, `dataAssinatura`, `vigenciaInicio`, `vigenciaFim`, `gestorContrato`, `avisoDiasAntes` (padrão 60). Novas tabelas `ContratoAditivo` (prazo/valor/supressão/reajuste/apostilamento; supressão gravada negativa) e `ContratoEmpenho` (anulação = valor negativo). A modalidade da empreitada continua valendo só para obra (a classificação do Presumido só a usa em serviço de construção civil).
- **Domínio** `src/domains/contratos/contratos-use-cases.ts`: `calcularIndicadores` (puro) dá valor atualizado, vigência atual (maior entre a original e as prorrogações), empenhado, faturado (só notas AUTORIZADAS do ambiente vigente), recebido (baixas das contas a receber das notas), saldos, % executado, situação (VIGENTE/VENCENDO/VENCIDO/ENCERRADO/SEM_VIGENCIA) e alertas (vencimento, faturado acima do empenho ou do contrato, ≥ 90% executado, acréscimos > 25%). Sugere para vínculo as notas autorizadas do mesmo cliente/CNPJ ainda sem contrato. Tudo escopado por tenant/empresa e auditado.
- **Tela** `/erp/contratos` (menu Financeiro & Fiscal → Contratos / licitações; módulo `fiscal`, flag `fiscalHabilitado`): KPIs, filtros ativos/com alerta/todos, busca, cadastro/edição, detalhe com notas vinculadas (+ sugestões com vínculo em lote), aditivos e empenhos.
- **APIs** `/api/erp/contratos` (GET/POST), `/[id]` (GET/PUT), `/[id]/aditivos` (POST), `/[id]/empenhos` (POST), `/[id]/itens/[itemId]?tipo=` (DELETE), `/[id]/notas` (POST vincular/desvincular). Catálogo MCP regenerado.
- **Teste**: `npm run test:contratos` (cálculo sem banco; com banco: cadastro, sugestão/vínculo, aditivo, empenho, faturado/recebido, isolamento entre empresas).
- **Pendente/ideias**: aviso de vencimento no WhatsApp/sino; escolher o contrato já na emissão da nota; anexar PDF do contrato.

## Atualizacao operacional - 2026-10-14 - Manifestacao do destinatario (entrada de NF-e)

- **Sintoma (Sucatao Vereda)**: NF-e de entrada da CIA INDUSTRIAL H. CARLOS SCHNEIDER (chave 4226 0984 7099 5500 1265 5500 1002 3150 2214 0873 9695) nao podia ser importada - "Ciencia enviada a SEFAZ... tente importar novamente em instantes" para sempre.
- **Causa**: a **Ciencia da Operacao (210210) vale 10 dias** contados da autorizacao da NF-e. A nota e de setembro/2026 e a empresa ficou sem certificado A1 valido nesse intervalo (renovado em 05/10/2026), entao a SEFAZ respondeu **596 - Evento apresentado apos o prazo permitido**. Sem manifestacao aceita o Ambiente Nacional **nunca libera o XML completo (procNFe)**, e a entrada fica impossivel.
- **Agravante**: o cron gravava so `manifestacaoStatus` e **descartava cStat/xMotivo**; a tela mostrava "Ciencia enviada" mesmo em rejeicao, e `importDistributedNfeSefaz` pulava a manifestacao sempre que `manifestacaoEvento` estava preenchido - a nota ficava presa sem ninguem saber o motivo.
- **Correcao**: `DistribuicaoNfeDocumento.manifestacaoMotivo` (migration aditiva `20261014090000_distribuicao_manifestacao_motivo`); motivo gravado no cron e na importacao; reenvio permitido quando a manifestacao nao foi aceita (573 = duplicidade conta como aceita e nunca e reenviada); **escalonamento para Confirmacao da Operacao (210200)** quando a ciencia e recusada por prazo (180 dias, tambem libera o procNFe); rotulo "Ciencia rejeitada pela SEFAZ" + linha "SEFAZ: <motivo>" na tela; botao vira "Confirmar operacao e importar XML" nessas notas.
- **Limite do automatico**: o cron retenta apenas rejeicoes **sem motivo gravado** (uma tentativa, para descobrir o cStat). Conhecido o motivo, o reenvio e so por acao do usuario - reenviar de hora em hora daria consumo indevido (656) na SEFAZ.
- **Pendente**: as rejeicoes antigas (1078 na Porto Brasil, 17 na Vereda, 356 na Valleteclab) estao sem motivo; o cron vai preenchendo ~25 por empresa por ciclo. Revisar depois quantas sao 596 (prazo) e quantas 573 (duplicidade).

## Atualizacao operacional - 2026-10-26 - CST do IBS/CBS derivado do cClassTrib (E0959)

- **Sintoma**: NFS-e 99 e 100 da Valleteclab (4a medicao de contrato de obra, item LC 116 07.02.02) rejeitadas com **"E0959 cClassTrib nao pertence ao grupo CST indicado"**.
- **Causa**: na tabela oficial de Classificacao Tributaria do IBS/CBS cada `cClassTrib` (6 digitos) pertence a UM CST, e o CST sao os **3 primeiros digitos** do codigo (000001 -> CST 000, 200046 -> CST 200, 400001 -> CST 400). O DPS mandava `CST` fixo em **000** (`CST_IBSCBS_PADRAO`), enquanto a correlacao do Anexo VIII sugere **200046** ("Operacoes com bens imoveis") para os itens 07.xx. So a tributacao integral casava com o default; qualquer servico de classificacao diferente era rejeitado.
- **Correcao**: `cstDoClassTrib` / `cstIbsCbsCoerente` em `src/domains/fiscal/nbs.ts` - o cClassTrib define o CST, um CST informado em desacordo e corrigido e so vale quando nao existe cClassTrib. Aplicado no DPS da NFS-e (`grupoIbsCbsDps`) e no grupo IBSCBS da NF-e 55 (`ibsCbsItemXml`), que tinha o mesmo default.
- **Teste**: `npx tsx scripts/test-dps-ibscbs.ts` cobre o caso real (07.02 -> CST 200 + cClassTrib 200046 + cIndOp 020201) e mantem a tributacao integral em CST 000/000001. XSD aceita qualquer CST de 3 digitos (`TSRTCCodSitTrib`).

## Atualizacao operacional - 2026-10-28 - Fechamento, outras receitas e export da apuracao

- **Fechamento com trava** (`ApuracaoFiscalFechada`, migration `20261028190000_apuracao_fechamento_outras_receitas`): fechar guarda o SNAPSHOT da apuracao e o total recolhido. Se a base mudar depois (nota lancada com atraso, recebimento conciliado fora de ordem), a tela mostra a DIVERGENCIA entre o fechado e o recalculado em vez de reescrever o numero que gerou o DARF. Reabrir exige confirmacao e registra o snapshot na auditoria. O snapshot e recalculado no SERVIDOR - nunca vem do cliente.
- **Outras receitas** (`OutraReceita`): rendimento financeiro, aluguel, ganho de capital e outras. No IRPJ/CSLL entram INTEGRALMENTE na base, sem presuncao (Lei 9.430/96, art. 25 II e art. 29 II). No PIS/COFINS cumulativo a receita financeira NAO entra (Lei 9.718/98 art. 3º; STF, RE 585.235) e o sistema avisa; no nao cumulativo ela e tributada a parte, a 0,65% e 4% (Decreto 8.426/2015).
- **ICMS fora da base do PIS/COFINS** (`ConfiguracaoFiscal.excluirIcmsBasePisCofins`): opcao por empresa, NASCE DESLIGADA - a adesao a tese do RE 574.706 (Tema 69) e decisao da contabilidade. Ligada, subtrai o ICMS destacado (proporcional no regime de caixa) e registra o valor excluido na memoria de calculo.
- **Export para o contador**: `/api/erp/fiscal/presumido/exportar?tipo=IRPJ_CSLL|PIS_COFINS&ano=&periodo=` em CSV para Excel pt-BR (UTF-8 com BOM, separador ;, mesma convencao dos outros exports - nenhuma dependencia nova). Traz memoria de calculo, notas com classificacao/motivo/avisos, outras receitas e os avisos do periodo.
- **APIs**: `/api/erp/fiscal/presumido/{fechamento,outras-receitas,exportar}`. Tela com botoes de fechar/reabrir, exportar e o painel de outras receitas nas duas abas.

## Atualizacao operacional - 2026-10-28 - PIS/COFINS mensal

- **Regimes**: CUMULATIVO para o lucro presumido (PIS 0,65% e COFINS 3%, sem credito - Lei 9.718/98 arts. 2º e 8º) e NAO CUMULATIVO para o lucro real (1,65% e 7,6% - Leis 10.637/02 e 10.833/03), escolhido pelo `regimeTributario` da empresa.
- **Exclusoes da base** (o mesmo "plus" da segregacao do Simples): revenda de produto MONOFASICO (flag do cadastro fiscal ou NCM na tabela das Leis 10.147/00 e 10.485/02) e itens com CST de saida 04/05/06/07/08/09 (aliquota zero, ST, isencao, sem incidencia, suspensao). Cada nota mostra quanto saiu da base e por que.
- **Creditos** (so no nao cumulativo): somados dos impostos marcados como RECUPERAVEIS nas entradas fiscais do mes (`EntradaFiscalItemImposto.recuperavel`), com aviso de que energia, alugueis, fretes e depreciacao ficam por conta da contabilidade.
- **Retencoes** `valorPisRetido`/`valorCofinsRetido` deduzem o devido; saldo negativo e tratado como credito do mes seguinte, nao como valor a pagar.
- **Regime de caixa** tambem no PIS/COFINS (MP 2.158-35/2001, art. 20), proporcional ao recebido, reaproveitando o vinculo titulo-nota.
- **Vencimento**: dia 25 do mes seguinte, antecipando para o dia util anterior (Lei 11.933/2009). DARFs 8109/2172 (cumulativo) e 6912/5856 (nao cumulativo).
- **Tela**: `/erp/fiscal/presumido` ganhou abas - "IRPJ/CSLL - trimestral" e "PIS/COFINS - mensal", cada uma com seu seletor de periodo e memoria de calculo. API: `/api/erp/fiscal/presumido/pis-cofins`.
- **Teste**: `npx tsx scripts/test-pis-cofins.ts` - aliquotas, DARFs, vencimento antecipado (25/10/2026 cai no domingo -> 23/10) e exclusoes da base, mais o mes de setembro/2026 real da VALLETECLAB (base R$ 308.160,28, PIS R$ 2.003,04, COFINS R$ 9.244,81).
- **Pendente**: exclusao do ICMS da base (tese do STF ja pacificada) ainda nao automatizada; receitas financeiras do nao cumulativo (0,65%/4%) e fechamento mensal com trava.

## Atualizacao operacional - 2026-10-28 - Apuracao do Lucro Presumido/Real

- **Origem**: revisao da apuracao real do 3o trimestre/2026 da VALLETECLAB, em que a obra do contrato 006/2026 (empreitada total) fora apurada com material a 8% e servico a 32%, gerando **R$ 25.148,68 de IRPJ+CSLL a maior**. O sistema nao tinha apuracao de Lucro Presumido - a conta era feita fora.
- **Regra central**: na empreitada TOTAL o percentual e unico e incide sobre a receita bruta da obra (IRPJ 8% / CSLL 12%) - nao se fraciona a nota entre material e mao de obra. Base: Lei 9.249/95 arts. 15 e 20; IN RFB 1.700/17 art. 33 § 1º II e IV "d"; ADN Cosit 6/97; SC Cosit 65/2022 e 138/2023; CARF, Acordao 9101-002.542 (CSRF 1a Turma, 07/02/2017). A separacao de material existe para o ISS (LC 116/03 art. 7º § 2º I) e para a aliquota do IRRF (IN RFB 1.234/12), nao para a presuncao.
- **Modelo de dados** (migration aditiva `20261028120000_lucro_presumido_obras`): `ObraContrato` (numero, contratante, `ModalidadeEmpreitada` TOTAL/PARCIAL/ADMINISTRACAO, observacoes), `NotaFiscal.obraContratoId` e `ConfiguracaoFiscal.regimeReceitaCaixa`.
- **Dominio** `src/domains/fiscal/presumido/`: `tabelas-presuncao.ts` (percentuais de lei, aliquotas, adicional de 10% por mes do periodo, vencimento no ultimo dia util), `classificacao-receita.ts` (LC 116 + modalidade do contrato; obra sem contrato NAO vira 8% - classifica como servico e avisa) e `apuracao-presumido-use-cases.ts`.
- **Regime de caixa**: receita vem do `ContaReceber` baixado no trimestre e ligado a nota (IN RFB 1.700/17 art. 223), com retencao proporcional no recebimento parcial; recebimento sem nota vinculada fica de fora e gera aviso.
- **Conferencia automatica**: cruza a aliquota efetiva de IRRF da nota com a esperada pela IN RFB 1.234/12 (1,2% obra/material x 4,8% servico em geral) e avisa quando divergem - foi esse sinal que revelou o erro real.
- **Telas/APIs**: `/erp/fiscal/presumido` (+ item no menu Financeiro & Fiscal) e `/api/erp/fiscal/presumido/{apuracao,obras,vinculo,config}`. A tela permite vincular a nota ao contrato na propria linha e trocar competencia/caixa.
- **Lucro Real**: os mesmos percentuais servem a estimativa mensal por receita bruta (Lei 9.430/96 art. 2º); a tela avisa que o ajuste anual depende do resultado contabil/LALUR - fora do escopo.
- **Limites declarados na tela**: estimativa gerencial (o oficial e a ECF/DCTF) e receitas fora de nota (financeiras, aluguel, ganho de capital) nao entram.
- **Teste**: `npx tsx scripts/test-apuracao-presumido.ts` - sem rede/banco, reproduz o 3T2026 real (receita R$ 827.850,39, base IRPJ R$ 109.225,28, IRPJ R$ 4.939,78, CSLL R$ 12.165,58) e cobre obra sem contrato, empreitada parcial e divergencia de retencao.
- **Pendente**: PIS/COFINS cumulativo mensal, fechamento do trimestre com trava, export XLSX da apuracao e lancamento de "outras receitas".

## Atualizacao operacional - 2026-10-29 - Correcao e baixa em lote de contas a pagar

- **Problema real (VALLETECLAB)**: 85 entradas processadas geraram 86 contas a pagar (R$ 46.011,32), todas em ABERTO com forma "Informar" e vencimento na data do lancamento - o XML nao traz duplicata e as parcelas nao foram informadas no wizard. Com fechamento mensal, havia nota de junho ainda em aberto. O sistema so permitia EXCLUIR a conta (o que apaga o vinculo com a entrada fiscal) e baixar uma a uma.
- **Editar** (`PATCH /api/erp/financeiro/contas-pagar/[id]`): vencimento, valor, forma, conta financeira, documento, fornecedor, classificacao e observacoes. So em conta ABERTA e sem baixa parcial; tudo auditado (`CONTA_PAGAR_EDITADA`, com antes/depois).
- **Parcelar** (`POST .../[id]/parcelar`): quebra em 2 a 60 parcelas; a conta original vira a 1a (preserva vinculo com a entrada fiscal e classificacao) e as demais nascem com a mesma origem/documento. Divisao igual com o resto em centavos na 1a parcela; aceita valores manuais desde que fechem com o total.
- **Baixa em lote** (`POST .../baixar-lote`): fecha o mes inteiro numa operacao, com conta financeira e data unicas. Cada conta passa pelo `settlePayable` normal - saldo, movimento financeiro e auditoria identicos a baixa manual. Falha em uma nao derruba as outras: volta na lista de falhas com o motivo. Limite de 300 por chamada.
- **Tela**: selecao por linha (so contas em aberto) + "selecionar todas da pagina", barra com total selecionado, drawer de baixa em lote com resultado detalhado e drawer de editar/parcelar.
- **Saldo inicial em moeda**: cadastro de conta financeira passou a usar o `MoneyInput` do design system (digitacao estilo banco, centavos da direita para a esquerda, prefixo R$), com parser pt-BR no envio.

## Atualizacao operacional - 2026-10-29 - OFX: desfazer de verdade e criar lancamento pela linha

- **Desfazer**: `reabrirLinha` agora ESTORNA a baixa criada pela conciliacao antes de devolver a linha para PENDENTE. Antes so limpava o vinculo e deixava o titulo quitado - o usuario "desfazia" e o dinheiro continuava baixado, sem caminho de volta na tela.
- **A linha resolvida nao some mais**: a lista passou a mostrar tambem as conciliadas/ignoradas por padrao, com o botao "↩ Desfazer" na propria linha (com confirmacao explicando que a baixa sera estornada).
- **Criar lancamento pela linha** (`criarLancamentoDaLinha` + `/api/erp/financeiro/ofx/criar`): para o que o banco mostra e o sistema nao tem (tarifa, pagamento avulso, recebimento sem titulo). Cria a conta a pagar/receber com a DATA e o VALOR do banco, ja quitada na conta da importacao e vinculada a linha; o tipo vem do sinal do valor. Debito aceita fornecedor opcional; credito exige cliente. Classificacao financeira opcional, filtrada por DESPESA/RECEITA.
- **Excluir importacao** (caso real: extrato do Itau importado no cartao Nubank, 76 linhas): remove o arquivo e suas linhas enquanto nenhuma virou baixa; com linha conciliada, recusa e diz quantas reabrir. Lista "Arquivos importados" na tela com periodo, quantidade e situacao.
- **Aviso de conta trocada nos dois sentidos**, citando banco e conta que vieram no arquivo e apontando o caminho ("use Excluir importacao e importe na conta certa").

## Atualizacao operacional - 2026-10-29 - Extrato por arquivo OFX

- **Por que**: a conciliacao bancaria existente so funciona com a API do Sicoob. Itau, Caixa e cartao de credito ficavam sem extrato - e e onde a VALLETECLAB esta.
- **Leitor** `src/lib/ofx/parse-ofx.ts`: OFX **1.x (SGML, tags sem fechamento)** e **2.x (XML)**, extrato bancario e **fatura de cartao** (CCSTMTRS). Decodifica Windows-1252/ISO-8859-1 quando o cabecalho declara (senao os acentos quebram), le DTPOSTED/TRNAMT/FITID/NAME/MEMO/CHECKNUM, periodo (DTSTART/DTEND) e saldo declarado (LEDGERBAL).
- **Dedupe por FITID**: `@@unique([tenantId, empresaId, contaBancariaId, fitid])`. Reimportar o mesmo arquivo ou periodos sobrepostos nao duplica - o resumo diz quantas ja existiam. Sem FITID, a chave e derivada de data+valor+descricao (estavel entre leituras).
- **Conciliacao MANUAL por decisao de produto**: linha que nao casa fica PENDENTE. O sistema sugere titulos (valor exato, vencimento a +/- 5 dias, titulo em aberto; debito -> conta a pagar, credito -> conta a receber) e quem confirma e a pessoa - lancar sozinho duplicaria despesa que ja entrou por entrada fiscal ou gasto por cupom.
- **Baixa com a data e o valor do BANCO**: conciliar chama o `settlePayable`/`settleReceivable` normal, entao saldo, movimento financeiro e auditoria saem iguais aos da baixa manual.
- **Ignorar** com motivo (transferencia propria, estorno, aplicacao) e **reabrir** (volta a PENDENTE; o estorno da baixa continua sendo feito no titulo, com trilha propria).
- **Modelos** (migration aditiva `20261029180000_extrato_ofx`): `ExtratoOfxImportacao` (arquivo, periodo, saldo do banco, novas/duplicadas) e `ExtratoOfxLinha` (status PENDENTE/CONCILIADA/IGNORADA + vinculo com o titulo).
- **Telas/APIs**: `/erp/financeiro/ofx` (item "Importar extrato (OFX)" no menu) e `/api/erp/financeiro/ofx/{importar,linhas,conciliar,ignorar}`.
- **Teste**: `npx tsx scripts/test-ofx.ts` - OFX 1.x com 3 lancamentos, 2.x de cartao com entidade HTML, acentuacao 1252, arquivo invalido/sem movimento e estabilidade da chave sem FITID.
- **Pendente**: casar pelo numero do documento alem do valor, transferencia entre contas proprias (hoje vira "ignorar") e fatura de cartao como conta a pagar no vencimento.

## Atualizacao operacional - 2026-10-30 - Recibo de pagamento e cadastro no lancamento

- **Recibo de pagamento** (`ReciboPagamento`, migration `20261030090000_recibo_pagamento`): comprovante da despesa SEM nota fiscal (autonomo, aluguel, acordo). Numero **sequencial por empresa**, dados do favorecido **congelados na emissao** (mudar o cadastro depois nao pode reescrever comprovante entregue) e reimpressao sempre identica - a mesma conta reabre o mesmo numero em vez de emitir outro.
- **PDF** (`src/lib/pdf/recibo-pdf.ts`, PDFKit): A4 com **duas vias na mesma folha** (1a de quem recebeu, 2a de quem pagou, com linha de corte), cabecalho com logo/CNPJ da empresa, valor em numero e **por extenso**, "referente a", forma de pagamento, local e data por extenso e linha de assinatura com nome/CPF.
- **Valor por extenso** (`src/lib/texto/valor-extenso.ts` + `scripts/test-valor-extenso.ts`, 21 casos): cobre "cem" x "cento e", "mil" sem "um", virgula x "e" entre grupos (1.015 = "mil e quinze"; 1.250 = "mil, duzentos e cinquenta"; 2.500.000 = "dois milhoes e quinhentos mil") e singular/plural de real/centavo.
- **Onde fica**: botao "Recibo" em cada conta a pagar (`/erp/financeiro`), com drawer para ajustar quem recebeu, CPF/CNPJ, "referente a", data, forma e observacao. APIs: `POST/GET /api/erp/financeiro/contas-pagar/[id]/recibo` e `GET /api/erp/financeiro/recibos/[id]/pdf`.
- **Lancamento pelo extrato (OFX)**: o formulario de "Criar lancamento" ganhou **cadastro na hora** - "+ cadastrar novo" cria o fornecedor/cliente (nome + CPF/CNPJ, validado pelo cadastro existente) e "+ nova classificacao" cria a classificacao financeira (nome + grupo, tipo pelo sinal do valor). Os cadastros sao criados ANTES e o lancamento ja nasce vinculado a eles.

## Atualizacao operacional - 2026-11-02 - NFS-e E0166 (regime de apuracao do Simples) e erro do fallback

- **E0166** "e obrigatorio o preenchimento do campo de regime de apuracao dos tributos do SN para o optante do Simples Nacional": o DPS mandava `regTrib` so com `opSimpNac` e `regEspTrib`. O XSD (TCRegTrib) tem **`regApTribSN`**, exigido de quem e optante ME/EPP (`opSimpNac = 3`). Agora o campo e montado: **1** (federais e municipal pelo SN) no Simples normal e **2** (ISSQN por fora) quando a empresa esta como SIMPLES_EXCESSO_SUBLIMITE. MEI (opSimpNac 2) e nao optante (1) seguem sem o campo.
- **O fallback escondia o erro seguinte**: quando a reemissao (sem IM, ou sem o grupo IBS/CBS) falhava por OUTRO motivo, devolviamos o motivo da PRIMEIRA tentativa - o usuario via E0120 enquanto o problema real ja era o E0166. Agora o motivo devolvido e o da segunda tentativa, dizendo o que foi reenviado.
- **Teste**: `npx tsx scripts/test-dps-ibscbs.ts` cobre os quatro regimes no `regTrib`, e o DPS do Simples foi validado contra o `DPS_v1.01.xsd` oficial.

## Atualizacao operacional - 2026-11-02 - NFS-e E0120 (IM do prestador)

- **Sintoma**: ESTAINE EMPREENDIMENTOS (Barreiras/BA, IM 21708) rejeitada com **"E0120 IM do prestador nao deve ser informado, pois nao existem informacoes complementares registradas no CNC NFS-e do municipio emissor informado na DPS"**.
- **Causa**: o DPS levava `<IM>` sempre que a empresa tinha inscricao municipal cadastrada. Municipio que nao mantem informacoes complementares no CNC da NFS-e nacional rejeita a nota com a IM presente - e isso varia por municipio, nao por empresa.
- **Correcao**: `ProviderContext.nfseOmitirIm` controla o envio da IM no `buildDpsXml`; na rejeicao E0120 a nota e **reemitida UMA vez sem a IM** (mesma rede de protecao usada no grupo IBS/CBS) e o resultado volta com `ajusteConfiguracao.nfseOmitirIm`, que o caso de uso **persiste em `ConfiguracaoFiscal.nfseOmitirImPrestador`** (migration aditiva `20261102100000_nfse_omitir_im`). As proximas notas da empresa ja saem sem a IM, sem repetir a rejeicao.
- **Transparencia**: a nota autorizada guarda o motivo explicando que saiu sem a inscricao municipal e por que.

## Atualizacao operacional - 2026-11-02 - WhatsApp Cloud API (canal oficial do comercial)

- **Por que**: a Evolution (WhatsApp Web/Baileys) serve ao uso operacional dos clientes, mas nao aguenta divulgacao nacional - centenas de conversas iniciadas por desconhecidos em chip nao aquecido e o padrao que a Meta bane. E so o canal OFICIAL entrega a atribuicao do anuncio Click-to-WhatsApp.
- **`src/lib/whatsapp/cloud-api-client.ts`**: envio de texto (janela de 24h) e de TEMPLATE aprovado (fora da janela), marcar como lida, download de midia pela Graph (o audio do lead exige o mesmo token), validacao da assinatura `X-Hub-Signature-256` em tempo constante e parser do webhook.
- **Atribuicao real**: o bloco `referral` da primeira mensagem (ctwa_clid, source_id, source_type, headline) vira origem e UTMs do lead - `utmSource=meta`, `utmCampaign=<id do anuncio>`, `utmContent=<ctwa_clid>`. Sem isso, campanha paga vira caixa-preta.
- **Webhook** `/api/webhooks/comercial/cloud`: GET faz o handshake `hub.challenge`; POST confere a assinatura ANTES de processar, transcreve audio no Whisper e cai no mesmo `processCommercialWhatsappMessage` dos outros canais.
- **Transporte**: ordem Cloud API -> Evolution -> Z-API. Na Cloud API as credenciais vem do ambiente (`COMMERCIAL_WHATSAPP_PROVIDER=CLOUD`, `COMMERCIAL_CLOUD_PHONE_ID`, `COMMERCIAL_CLOUD_TOKEN`, `COMMERCIAL_CLOUD_VERIFY_TOKEN`, `COMMERCIAL_CLOUD_APP_SECRET`), nao do cadastro do agente.
- **Pendente (depende de decisao/credencial)**: escolher o numero (o 77 3628-0458 esta no Chatwoot), criar os templates de primeiro contato e follow-up, e ligar o agente comercial (`ativo`).

## Atualizacao operacional - 2026-11-03 - Agente comercial dentro do Chatwoot

- **Decisao**: o numero oficial (Cloud API) e do projeto SISGOV e ja vive no Chatwoot. Em vez de disputar o webhook do WhatsApp — que e UNICO por conta — o ERP entra como **agent bot** do Chatwoot. Historico num lugar so, atendente assume sem fricção e nao ha risco de bot e humano responderem por canais diferentes.
- **`src/lib/chatwoot/chatwoot-client.ts`**: envio de mensagem publica, **nota interna**, `toggle_status` para devolver a conversa ao time, parser do evento `message_created` (so `incoming` — mensagem de saida e a nossa, reprocessar criaria eco) e filtro por inbox (`CHATWOOT_INBOX_IDS`).
- **Webhook** `/api/webhooks/comercial/chatwoot/[secret]`: o Chatwoot nao assina o payload, entao o segredo vai no caminho da URL e e conferido em tempo constante (mesma solucao do webhook da Z-API).
- **Costura**: `processCommercialWhatsappMessage` passou a aceitar um `responder` injetado — com ele a resposta volta DENTRO da conversa do Chatwoot; sem ele, segue pelo transporte padrao (Cloud API -> Evolution -> Z-API). Com canal injetado nao sao exigidas credenciais de WhatsApp no cadastro do agente.
- **Handoff**: quando o agente nao assume (desligado, fora de escopo, guardrail), a conversa volta para `open` com uma nota interna dizendo o motivo.
- **Audio**: por enquanto o agente pede o texto — a midia do Chatwoot exige sessao propria para baixar; o atendente continua ouvindo o audio no inbox.
- **Config por ambiente**: `CHATWOOT_URL`, `CHATWOOT_ACCOUNT_ID`, `CHATWOOT_BOT_TOKEN`, `CHATWOOT_WEBHOOK_SECRET`, `CHATWOOT_INBOX_IDS` (opcional).

## Atualizacao operacional - 2026-11-03 - Promocao do plano, certificado e fila de leads manual

- **Preco promocional** (`PlataformaPlano.precoPromocional/promocaoRotulo/promocaoAte`, migration `20261103100000_plano_preco_promocional`): quando vigente, e o valor COBRADO; o `precoMensal` vira o "de" riscado. Um helper unico (`src/lib/services/plano-preco.ts`) decide o preco para a landing, o cadastro e a **assinatura do Asaas** - preco divergente entre a pagina e a cobranca e quebra de confianca. Promocao com prazo vencido volta sozinha ao preco cheio. Editavel em /admin/planos (valor, rotulo e data).
- **Certificado digital**: o A1 e pre-requisito da emissao e boa parte de quem chega pela campanha nao tem. Link do parceiro (`src/lib/parceiros.ts`) na landing /brasil (FAQ e bloco proprio) e no /cadastro, junto do aviso de requisito. Os parametros de clique do anuncio original (gclid/gbraid) foram removidos do link: pertencem a outro clique e sujariam a atribuicao do parceiro.
- **Fila de leads para atendimento MANUAL** (o agente segue desligado por decisao): botao **Falar no WhatsApp** na lista e no detalhe (abre wa.me com saudacao pronta) e **Registrar contato**, que grava na linha do tempo, move para EM_CONVERSA e conta o toque - sem isso ninguem sabe quem ja foi abordado.

## Histórico de commits/pushes

| Data | Commit | Status | Resumo |
| --- | --- | --- | --- |
| 2026-12-17 | A gerar | Concluido | NFS-e 88 Valleteclab -> Camara de LEM (manutencao da torre, Contrato 030/2025, OS-0296/2026): R$ 8.900,00, cod. 07.05.01 + obra (sede da Camara), ISS 5% retido, IRRF 1,2%, INSS 11%, liquido R$ 7.369,20 (conferido no XML da SEFIN). Correcao: valorLiquido/valorRetidoTotal da nota nao descontavam o ISS retido (computeRetencoes so soma federais); agora batem com vLiq/vTotalRet. 21 NFS-e autorizadas antigas da Valleteclab seguem com o liquido antigo (sem conta a receber ligada) — correcao de dados aguarda autorizacao. |
| 2026-12-17 | A gerar | Concluido | Emissao NF-e/NFS-e: com o modulo Contratos ligado e nenhum contrato ativo, o campo Contrato sumia (parecia que nao existia). Agora aparece desabilitado com o aviso e o link para cadastrar em Contratos / licitacoes; com o modulo desligado continua oculto. |
| 2026-12-17 | A gerar | Concluido | DANFSe de NFS-e CANCELADA/SUBSTITUIDA: o PDF baixado depois do cancelamento saia igual ao da nota valida (o cancelamento e evento a parte; XML e PDF do ADN nao mudam). Agora o download dessas notas gera o nosso DANFSe com faixa "NFS-e CANCELADA/SUBSTITUIDA - SEM VALOR FISCAL", situacao e marca d agua; nota substituida tambem pode ser baixada. NFS-e 566 da Favorin cancelada pelo usuario (Camara exige ISS retido). |
| 2026-12-17 | A gerar | Em andamento | NFS-e nacional: optante ME/EPP com ISS RETIDO agora envia a aliquota da faixa do Simples (pAliq, LC 123 art. 21 par. 4) e a emissao e barrada sem ela (antes a nota saia sem aliquota e o tomador retinha 5%). Caso: Camara de LEM recusou a NFS-e 566 da Favorin por falta de retencao. Teste scripts/test-dps-iss-retido-simples.ts; DPS validado no XSD (copia sem ^/$ nos patterns). Pendente: substituir a 566 com ISS retido (aguarda aliquota do Simples da Favorin). |
| 2026-12-16 | A gerar | Concluido | DANFSe: o cStat 101 (NFS-e de substituicao gerada) saia impresso como "NFS-e Cancelada" — a NFS-e 566 da Favorin (substituta da 565) parecia cancelada sem estar. Rotulos corrigidos pelo leiaute nacional (100 gerada, 101 substituicao, 102 decisao judicial, 103 avulsa). |
| 2026-12-16 | A gerar | Concluido | Dados (producao): NFS-e 565 da FAVORIN substituida pela NFS-e 566 (motivo 99) para vincular a fusao de fibra a OS-0438/2026 da Camara de LEM; mesmo valor (R$ 6.147,60), cod. 01.07.01 mantido (imutavel na substituicao; e o que os CNAEs da Favorin cobrem), NBS corrigido para 115013000. ISS no DAS, nao retido; sem IBS/CBS (Simples dispensado em 2026). |
| 2026-12-16 | 9db0dbd | Concluido | PR #40 (Contratos e licitacoes) revisado, mergeado e em producao; migrations 20261210140000 e 20261215120000 aplicadas. Modulo ligado (Tenant.contratosHabilitado) para VALLETECLAB e FAVORIN, com auditoria. |
| 2026-12-16 | A gerar | Concluido | Dados (producao): OF-0078/2026 da FAVORIN faturada — NF-e 5919 (permanentes, emitida pelo usuario), NF-e 5920 (materiais, R$ 20.074,09) e NFS-e 565 (fusao de fibra, R$ 6.147,60, cod. 01.07.01/NBS 120012000, ISS nao retido). NFS-e da Favorin ligada na serie 900 (a 70000 e do Emissor Web nacional; via API da rejeicao E0010). NF-e 5917/5918 usadas no sistema antigo (5918 voltou 539 e o ERP pulou sozinho); proxima NF-e 5921. CEP da Camara corrigido para 47864090 (E0240). Atencao: se o sistema antigo continuar emitindo na serie 1, a numeracao cruza com o ERP. |
| 2026-12-16 | A gerar | Concluido | Dados (producao, sem codigo): FAVORIN INFORMATICA (07391729000185) preparada para a NF-e da OF-0078/2026 da Camara de LEM — 23 produtos com NCM validado na tabela oficial (PRD-000001..023, CFOP 5102, origem 2 nos importados MikroTik/Ubiquiti/HD) + servico de fusao (PRD-000024, SERVICO, vai em NFS-e, fora da NF-e), cliente Camara Municipal de LEM (04214440000100, nao contribuinte) e endereco/IBGE do emitente pela Receita (com auditoria). PENDENTE: inscricao estadual da Favorin (sem ela a NF-e sai com IE ISENTO e a SEFAZ rejeita). |
| 2026-12-14 | A gerar | Em andamento | Contingencia SVC-RS da NF-e 55 (provedor SEFAZ direto): quando a autorizadora da UF recusa a conexao (SEFAZ-BA fora do ar desde 12/12/2026, "connect ECONNREFUSED 200.187.29.23:443"), a NF-e e remontada com tpEmis=7 + dhCont/xJust e enviada a SVC-RS (UFs AM, BA, GO, MA, MS, MT, PE, PR). So entra em contingencia quando a nota nao saiu (ECONNREFUSED/ENOTFOUND/EHOSTUNREACH/ENETUNREACH/EAI_AGAIN ou ETIMEDOUT no connect); timeout de leitura nao vai (risco de duplicidade). Consulta/cancelamento/CC-e de chave tpEmis 6/7 vao para a SVC. Limites: SVC-AN nao implementada; NFC-e fora; inutilizacao continua na UF; cStat 114 = SVC nao ativada pela UF. XML validado no XSD; teste scripts/test-contingencia-svc.ts (19 casos). |
| 2026-12-11 | A gerar | Em andamento | Relatorio 'Fechamento para a contabilidade' (/erp/relatorios/fechamento-contabil): notas emitidas, notas pagas (recebimentos) e despesas por conta/cartao do mes, pela data de pagamento, com Excel (CSV) e imprimir/PDF. Substitui as planilhas manuais da Valleteclab; conferido contra nov/2026 (cartao Caixa fecha centavo a centavo com a planilha). Datas puras (pagoEm) tratadas sem conversao de fuso. |
| 2026-12-11 | (dados) | Concluido | Valleteclab: modulo Agente operador liberado (Tenant.agenteOperadorHabilitado, com auditoria) - o agente so roda depois de ativado em /erp/agente-operador. As 17 NF-e lancadas em 11/12 (16 Mega Byte + Gecar 213) tiveram a data de entrada ajustada para a emissao (mesma regra do agente) para entrar no SPED de nov/2026. SPED nov regerado: 49 C100, 287 linhas, sem avisos; ICMS proprio sem saldo a pagar (credor 10.196,41 a transportar); guia de antecipacao parcial R$ 4.066,83 (E116 cod. 2175, venc. 25/12). |
| 2026-12-11 | (dados) | Concluido | Valleteclab: lancadas as NF-e 248340 (Mega Byte, monitor, pago no Nubank) e 213 (Gecar, uso e consumo). A despesa manual Gecar de R$ 949 (paga no Nubank em 06/11) foi dividida: R$ 729 para a NF-e 213 e R$ 220 ligada a NFS-e 60 (mao de obra) - saldo do cartao e fatura de nov inalterados em R$ 949. Incluidas nas faturas 41 compras pagas no cartao que tinham ficado fora (R$ 21.271,38, out-nov), efeito do defeito corrigido em 5a6ed4a. Unica empresa afetada. |
| 2026-12-09 | 0b8c5d2 | Concluído | Agente operador: pendências destravadas pelo que o sistema aprendeu são lançadas sozinhas. Ao "Confirmar e lançar" uma nota, as outras pendências do mesmo fornecedor ganham o vínculo da memória fornecedor+código e a finalidade do cadastro; se passarem nas regras (teto incluído), o agente lança (resposta `outrasLancadas`). O ciclo faz o mesmo com todas as pendências abertas (ex.: depois de alguém lançar uma nota pela tela). Caso real: 16 NF-e de monitores da Mega Byte (Valleteclab, nov/2026) viram 16 pendências; com isso basta confirmar uma. |
| 2026-12-09 | ef81f74 | Concluído | Agente operador: data de entrada (competência no SPED) das notas que ele importa. Nova opção `AgenteOperadorConfig.dataEntrada` (padrão `EMISSAO`): a entrada recebe `recebidaEm` = data de emissão da NF-e, então nota de novembro lançada em dezembro entra no SPED de novembro; `LANCAMENTO` mantém o dia da importação. Campo no painel e no PUT `/api/erp/agente-operador`. Migration pendente em produção: `20261210130000_agente_operador_data_entrada`. Teste cobre recebidaEm = emitidaEm. |
| 2026-12-09 | 76a0501 | Concluído | SPED: VL_OPR do C190 passa a somar frete/seguro/outras despesas (rateados pelos itens), ICMS-ST/FCP-ST retidos na entrada e IPI destacado sem crédito — antes a soma dos C190 não fechava com o VL_DOC do C100 (ex.: NF-e 2618870 da Valleteclab, IPI R$ 38,76, citada no relatório da contadora de nov/2026). `scripts/sped-validar.ts` confere VL_DOC = soma dos C190 por documento; teste `scripts/test-sped-valor-operacao.ts`. |
| 2026-12-09 | fd69fa8 | Concluído | Agente operador: "Confirmar e lançar". Nota com confiança total continua sendo lançada sozinha; as pendências passam a mostrar, item a item, o que será lançado (produto, finalidade, CFOP) e a pessoa confirma com um clique (`POST /api/erp/agente-operador/atividades/[id]` com `acao: "confirmar"` e `precos`). Itens novos viram produto com o preço informado ou o da margem padrão da empresa; a finalidade sugerida passa a MANUAL; a atividade vira EXECUTADO (pode ser desfeita). "Só observar" passa a ser opcional (default false; a migration `20261210120000` ainda não estava em produção). |
| 2026-12-09 | ca93d86 | Concluído | Agente operador: modo "só observar" (padrão ao ligar, inclusive em configurações existentes). Analisa cada NF-e recebida com a mesma importação do lançamento (`importNfeXmlTx`, extraída de `importNfeXml`) numa transação sempre desfeita e registra a atividade OBSERVADO com a decisão (lançaria / conferência / erro) e o retrato de cada item (vínculo, finalidade e origem, CFOP do fornecedor e de entrada). Nada é gravado (sem entrada, fornecedor, XML ou mudança no documento da distribuição). Ao desmarcar, as mesmas notas são lançadas de verdade. Painel com filtro "Observações". Migration aditiva `20261210120000_agente_operador_observar`. |
| 2026-12-08 | 426cee1 | Concluído | Simulação do agente operador (`npm run simular:agente-operador [-- --manter|--limpar]`): 2 dias de notas de fornecedores SIM na empresa do seed mostram vínculo por memória do fornecedor (98%), CFOP de entrada (2102 interestadual, 2403 com ST, 1556 uso e consumo interno), pendências (1ª nota de fornecedor, produto novo, acima do teto) e erro (outro destinatário). Pendência agora lista um motivo por item; painel do agente ocupa a largura toda. |
| 2026-12-08 | 184b878 | Concluído | Agente operador vira modulo liberado por cliente pelo dono do SaaS: flag `Tenant.agenteOperadorHabilitado` (opt-in, desligada por padrao; toggle em /admin -> cliente -> Financeiro & Fiscal). Sem a flag: menu some, pagina bloqueada, rotas 403, ciclo e cron nao rodam (leitura fail-closed). Migration aditiva `20261209130000_agente_operador_modulo`. |
| 2026-12-08 | 6e92c52 | Concluído | Agente operador (1a rotina: entrada de notas): importa sozinho as NF-e recebidas na distribuicao (XML completo ja salvo, so as destinadas a empresa) e lanca as de alta confianca (estoque + contas a pagar pelas duplicatas); o resto vira pendencia com o motivo. Painel em ERP -> Agente operador (ligar, teto por nota, data inicial, WhatsApp, rodar agora, desfazer = estorno), aviso no sino e resumo por WhatsApp. Cron `/api/cron/agente-operador` (CRON_SECRET). Migration aditiva `20261209120000_agente_operador`. Entrada fiscal (commit 9845f7b) usa o deposito padrao da empresa (antes fixo "Galpao LEM-1"/BA) e o estorno volta ao deposito em que lancou; perfil fiscal so aceita NCM da mesma posicao. |
| 2026-12-08 | 4e43a2c | Concluído | OAuth 2.1 no MCP (descoberta RFC 9728/8414, registro dinamico RFC 7591, PKCE S256, refresh rotativo, revogacao, consentimento sobre o login do ERP, desconectar em Configuracoes -> IA) para conectar claude.ai e ChatGPT sem chave. Migration aditiva `20261208120000_oauth_mcp`. Comentarios nos 155 handlers do ERP sem descricao (commit e24f9a4, so comentarios). |
| 2026-12-07 | 8c53bfb | Concluído | MCP opera o sistema inteiro: ferramentas erp_listar_operacoes/erp_consultar/erp_executar executam as proprias rotas /api/erp/** (249 rotas, ~310 operacoes: entradas, manifestacao, SPED, apuracoes, NF-e/NFC-e/NFS-e/MDF-e, financeiro, OFX, cadastros, configuracoes) com a sessao do usuario dono da chave. Migration aditiva `20261207120000_chave_api_agente_usuario`. Corrige o escopo MCP sem ambiente fiscal (empresa em producao via listas vazias). Guia: docs/MCP.md. |
| 2026-12-08 | (dados) | Concluido | Correcao de dados Valleteclab nov/2026 (relatorio da contadora de 07/12), com o codigo real e transferencia de estoque: 15 itens revinculados (mini PCs para PRD-000044; carregador, fonte 90W, ferrolho, pinus, caixa e ARLA com produto proprio; bracadeira/brocas de uso e consumo desvinculadas; NF 36676 CFOP 5102->1102; NF 4051430 diesel 1553->1653), 5 itens de material de servico 1126->1128, NCM reposto em 7 produtos contaminados. Backup: /root/backups/correcao-valleteclab-nov-2026-12-08/ na VPS. Pendente do usuario: lancar as 17 NF-e recebidas e regerar o SPED de novembro. |
| 2026-12-08 | A gerar | Em andamento | Revisao fiscal Valleteclab nov/2026: (1) SPED das entradas usa a origem da mercadoria do XML (antes sempre 0) e mantem CST 61 do combustivel monofasico (antes 90); (2) CFOP manual de entrada so aceita 1/2/3 (gravou-se 5102 numa entrada) e o gerador converte dado antigo com CFOP de saida, avisando; (3) o processamento nao sobrescreve mais o NCM do produto com NCM de outra posicao, e memoria fornecedor+codigo / SKU / sugestao de IA sao descartadas quando apontam para produto de outro tipo de mercadoria sem palavra em comum - quebra o ciclo que mandava tudo para CIMENTO/BRITA/AREIA. |
| 2026-12-07 | A gerar | Em andamento | NF-e: descricao do produto acima de 120 caracteres era rejeitada (cStat 215, xProd MaxLength) - caso real Valleteclab nota 387, descricao de edital com 165. Agora xProd e cortado em ate 120 sem partir palavra e o texto completo vai em infAdProd (ate 500, impresso no DANFE), nos provedores SEFAZ direto e ACBr. Validado contra o XSD oficial. |
| 2026-12-10 | 97492ae | Concluído | Contratos e licitações (`/erp/contratos`): cadastro de contratos com licitação, vigência, valor, aditivos, empenhos e notas vinculadas; saldo a faturar, saldo de empenho, recebido e alerta de vencimento. Migration `20261210140000_contratos_licitacao` pendente em produção. |
| 2026-12-15 | cee4c5b | Concluído | Contratos: módulo liberado por cliente (`contratosHabilitado`, opt-in no /admin), aviso de vencimento no sino/WhatsApp (marcos 60/30/15/7/0/vencido, sem repetir), escolha do contrato na emissão de NF-e/NFS-e avulsa e anexos (PDF) por contrato. Migration `20261215120000_contratos_modulo_anexos` pendente em produção. |
| 2026-11-27 | A gerar | Em andamento | NFS-e recebidas paradas desde 29/10 em TODAS as empresas: desde 03/11/2026 o ADN exige o parametro cnpjConsulta em GET /contribuintes/DFe/{nsu} (sem ele: HTTP 400 REJEICAO, TipoConsulta InscricaoCertificado, Erros vazio). Corrigido enviando o CNPJ da empresa; o erro agora sai com codigo HTTP e motivo no log do cron em vez de so 'ERRO'. |
| 2026-11-06 | (dados) | Concluido | Correcao FISCAL de dados em producao, Valleteclab out/2026, a pedido do usuario: 31 itens orfaos ganharam produto proprio (memoria fornecedor+codigo reapontada, 0 ainda no CIMENTO) e 35 itens passaram de MATERIAL_SERVICO_ICMS/1126 para MATERIAL_SERVICO_ISS/1128 (credito de ICMS do mes zerado). Rodado com o codigo real (updateFiscalEntryItemLinks com correcaoFiscal), nao SQL manual. Estoque nao alterado (acerto por inventario pendente). Backup antes: /root/backups/correcao-valleteclab-2026-11-06/ na VPS. Auditoria: acao CORRECAO_FISCAL_NOVO_PRODUTO. |
| 2026-11-06 | A gerar | Em andamento | Correcao FISCAL de entrada ja processada: libera trocar vinculo/finalidade depois do estoque lancado, sem mexer no saldo (o caminho oficial - estornar a entrada - cancelaria contas a pagar ja pagas e conciliadas). Repoe tambem o NCM do produto que foi sobrescrito por vinculo errado, pela classificacao mais frequente dos itens que sobraram. Saldo de estoque fica para acerto por inventario. |
| 2026-11-06 | A gerar | Em andamento | Tela de correcao em lote dos lancamentos de entrada (Entradas fiscais -> Corrigir lancamentos do mes): detecta item vinculado ao produto errado (NCM de outra posicao + mesmo produto com varias descricoes na mesma nota) e cria produto proprio a partir da nota; troca a finalidade de um mes inteiro (ex.: 1126 ICMS -> 1128 ISS). Reaproveita updateFiscalEntryItemLinks, que ja recalcula CFOP, estoque e credito. |
| 2026-11-06 | A gerar | Em andamento | Download em lote dos XMLs das notas de saida na tela de Documentos fiscais (seletor de mes/ano, padrao mes anterior). A rota /api/erp/fiscal/pacote-contador ja existia, mas so tinha botao na home do plano Emissor - quem usa o ERP completo baixava nota por nota. |
| 2026-11-06 | A gerar | Em andamento | SPED: credito presumido de ICMS por NCM na apuracao (E111 do credito + E111 do estorno + E115 declaratorio), com percentual, NCM, CFOP e codigos de ajuste no cadastro da empresa - nada de UF ou decreto fixado em codigo. Motivado pelo Decreto BA 23.481/2025 (informatica, 61,11% nas saidas internas). Corrigido tambem o E110: os ajustes do E111 iam no campo 07 (ajuste por documento) em vez do campo 08 (VL_TOT_AJ_CREDITOS). Migration pendente de aplicar: 20261106120000_credito_presumido_ncm. |
| 2026-11-06 | A gerar | Em andamento | SPED: o dia do vencimento do ICMS (E116) passa a aceitar 1 a 31 e desce para o ultimo dia do mes em vez de ser cortado em 28; aviso quando a data cai em fim de semana. Validacao do arquivo de outubro da Valleteclab: estrutura e somatorios conferem; vencimento estava no padrao 10 e na Bahia (conta corrente fiscal) o prazo e dia 9 - ajuste e no cadastro, em Configuracoes do SPED. |
| 2026-11-03 | A gerar | Em andamento | Preco promocional por plano (de/por, com rotulo e prazo) valendo na landing, no cadastro E na cobranca; link do certificado digital (parceiro) nas paginas publicas; registro de contato manual e botao de WhatsApp na fila de leads. |
| 2026-11-03 | A gerar | Em andamento | Agente comercial integrado ao Chatwoot como agent bot: recebe pelo webhook, responde dentro da conversa e devolve para o time quando sai do escopo. O numero oficial continua sendo do SISGOV no Chatwoot. |
| 2026-11-02 | A gerar | Em andamento | Canal oficial da Meta (WhatsApp Cloud API) no agente comercial: envio de texto/template, webhook com assinatura HMAC e captura do referral do Click-to-WhatsApp (ctwa_clid) gravado como origem/UTM do lead. |
| 2026-11-02 | A gerar | Em andamento | NFS-e E0120 (ESTAINE/Barreiras-BA): municipio sem informacoes complementares no CNC nao aceita a IM do prestador no DPS. A nota e reemitida sem a IM e a empresa passa a emitir assim nas proximas. |
| 2026-10-30 | A gerar | Em andamento | Recibo de pagamento em PDF (duas vias, valor por extenso, numerado por empresa) na conta a pagar; e no lancamento pelo extrato passa a dar para cadastrar o favorecido e criar classificacao na hora. |
| 2026-10-29 | A gerar | Em andamento | Importacao de extrato/fatura em OFX com conciliacao manual: leitor OFX 1.x (SGML) e 2.x (XML), dedupe por FITID, sugestao de titulo por valor e data, vinculo em lote e linha pendente quando nao casa (nada e lancado sozinho). |
| 2026-10-29 | A gerar | Em andamento | Financeiro: editar/parcelar conta a pagar em aberto (corrige a parcela unica que a entrada sem duplicata gera), baixa em LOTE para o fechamento mensal e saldo inicial da conta financeira com mascara de moeda. |
| 2026-10-28 | A gerar | Em andamento | Pendentes do modulo Lucro Presumido/Real: fechamento do periodo com snapshot e alerta de divergencia, lancamento de outras receitas (financeira/aluguel/ganho de capital) com tratamento proprio em cada tributo, export CSV da apuracao para o contador e opcao de excluir o ICMS da base do PIS/COFINS (RE 574.706, desligada por padrao). |
| 2026-10-28 | A gerar | Em andamento | PIS/COFINS mensal no modulo do Lucro Presumido/Real: cumulativo (0,65% e 3%) e nao cumulativo (1,65% e 7,6%) com credito das entradas, exclusao de monofasico/aliquota zero/ST da base, retencoes deduzidas e aba propria na tela. |
| 2026-10-28 | A gerar | Em andamento | Modulo de apuracao do Lucro Presumido/Real (/erp/fiscal/presumido): receita classificada nota a nota com percentual de presuncao e base legal, contratos de obra definindo a modalidade da empreitada (8% x 32%), regime de caixa pelo contas a receber e conferencia da classificacao contra a retencao do tomador. |
| 2026-10-26 | `6e73b54` | Enviado | E0959 na NFS-e da Valleteclab (notas 99 e 100, obra item 07.02.02): o CST do IBS/CBS ia fixo em 000 e o cClassTrib sugerido era 200046, do CST 200. O CST passa a ser derivado do proprio cClassTrib (3 primeiros digitos), na NFS-e e na NF-e 55. |
| 2026-10-14 | `ebda762` | Enviado | NF-e de entrada presa na Sucatao Vereda: a ciencia (210210) tinha sido rejeitada com "596 - Evento apresentado apos o prazo permitido [10 dias]" e o motivo era descartado, entao a tela dizia "Ciencia enviada" e o botao nunca reenviava o evento. Agora o retorno da SEFAZ e gravado (`manifestacaoMotivo`), a ciencia rejeitada pode ser reenviada e, quando o prazo venceu, a importacao registra a Confirmacao da Operacao (210200) - 180 dias, tambem libera o procNFe. |
| 2026-10-06 | `a59cc12` | Enviado | IBS/CBS impresso no DANFSE: parser do grupo calculado pela SEFIN em `infNFSe/IBSCBS` e nova secao "IBS / CBS - REFORMA TRIBUTARIA" na representacao grafica; com a chave ligada e o grupo na nota, o PDF passa a ser o nosso DANFSE (o do ADN, em desativacao, nao imprime os campos novos). Chave ativada na VALLETECLAB e na PORTO BRASIL (Lucro Real, Grupo 1). |
| 2026-10-06 | A gerar | Em andamento | Reforma na NFS-e (NT 009 CGNFS-e): grupo IBSCBS no DPS atrás de chave por empresa (nasce desligada), leiaute 1.01 só quando o grupo vai, reemissão automática sem o grupo se a SEFIN rejeitar, e teste de regressão garantindo XML idêntico com a chave desligada. |
| 2026-09-06 | A gerar | Em andamento | XERP WhatsApp das empresas: provedor `EVOLUTION` no agente operacional (instância `xerp-emp-*` por empresa, QR Code na tela de WhatsApp, webhook próprio autenticado, mesmo fluxo da Z-API com texto/áudio/PDF/cupom). |
| 2026-09-06 | A gerar | Em andamento | Registro do deploy dos guardrails na VPS nova: imagem `jrb-erp:48b1fa0`, serviço saudável e smoke checks aprovados. |
| 2026-09-06 | `633716f` | Enviado | Guardrails comerciais de escopo e revisão, fatos de CHAT/SPED, fallback humano e revalidação de respostas pendentes; implantado com imagem `jrb-erp:48b1fa0`. |
| 2026-09-06 | A gerar | Em andamento | Espera limitada pela preparação do primeiro QR Code na Evolution, identificada no smoke test real. |
| 2026-09-06 | A gerar | Em andamento | Bloqueio de retry comercial antigo após opt-out mais recente, coberto por teste. |
| 2026-09-06 | A gerar | Em andamento | WhatsApp comercial próprio via Evolution, instância isolada, QR Code no admin, webhook autenticado e recuperação de respostas. |
| 2026-07-29 | `d69bb30` | Enviado | Quarta versão da landing em `/nota-por-audio-v4` (XERP Vox, "o microfone é o novo teclado"), com orbe interativo de demonstração, identidade midnight/violeta/âmbar e captacao rastreada no CRM. |
| 2026-07-29 | `c906d8e` | Enviado | Segunda versão comparativa da landing `/nota-por-audio-v2`, reconstruída com narrativa de recuperação de tempo, demonstração por voz, transparência, objeções e SEO estruturado a partir do estudo de conversão. |
| 2026-07-28 | `8bd0123` | Enviado | Landing page de lancamento `/nota-por-audio`, com narrativa de dores, demonstracao do agente, oferta do plano CHAT e captacao rastreada no CRM. |
| 2026-07-28 | `5055223` | Enviado | CRM global e agente comercial separado para captar, qualificar, acompanhar e converter leads do XERP por WhatsApp e formularios publicos. |
| 2026-07-27 | `f1f8236` | Enviado | Confirmacoes resilientes com botoes, unidade `UN` padrao e historico persistente das conversas WEB do assistente. |
| 2026-07-27 | `00dec93` | Enviado | Expansao segura e sempre ativa de nomes comerciais para candidatos oficiais NCM, com validacao dos codigos antes da selecao fiscal. |
| 2026-07-27 | `38c127c` | Enviado | Agente conectado ao enriquecimento fiscal existente para sugerir NCM/CEST por descricao ou GTIN, com origem nacional padrao e revisao antes do cadastro. |
| 2026-07-27 | `847f26a` | Enviado | Confirmacoes estruturadas com botoes no chat web e coleta fiscal obrigatoria antes do cadastro de produtos pelo agente. |
| 2026-07-27 | `025fda2` | Enviado | Ferramenta `cadastrar_produto` para o agente criar produtos com SKU automatico, estoque inicial, dados comerciais/fiscais e confirmacao explicita do gestor. |
| 2026-07-27 | `fc5f2f7` | Enviado | Redesign completo do chat web como workspace de IA, com identidade do assistente, sugestoes inteligentes, mensagens aprimoradas, composer multimodal e gravacao expressiva. |
| 2026-07-27 | `d970d38` | Enviado | Correcao da resposta de voz do chat web para WAV, contornando falha nativa do encoder MP3 do Kokoro sem alterar WhatsApp e Telegram. |
| 2026-07-27 | `b53efc8` | Enviado | Chat web com envio automatico ao parar a gravacao e resposta em audio pela voz configurada, seguindo a politica do WhatsApp. |
| 2026-07-26 | `26edfd1` | Enviado | Plano CHAT provisionado com IA operacional e chat web ampliado com imagens, PDF, arquivos de texto e audio gravado/enviado. |
| 2026-07-26 | `03f5f4f` | Enviado | Complemento do onboarding fiscal com inscricao estadual obrigatoria e credenciais CSC da NFC-e separadas por ambiente. |
| 2026-07-26 | `02600b2` | Enviado | Onboarding fiscal continuo apos o cadastro, com login automatico, modelos de nota, numeracao, certificado A1, servico principal LC 116 e descricao personalizavel. |
| 2026-07-26 | `6075158` | Enviado | Allowlist segura para repetir o onboarding do plano CHAT com CNPJ ja cadastrado, destinada a testes controlados sem liberar duplicacao global. |
| 2026-07-26 | `cc920bf` | Enviado | Expansao do agente com detalhe fiscal, orcamentos, contas a pagar, fluxo de caixa, fornecedores, compras, despesa manual e NF-e/NFC-e avulsa. |
| 2026-07-26 | `2f75f7c` | Enviado | Ferramentas do agente para listar notas fiscais e pedidos recentes, com filtros, escopo multiempresa/ambiente e `notaId` para ações posteriores. |
| 2026-07-25 | `6d5d59b` | Enviado | Painel de voz do Kokoro por empresa, com Dora, Alex e Santa, prévia em áudio e aplicação dinâmica no Telegram e WhatsApp. |
| 2026-07-25 | `66229a9` | Enviado | Plumbing completo de voz no WhatsApp/Z-API com Whisper, agente, Kokoro, deduplicação e fallback em texto. |
| 2026-07-25 | `df692f9` | Enviado | Sessões explícitas e memórias autorizadas do agente nos canais web, Telegram e WhatsApp. |
| 2026-07-25 | `37a0571` | Enviado | Identidade institucional do agente por empresa, apresentando-se como assistente do sistema desenvolvido pela Valleteclab. |
| 2026-07-25 | `923ba7a` | Enviado | Ajuste da classificação de respostas por voz para não duplicar em texto listas meramente informativas. |
| 2026-07-25 | `ade8bb4` | Enviado | Experiência multimodal do Telegram: áudio responde em áudio, texto responde em texto e conteúdo operacional preserva texto. |
| 2026-07-25 | `8a74988` | Enviado | Correção de reentregas duplicadas do Telegram e serialização assíncrona das respostas de voz do Kokoro. |
| 2026-07-25 | `c850075` | Enviado | Transcrição local de mensagens de voz do Telegram com Faster-Whisper e resposta pelo agente/Kokoro. |
| 2026-07-25 | `e9c659b` | Enviado | Integração do Kokoro com o agente no Telegram, enviando áudio PT-BR após a resposta textual com fallback seguro. |
| 2026-07-25 | `8aba1d2` | Enviado | Implantação isolada do Kokoro TTS CPU-only na VPS, com limites de recursos e acesso apenas pela rede privada do ERP. |
| 2026-05-26 | `36ca124` | Enviado | Base inicial integrada: Next.js, Prisma, páginas iniciais, README e seed. |
| 2026-05-26 | `d844cac` | Enviado | Adição deste documento de status do desenvolvimento. |
| 2026-05-26 | `da59141` | Enviado | Atualização do histórico com hash real do commit de status. |
| 2026-05-26 | `ef9a4a5` | Enviado | Criação do design system e padronização inicial de tokens CSS. |
| 2026-05-26 | `042a00b` | Enviado | Extração dos primeiros componentes base compartilhados e refatoração inicial da home. |
| 2026-05-26 | `9dfca61` | Enviado | Atualização do status após commit de componentes compartilhados. |
| 2026-05-26 | `621c519` | Enviado | Criação do manual operacional para agentes de IA, templates e atualização do README. |
| 2026-05-26 | `b9d8134` | Enviado | Atualização do histórico após documentação de engenharia para IA. |
| 2026-05-26 | `3326612` | Enviado | Criação das regras de segurança, multiempresa e isolamento de dados. |
| 2026-05-26 | `28201b0` | Enviado | Atualização do README e STATUS com referências de segurança multiempresa. |
| 2026-05-26 | `7601655` | Enviado | Versionamento do MVP ERP standalone como referência do projeto integrado. |
| 2026-05-26 | `ad9eff3` | Enviado | Atualização do histórico após versionamento do MVP ERP standalone. |
| 2026-05-26 | `425b645` | Enviado | Refatoração do schema Prisma e seed para multiempresa com campos em PT-BR. |
| 2026-07-10 | A gerar | Em andamento | Adequação integral ao CNPJ alfanumérico: cadastros, chaves DFe, NF-e/NFC-e/NFS-e, eventos, DANFE, SPED, bancos e schemas oficiais da NT 2026.004. |
| 2026-05-26 | A gerar | Em andamento | Atualização do histórico após refatoração multiempresa do schema Prisma. |
| 2026-05-26 | A gerar | Em andamento | Instalação de dependências, correção do BOM do schema Prisma, criação do Prisma Client centralizado, services iniciais e conexão da loja ao service de produtos. |
| 2026-05-26 | A gerar | Em andamento | Criação do shell compartilhado do ERP e das rotas `/erp/produtos` e `/erp/clientes` usando services com escopo multiempresa. |
| 2026-05-26 | A gerar | Em andamento | Implementação do CRUD temporário de produtos no ERP com persistência em `localStorage`, preparando troca futura para banco/API na VPS. |
| 2026-05-26 | A gerar | Em andamento | Revisão de textos visíveis para linguagem de produto em PT-BR, removendo termos internos de desenvolvimento das telas e adicionando regra de copy ao design system. |
| 2026-05-26 | A gerar | Em andamento | Realinhamento visual do ERP ao `JR Brasil ERP - Standalone.html`: sidebar/topbar densas e tela de produtos com toolbar, filtros, tabela operacional e ações no padrão do protótipo. |
| 2026-05-26 | A gerar | Em andamento | Evolução do cadastro de produto para ficha mestre em drawer com abas: Geral, Fiscal, Preços e custos, Estoque, Compras e Loja B2B. |
| 2026-05-26 | A gerar | Em andamento | Implementação de importação temporária de XML de NF-e no cadastro de produtos, lendo itens, fornecedor, custos, estoque e dados fiscais para criar/atualizar SKUs localmente. |
| 2026-05-26 | A gerar | Em andamento | Auditoria enterprise do módulo de produtos documentada em `docs/PRODUCT_MODULE_AUDIT.md` e extração inicial do parser de XML para `src/domains/products/xml`. |
| 2026-05-26 | A gerar | Em andamento | Evolução real do schema Prisma de produtos: ficha fiscal, vínculo fornecedor-produto, XML importado, entrada fiscal, impostos por item, regras tributárias CBS/IBS e estoque com lote/série/reserva/movimento rastreável. |
| 2026-05-26 | A gerar | Em andamento | Ajuste do fluxo visual de XML em produtos: importação agora abre entrada fiscal em conferência, tenta vincular itens aos produtos internos e só processa o cadastro/estoque após confirmação. |
| 2026-05-26 | A gerar | Em andamento | Banco PostgreSQL Railway configurado localmente em `.env`, migration inicial `20260526232023_init` aplicada e seed inicial executado com tenant, empresa, usuário admin, produto, saldo e cliente. |
| 2026-05-26 | A gerar | Em andamento | CRUD real de produtos conectado ao PostgreSQL: `POST /api/erp/produtos`, `PUT /api/erp/produtos/[id]` e `DELETE /api/erp/produtos/[id]`; tela deixou de usar `localStorage` para produtos. |
| 2026-05-26 | A gerar | Em andamento | Removidos fallbacks mock de produtos/clientes; banco não configurado ou indisponível agora gera erro visível, sem dados falsos. |
| 2026-05-26 | A gerar | Em andamento | Produto refatorado para use cases com validação, auditoria e movimento de estoque; XML agora é importado no servidor para `XmlImportacao` e `EntradaFiscal`, com processamento fiscal gerando `EstoqueMovimento`. |

## Próximos passos imediatos

1. Priorizar o módulo de produtos: separar DTOs, casos de uso, repositórios e APIs antes de ampliar outros CRUDs.
2. Trocar a importação XML visual para um fluxo real: `XmlImportacao` -> `EntradaFiscal` -> conferência -> movimento de estoque.
3. Criar API real de entrada fiscal usando `XmlImportacao`, `EntradaFiscal`, itens e impostos.
4. Criar validações de produto/fiscal/estoque antes de qualquer escrita no banco.
5. Implementar auditoria para alteração de produto, preço, fiscal, vínculo de fornecedor, XML e estoque.

## Regras de manutenção deste arquivo

- Atualizar antes de cada commit relevante.
- Registrar hash do commit depois do push, quando disponível.
- Manter tarefas em formato claro para onboarding de novos devs.
- Não registrar segredos, tokens, senhas ou dados sensíveis.

## Atualização operacional - 2026-05-27

- Criada a configuração de IA por empresa usando OpenRouter, com chave criptografada em banco e tela administrativa em `/erp/configuracoes/ia`.
- Aplicadas as migrations `20260527012245_add_ai_configuration` e `20260527013015_add_ai_configuration_tenant_fk` no PostgreSQL e gerado Prisma Client atualizado.
- Adicionado `AI_CONFIG_SECRET` no `.env` local sem registrar o valor neste arquivo.
- Criada a rota `/erp/entradas-fiscais/nova` com assistente em 4 etapas: cabeçalho da NF-e, itens e vínculo ao estoque, financeiro/parcelas e conferência/lançamento.
- Entrada fiscal via XML continua sendo criada primeiro em `XmlImportacao`/`EntradaFiscal`; estoque só é movimentado na confirmação final.
- Adicionadas APIs para salvar vínculo de item de NF-e com produto existente ou marcar criação de novo SKU.
- Adicionada API de sugestão de vínculos com IA usando OpenRouter, respeitando a configuração da empresa.
- Validação executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Servidor local ativo em `http://127.0.0.1:3002`; rotas `/erp/configuracoes/ia` e `/erp/entradas-fiscais/nova` responderam HTTP 200.

## Atualizacao operacional - 2026-05-27 - entrada fiscal

- Adicionada persistencia real de parcelas da entrada fiscal em `EntradaFiscalParcela` e geracao de `ContaPagar` ao confirmar o lancamento.
- Confirmacao da entrada fiscal agora valida fechamento das parcelas com o total da NF-e, atualiza saldo, registra `EstoqueMovimento`, calcula custo medio ponderado e bloqueia relancamento.
- Aplicada a migration `20260527183000_add_fiscal_entry_financial_posting` no PostgreSQL e gerado Prisma Client atualizado.
- Validacao executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Servidor local ativo em `http://127.0.0.1:3002`; rotas `/erp/entradas-fiscais` e `/erp/entradas-fiscais/nova` responderam HTTP 200.

## Atualizacao operacional - 2026-05-27 - estorno de entrada fiscal

- Criado fluxo real de estorno para nota fiscal de entrada registrada.
- Adicionados status `ESTORNADA` para entrada fiscal e tipo de movimento `ESTORNO` para estoque.
- Estorno gera movimento inverso em `EstoqueMovimento`, atualiza saldo, recalcula custo medio, cancela contas a pagar abertas e bloqueia estorno quando ha conta paga.
- Listagem de notas de entrada agora exibe acao `Estornar` para notas registradas e mantem exclusao apenas para notas sem movimento de estoque.
- Aplicada a migration `20260527190000_add_fiscal_entry_reversal_status` no PostgreSQL e gerado Prisma Client atualizado.
- Validacao executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Atualizacao operacional - 2026-10-06 - Reforma Tributaria na NFS-e (NT 009)

- **Contexto**: o monitor de /admin/reforma capturou a NT 009 v1.01 (01/10/2026) e os anexos VI v1.04.01 / VII v1.03.00. Pelo Ato Conjunto RFB/CGIBS no 4/2026, informar IBS/CBS na NFS-e e obrigatorio desde **01/10/2026** (Lucro Real/Presumido - Grupo 1), 01/12/2026 (Grupo 2) e 01/01/2027 (Simples). Ate **31/12/2026 a ausencia nao rejeita** a nota.
- **Situacao anterior**: a tela ja coletava cClassTrib e o motor calculava IBS/CBS para o espelho, mas **nada ia no XML** - o DPS saia no leiaute 1.00 (confirmado na NFS-e 320 da Porto Brasil, emitida 02/10/2026).
- **Leiaute** (Anexo VI, aba "LEIAUTE DPS_NFS-e - RT"): no DPS o grupo e `infDPS/IBSCBS`, logo **apos `<valores>`**; obrigatorios dentro dele apenas `valores/trib/CST` e `valores/trib/cClassTrib`. Aliquotas e valores de IBS/CBS sao calculados pela Calculadora do Sistema Nacional e voltam em `infNFSe/IBSCBS` - nao vao no envio.
- **Implementado**: `ConfiguracaoFiscal.ibsCbsNfseAtivo` (default **false**, migration aditiva `20261006120000_nfse_ibscbs_flag`); `ProviderContext.ibsCbsNfse`; `grupoIbsCbsDps()` no `nacional-provider` (so monta com a chave ligada E cClassTrib de 6 digitos; versao do DPS vira 1.01 apenas nesse caso); CST do item (`cstIbsCbsServico`, default "000"); checkbox na tela de configuracao fiscal; **fallback**: se a SEFIN rejeitar com o grupo, reemite uma vez sem ele e devolve o motivo no campo `motivo` da nota.
- **Teste**: `npx tsx scripts/test-dps-ibscbs.ts` (sem rede) - chave desligada mantem o XML atual byte-a-byte, ligada monta o grupo na posicao do Anexo VI, sem cClassTrib nao inventa classificacao.
- **Plano de ativacao**: ligar primeiro na VALLETECLAB (empresa do dono) e emitir nota real; so depois Porto Brasil e demais. Desligar a chave volta ao leiaute 1.00 sem deploy.
- **Correcao do leiaute enviado (commit `0424a79`)**: o Anexo VI da NT 009 DIVERGE do XSD que a SEFIN valida hoje (`NFSe-ESQUEMAS_XSD-v1.01-20260209`, tipo `TCRTCInfoIBSCBS`): o grupo exige `finNFSe`, `cIndOp` e `indDest`, com `CST`/`cClassTrib` dentro de `valores/trib/gIBSCBS`. XSD oficial versionado em `docs/xsd-nfse-rtc/` e correlacao item LC 116 -> cIndOp (Anexo VIII) em `src/domains/fiscal/indop-data.ts`.
- **Piloto validado (2026-10-06)**: NFS-e 69 da VALLETECLAB autorizada com o grupo; a SEFIN devolveu o calculo (`cLocalidadeIncid` 2919553, vBC 97,50, IBS UF 0,10% = R$ 0,10, CBS 0,90% = R$ 0,88, vTotNF 100,00).
- **DANFSE (commit `a59cc12`)**: os valores nao apareciam no documento impresso - o DANFSE do ADN esta em desativacao e nao traz os campos novos, e o nosso gerador nao tinha a secao. `nacional/danfse.ts` passou a ler `infNFSe/IBSCBS` (TCRTCIBSCBS: localidade de incidencia, redutor, base, aliquotas/valores de IBS UF, IBS Mun e CBS, totais e vTotNF) mais `CST`/`cClassTrib`/`cIndOp` do DPS, e imprime a secao "IBS / CBS - REFORMA TRIBUTARIA" antes do valor total. Com a chave ligada e o grupo presente no XML autorizado, `downloadDocument("pdf")` serve o nosso DANFSE; sem o grupo, continua baixando o DANFSE oficial do ADN. Teste: `npx tsx scripts/test-danfse-ibscbs.ts` (sem rede) - nota sem IBS/CBS sai identica a de hoje.
- **Empresas com a chave ligada**: VALLETECLAB (Lucro Presumido) e PORTO BRASIL COSTA COMBUSTIVEIS (Lucro Real, Grupo 1 - obrigada desde 01/10/2026). JR BRASIL, SEU GAMA e SUCATAO VEREDA seguem desligadas (Simples: obrigatorio so em 01/01/2027).
- Validacao executada: `npx prisma generate`, `npx tsc --noEmit`, `npm run lint`, `npx tsx scripts/test-dps-ibscbs.ts`.

## Atualizacao operacional - 2026-09-06 - XERP WhatsApp das empresas (Evolution no agente operacional)

- Novo provedor `EVOLUTION` em `ConfiguracaoWhatsapp` (migration `20260906150000_whatsapp_provedor_evolution`): a mesma Evolution do comercial passa a atender o agente OPERACIONAL das empresas, sem depender da Z-API.
- `src/lib/whatsapp/evolution-client.ts`: provisionamento da instância `xerp-emp-<empresa>` (token e segredo de webhook gerados no servidor, chave global só para criar/apagar), QR Code, estado, logout, envio de texto/áudio/documento e download de mídia pela API autenticada.
- `whatsapp-service.ts` despacha `EVOLUTION` em texto, áudio e documento; `saveWhatsappConfig` não toca nas credenciais gerenciadas pelo provisionamento; `vincular/desvincularInstanciaEvolution`.
- Rotas: `GET/POST /api/erp/configuracoes/whatsapp/evolution` (status, conectar, desconectar, remover — admin + Origin) e webhook `POST /api/webhooks/whatsapp/evolution` (instância → empresa, segredo por instância, dedupe, mesmo `processWhatsappMessage`/`processWhatsappReceipt` da Z-API).
- `process-whatsapp-message` aceita áudio em bytes (além de URL) e valida a instância também para Evolution; `process-whatsapp-receipt` aceita imagem em base64.
- Tela Configurações → WhatsApp: provedor "XERP WhatsApp" com painel de conexão (QR Code, atualizar, desconectar, remover número).
- Deploy: `deploy/provision-whatsapp-evolution.py` (secret `xerp_evolution_global_key`) + `deploy/whatsapp-evolution-stack.yml`; sem o secret o provedor fica indisponível e o webhook ignora eventos.
- Validação: `npx prisma generate`, `npx tsc --noEmit`, `npm run lint`, `npx tsx scripts/test-whatsapp-evolution.ts`, `npx tsx scripts/test-commercial-evolution.ts`.

## Atualizacao operacional - 2026-09-06 - guardrails comerciais e opt-out

- Reexecução do teste live `npx tsx scripts/test-commercial-live.ts --allow-paid-ai --limit=60`: 12 cenários, 0 falhas, 30 requests, ~$0.0041, 0 WhatsApp enviados, 0 leads escritos.
- Ajustes em `commercial-guardrails.ts` e `process-commercial-whatsapp.ts` para saudações comerciais, respostas curtas ("Sim") e rejeição de afirmações de integração sem confirmação.
- Teste local `test-commercial-delivery.ts` reforçado com variantes de opt-out ("cancelar", "não quero mais mensagens", "remover meu contato", "quero sair", "não me chame mais", "pare de mandar mensagens").
- Correção em `findOrCreateWhatsappLead` para não reativar leads com status `OPT_OUT` nem zerar `optOutEm` em novas mensagens.
- `process-commercial-whatsapp.ts` agora ignora mensagens pós-opt-out e não consulta a IA nesses casos.
- Validação executada: `npx tsx scripts/test-commercial-delivery.ts`, `npx tsx scripts/test-commercial-evolution.ts`, `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Commit/push registrado: `20dbcc0`.

## Atualizacao operacional - 2026-05-27 - ficha de produtos

- Tela de produtos passou a carregar NCM, CEST, CFOP, custos, fornecedor, deposito e parametros de estoque diretamente do PostgreSQL.
- Removido calculo visual de custo por percentual na tela de produtos; custo medio e ultimo custo agora vêm dos campos reais do produto.
- Processamento da entrada fiscal agora sincroniza `ProdutoFiscal` quando o item da NF-e traz NCM/CEST.
- Executado backfill de `ProdutoFiscal` para 10 produtos que ja tinham NCM no cadastro.
- Validacao executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`; `/erp/produtos` respondeu HTTP 200.

## Atualizacao operacional - 2026-05-27 - regra tributaria no produto

- Produto fiscal agora pode vincular uma `RegraTributaria` por meio de `ProdutoFiscal.regraTributariaId`.
- Aba Fiscal do cadastro de produto ganhou o campo `Regra tributaria para emissao`.
- API de cadastro/edicao de produto valida se a regra pertence ao tenant/empresa antes de salvar.
- Aplicada a migration `20260527193000_link_product_fiscal_tax_rule` no PostgreSQL e gerado Prisma Client atualizado.
- Validacao executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`; `/erp/produtos` respondeu HTTP 200.

## Atualizacao operacional - 2026-05-27 - CRUD de regras tributarias

- Criada a tela `/erp/regras-tributarias` com listagem, busca, cadastro, edicao e inativacao de regras tributarias.
- Criadas APIs `GET/POST /api/erp/regras-tributarias`, `PUT/DELETE /api/erp/regras-tributarias/[id]` e `POST /api/erp/regras-tributarias/assistente`.
- Assistente fiscal com OpenRouter sugere campos estruturados da regra tributaria para revisao humana.
- Menu do ERP atualizado com o item `Regras tributarias` em Financeiro & Fiscal.
- Validacao executada: `npm run lint`, `npx tsc --noEmit`, `npm run build`; `/erp/regras-tributarias` e `/erp/produtos` responderam HTTP 200.

## Atualizacao operacional - 2026-05-29 - nucleo de emissao fiscal + fundacao operacional

- Schema Prisma expandido com modelos de emissao fiscal (`NotaFiscal` completa, `NotaFiscalItem`, `NotaFiscalEvento`, `ConfiguracaoFiscal`, `SequenciaFiscal`), financeiro (`ContaBancaria`, `MovimentoFinanceiro`, baixa parcial em contas), estoque/inventario (`Inventario`, `InventarioItem`, `Deposito.padrao`), compras (status enum, recebimento) e vendas/OS (deposito, totais, faturamento). Migration `20260529123723_fiscal_emission_and_operational_modules` aplicada.
- Servico de estoque transacional (`src/domains/stock`) com movimento idempotente, reserva, baixa, custo medio ponderado e deposito padrao.
- Nucleo fiscal (`src/domains/fiscal`): motor tributario por regra/regime, builders de documento (NF-e/NFC-e a partir de pedido, NFS-e a partir de OS), provedor abstrato com implementacao interna funcional (gera chave de 44 digitos valida + protocolo em homologacao) e adapter HTTP generico pronto para Focus NFe / NFe.io / PlugNotas / WebmaniaBR, alem de emissao, cancelamento e carta de correcao com auditoria.
- Telas: `/erp/fiscal` (lista, cancelar, carta de correcao) e `/erp/configuracoes/fiscal` (provedor, ambiente, regime, series, credenciais criptografadas). Menu do ERP atualizado.
- Seed ampliado: endereco/regime fiscal da empresa, configuracao fiscal ativa, conta bancaria, regras tributarias (ICMS/PIS/COFINS/ISS), fornecedor e catalogo de produtos com saldo.
- Validacao: `npx tsc --noEmit`, `npm run lint`, `npm run build` verdes; smoke test de emissao+cancelamento executado contra PostgreSQL.
- Registro de coordenacao entre agentes em `docs/HANDOFF_FISCAL_OPERACIONAL.md`.

## Atualizacao operacional - 2026-05-29 - modulos operacionais completos (validado)

- Entregues e validados os modulos operacionais que tornam a plataforma um produto utilizavel ponta a ponta, integrados ao nucleo fiscal:
  - Vendas (`/erp/vendas`): pedido com reserva de estoque, confirmacao com baixa e contas a receber, faturamento emitindo NF-e e cancelamento com estorno.
  - Estoque (`/erp/estoque`, `/erp/inventarios`): saldos, kardex, ajuste, transferencia e inventario com ajuste automatico.
  - Financeiro (`/erp/financeiro`, `/erp/fluxo-caixa`): baixa parcial/total de contas a pagar/receber com juros/multa/desconto, movimento financeiro, saldo bancario e fluxo de caixa.
  - Compras e fornecedores (`/erp/compras`, `/erp/fornecedores`): CRUD de fornecedor, pedido de compra, envio, recebimento (entrada de estoque + custo medio + conta a pagar).
  - Orcamentos e OS (`/erp/orcamentos`, `/erp/os`, `/erp/atendimento`): orcamento com conversao em pedido; OS com servicos/pecas e faturamento emitindo NFS-e.
  - Clientes (`/erp/clientes`) CRUD completo e Colaboradores (`/erp/colaboradores`) com perfis/permissoes (RBAC).
  - Dashboard (`/erp`) com KPIs reais e Relatorios (`/erp/relatorios`) de vendas, estoque, financeiro, fiscal e DRE simplificado.
- Coordenacao executada por subagentes em paralelo, registrada em `docs/HANDOFF_FISCAL_OPERACIONAL.md`.
- Validacao central: `npx tsc --noEmit` (0 erros), `npm run lint` (limpo), `npm run build` (todas as rotas), e smoke test de integracao contra PostgreSQL cobrindo Venda->NF-e, OS->NFS-e, Compra->estoque/conta a pagar, baixa financeira e orcamento->pedido.

## Atualizacao operacional - 2026-05-29 - dados do banco + automacao tributaria

- Remocao de dados mockados/hardcoded da interface, tudo passa a vir do banco:
  - `ErpShell` agora recebe contexto real (`src/lib/services/erp-shell.ts`): nome da empresa, usuario/perfil do vinculo, ambiente fiscal (Producao/Homologacao) e badges de navegacao calculados (vendas/orcamentos/OS/compras abertos, estoque critico, contas vencidas).
  - Loja: categorias do menu agora vem de `ProdutoCategoria` (`listStorefrontCategories`), sem lista fixa.
  - Cadastro de produto: deposito padrao vem de `listDepositos` (datalist), sem "Galpao LEM-1" fixo.
- Automacao tributaria — base nacional embutida + wizard de onboarding fiscal:
  - `src/domains/fiscal/national-tax-baseline.ts`: matriz ICMS interestadual (4/7/12), aliquota interna por UF, PIS/COFINS por regime; `applyNationalTaxBaseline` gera regras de venda idempotentes por regime/UF (prefixo "Base nacional ·").
  - `completeFiscalOnboarding`/`getFiscalOnboardingData` (use-cases) + API `POST /api/erp/configuracoes/fiscal/onboarding`.
  - Wizard `/erp/configuracoes/fiscal/onboarding` (4 etapas: empresa, endereco fiscal, emissao, revisao) que grava identidade fiscal, configuracao de emissao e gera a base nacional — empresa pronta para emitir sem cadastro manual de aliquota.
  - Motor tributario endurecido: Simples Nacional nunca destaca ICMS proprio (CSOSN 102, ICMS zero), ignorando regra de regime normal concorrente; regime normal destaca ICMS por CST/aliquota da regra.
- Validacao: `npx tsc --noEmit` (0), `npm run lint` (limpo), `npm run build` (rotas de onboarding incluidas) e smoke contra PostgreSQL: matriz interestadual (SP->BA 7%, BA->SP 12%, interna 18%), geracao idempotente (Lucro Presumido 29 regras, Simples 3) e regressao de emissao NF-e AUTORIZADA com tributacao coerente ao regime.

## Atualizacao operacional - 2026-05-29 - ICMS atualizado + CFOP automatico

- Aliquotas internas de ICMS por UF atualizadas para a referencia 2025/2026 em `national-tax-baseline.ts` (constante `ICMS_INTERNO_ATUALIZADO_EM`); mudancas refletidas: AL 20, BA 20,5, CE 20, DF 20, GO 19, MA 23, PA 19, PB 20, PR 19,5, PE 20,5, PI 22,5, RJ 20, RO 19,5, SE 19, TO 20. Adicionada tabela `FCP_INTERNO` por UF (mantida separada do ICMS; destaque do FCP virara com ICMS-ST).
- CFOP automatico (`src/domains/fiscal/cfop.ts`): `resolveCfopVenda` deriva 5102/6102 (revenda interna/interestadual), 5101/6101 (producao propria) e 5405/6404/5401/6401 (ST). CFOP definido manualmente no produto continua prevalecendo.
- Emissao passou a derivar o CFOP por item apos o calculo de tributos (consistente com ST) tanto no documento persistido quanto no enviado ao provedor; builder nao forca mais 5102.
- Auto-resolucao no produto: produto com NCM ja tem ICMS/PIS/COFINS resolvidos pelo motor e CFOP derivado na emissao, sem necessidade de vincular regra (aba fiscal e opcional).
- Validacao: `tsc` (0), `lint` (limpo), `build` (ok) e smoke contra PostgreSQL: BA->BA=5102, BA->SP=6102, ST inter=6404, emissoes AUTORIZADAS.

## Atualizacao operacional - 2026-05-29 - conformidade visual das telas ao design oficial

- Telas operacionais alinhadas ao design de referencia (`mvp/JR Brasil ERP - Standalone.html`) usando o vocabulario canonico: `erp-toolbar`/`toolbar-search`, `erp-table`/`erp-table-wrap`, `drawer`/`drawer-head/body/foot`, `erp-card`/`erp-card-head`, `kpi-row`+`KpiCard`, `tabs`, `StatusBadge` e `Button`.
- Removido o vocabulario paralelo `op-*` (op-card/op-toolbar/op-table/op-modal/op-tabs/op-form/op-list/op-section-title/op-container/op-detail), alem de `panel`, `form-row/form-title/form-actions`, `link-btn` e cartoes `metric` avulsos (-> `KpiCard`). Grep central confirma zero ocorrencias em `src`.
- Coordenacao por 5 subagentes em paralelo por dominio (Vendas/Orcamentos, OS/Atendimento, Estoque/Compras, Financeiro/Fiscal, Dashboard/Relatorios/Clientes/Colaboradores), seguindo `docs/UI_CONFORMANCE_SPEC.md`.
- Corrigido tambem JSX desbalanceado em ReportsView (div faltante) e padronizado FiscalSettingsForm e wizard fiscal.
- Validacao: `tsc` (0), `lint` (limpo), `build` (ok) e checagem de runtime HTTP 200 em todas as rotas do ERP e da loja.

## Atualizacao operacional - 2026-05-29 - ICMS-ST, FCP e IBPT (transparencia)

- Limpeza: removido o CSS morto `op-*` de `globals.css` (telas ja usam vocabulario canonico).
- Schema estendido (migration `add_icms_st_fcp_ibpt`): `RegraTributaria` += `mva`, `aliquotaIcmsSt`, `fcp`; `NotaFiscalItem` += `percentualFcp`, `valorFcp`, `modalidadeBcSt`, `percentualMva`, `baseIcmsSt`, `aliquotaIcmsSt`, `valorIcmsSt`, `valorTributos`; `NotaFiscal` += `valorFcp`.
- Motor tributario: FCP destacado automaticamente em operacao interna (regime normal) a partir da tabela `FCP_INTERNO` por UF ou da regra; ICMS-ST por MVA quando a regra define `mva` (baseST = (base+IPI)*(1+MVA), ST = baseST*aliq interna - ICMS proprio), respeitando mercadoria ja substituida (CSOSN 500/CST 60). Totais agregam FCP e ICMS-ST; total da nota inclui ICMS-ST e IPI.
- IBPT / Lei 12.741: emissao anexa "Valor aproximado dos tributos" em informacoes complementares (a partir do total de tributos calculado).
- Regras tributarias: tela e API passam a aceitar MVA %, Aliquota ICMS-ST % e FCP %.
- Validacao: `tsc` (0), `lint` (limpo), `build` (ok) e smoke contra PostgreSQL: Lucro Presumido BA->BA destacou ICMS 18% + FCP 2%; regra com MVA 40% gerou baseST 1400 e ICMS-ST 72; texto IBPT presente na nota.

## Atualizacao operacional - 2026-05-29 - tela Novo atendimento fiel ao design

- Reconstruida a tela de atendimento conforme o Claude Design (capturas de referencia; o standalone empacota o app em chunks ofuscados, sem markup extraivel):
  - Componente `AtendimentoWorkspace` com cards de tipo de operacao (Venda balcao, Pedido faturado, Ordem de Servico, Orcamento), layout em 2 colunas e trilho direito.
  - Trilho: card Totais (itens, subtotal, desconto global %, total), card Validade & condicoes (validade, vendedor, condicao de pagamento, prazo de entrega, frete) e acao principal contextual.
  - Coluna principal: selecao de cliente, itens com adicionar/empty-state, observacoes; OS troca itens por equipamento/diagnostico.
  - Ligado as APIs existentes: Orcamento -> /api/erp/orcamentos; Venda balcao/Pedido faturado -> /api/erp/vendas; OS -> /api/erp/os; desconto global % convertido em R$ no envio.
- `/erp/atendimento` carrega clientes/produtos reais (`listSaleFormData`) e aceita `?tipo=`. As rotas `/erp/vendas/nova`, `/erp/orcamentos/novo` e `/erp/os/nova` passam a redirecionar para o atendimento unificado com o tipo pre-selecionado.
- CSS dedicado adicionado (`atend-*`) seguindo os tokens do design.
- Validacao: `tsc` (0), `lint` (limpo), `build` (ok) e runtime HTTP 200 em `/erp/atendimento` (e 307 nos redirects), com a tela renderizando os blocos do design.

## Atualizacao operacional - 2026-05-29 - paridade visual com o fonte do Claude Design

- Recebido o projeto-fonte do design (JSX + erp-styles.css). Base visual adotada no app:
  - Fontes do design carregadas (Barlow Condensed, Inter, JetBrains Mono) via layout raiz.
  - Sistema de botoes `btn-erp` (primary/dark/ghost/danger + sm/xs/lg/block/icon-only), `pill` (status), `prog/fill`, `sublabel`, `avatar-sm`, `erp-card-body` e `empty-st` com icone/titulo, alinhados ao `erp-styles.css`.
- Tela "Novo atendimento" reconstruida fiel ao fonte `erp-atendimento.jsx`:
  - Cards de tipo (venda balcao, pedido faturado, OS, orcamento), layout 2 colunas com trilho fixo.
  - Picker de cliente e picker de produto em drawer com busca; tabela de itens com qtd/preco/%desc/subtotal; OS com veiculo, servicos (mao de obra) e pecas.
  - Trilho: Totais (Barlow), desconto global %, frete, Pagamento (radios), Atribuicao/Validade & condicoes; acoes (finalizar/Imprimir/Salvar rascunho); modal de sucesso.
  - Ligado as APIs reais: vendas, orcamentos e OS (serviços/peças postados apos abrir a OS).
- Validacao: `tsc` (0), `lint` (apenas aviso de fonte), `build` (ok) e runtime HTTP 200 em `/erp/atendimento` com o sistema visual do design.

## Atualizacao operacional - 2026-05-29 - telas dos modulos fieis ao design

- Reconstrucao da apresentacao das telas dos modulos conforme os JSX de referencia do design (em .design-ref/, gitignored), coordenada por 5 subagentes em paralelo:
  - Produtos/Estoque (ProductCrud, StockManager, InventoryCount), Compras/Vendas (SalesList, PurchaseList, SuppliersCrud), OS/Financeiro (OrdensServicoList, OrdemServicoDetail, FinanceManager, CashFlowView, NotasFiscaisList), Cadastros (CustomersCrud, TeamManager, TaxRulesCrud) e Loja (page + ProductCard).
  - Todas usando o vocabulario do design: `erp-toolbar`/`toolbar-search`/`stat-pills`, `erp-table`/`erp-table-wrap`/`erp-table-foot`/`pagi`, `btn-erp` (+link), `pill`+`.dot`, `kpi`/`.l`/`.v`, `tabs`, `drawer`/`drawer-head`/`drawer-body`/`drawer-foot`, `erp-form`, `empty-st` h4/p, `prog`/`fill`.
- Corrigidos de passagem erros de compilacao pre-existentes (uso de Button/StatusBadge sem import em StockManager, FinanceManager, SuppliersCrud) ao migrar para as classes do design.
- Adicionados helpers de CSS faltantes (`.grow`, `.btn-erp.link`, `.stat-pill`).
- Validacao: `tsc` (0), `lint` (0, salvo aviso de fonte), `build` (ok) e runtime HTTP 200 em todas as 16 rotas do ERP e loja, renderizando o sistema visual do design.

## Atualizacao operacional - 2026-05-30 - integracao fiscal Spedy

- Adicionado o provedor fiscal SPEDY (https://api.spedy.com.br) como integracao real e completa, plugavel na camada de provedor abstrata existente.
- Enum `ProvedorFiscal` += `SPEDY` (migration `add_spedy_provider`).
- Contrato do provedor enriquecido para modo completo: `EmitInput` ganhou `integrationId` e `computed` (tributos por item); `ProviderEmitter` ganhou `regime`; `NormalizedFiscalDocument.destinatario` ganhou `endereco` (logradouro/numero/bairro/cep/cidade/UF/IBGE) preenchido a partir do endereco padrao do cliente. Emissao passa esses dados ao provedor.
- `src/domains/fiscal/providers/spedy-provider.ts`: cliente HTTP (X-Api-Key, base por ambiente producao/sandbox), emit NF-e/NFC-e/NFS-e no modo completo (icms.rate em %, pis/cofins/iss em fracao; Simples via CSOSN, Normal via CST + baseTaxModality 3; ICMS-ST; cidade por IBGE ou nome+UF; destination interna/interestadual; integrationId), polling assincrono ate status final, cancel, carta de correcao (so NF-e) e queryStatus. Mapeamento de status Spedy->StatusNotaFiscal. Registrado em `resolveFiscalProvider`.
- Recepcao e operacao: webhook `POST /api/webhooks/spedy` (localiza nota por providerRef, atualiza status/chave/numero/protocolo/datas, idempotente, sempre 200), sincronizacao manual `POST /api/erp/fiscal/[id]/sincronizar` (fallback de polling via queryStatus), e UI: SPEDY nas listas de provedor (config fiscal + onboarding) com orientacao de X-Api-Key/base automatica/webhook; `saveFiscalConfig` isenta SPEDY da exigencia de baseUrl (exige so o token).
- Documentacao de referencia em `docs/integrations/spedy-api.md`.
- Validacao: `tsc` (0), `lint` (0), `build` (rotas /api/webhooks/spedy e sincronizar incluidas) e smoke do provider com fetch stubado cobrindo NF-e (Lucro Presumido) AUTORIZADA, rejeitada, NFC-e Simples (CSOSN), NFS-e (issRate) e cancelamento — payloads e unidades de aliquota conferidos.

## Atualizacao operacional - 2026-05-30 - codigo de servico LC 116 na NFS-e

- Embutida a lista completa da LC 116/2003 (`src/domains/fiscal/lc116.ts`, ~199 itens, codigo+descricao) com validadores `isValidLc116`/`lc116Description`.
- Schema: `OrdemServicoMaoObra.codigoServicoLc116` (por servico) e `ConfiguracaoFiscal.codigoServicoLc116Padrao` (padrao da empresa). Migration `add_lc116_service_code`.
- Fluxo (a)+(b): cada servico da OS pode ter seu codigo LC 116; no faturamento da OS, a NFS-e usa `codigo do servico ?? padrao da empresa` como `federalServiceCode` (enviado ao provedor, ex.: Spedy).
- `addServico` aceita/valida/salva o codigo; `saveFiscalConfig`/`FiscalConfigSummary` ganharam `codigoServicoLc116Padrao`.
- UI: select de codigo LC 116 no lancamento de servico da OS (com opcao "usar padrao da empresa") e select de codigo padrao na configuracao fiscal.
- Validacao: `tsc` (0), `lint` (0), `build` (ok) e smoke OS->NFS-e: servico com `14.02` saiu como 14.02 e servico sem codigo herdou o padrao `14.01`; NFS-e AUTORIZADA.

## Atualizacao operacional - 2026-05-30 - emissao avulsa de notas (sem venda/OS)

- Para empresas que usam o sistema apenas para emitir notas: emissao avulsa de NF-e, NFC-e e NFS-e sem exigir pedido de venda ou ordem de servico.
- `standalone-emission-use-cases.ts`: `emitProductInvoiceAvulsa` (NF-e/NFC-e — destinatario cadastrado ou avulso; itens de catalogo ou avulsos com NCM/CFOP/origem; finalidade normal/complementar/ajuste/devolucao; baixa de estoque opcional para itens de catalogo) e `emitServiceInvoiceAvulsa` (NFS-e — LC 116 por servico com fallback no padrao da empresa). Reusa o motor `emitFiscalDocument` (tributos automaticos por NCM/regra).
- `document-builder` estendido com `finalidade`/`seguro`/`outrasDespesas`. Itens avulsos persistem `produtoId` nulo (corrigida violacao de FK).
- Rotas `POST /api/erp/fiscal/emitir/produto` e `/servico`; service `getEmissaoFormData` (clientes com endereco, produtos com ficha fiscal, lista LC 116).
- UI: `/erp/fiscal/emitir` (`EmissaoAvulsaWorkspace`) com cards de tipo (NF-e/NFC-e/NFS-e), destinatario cadastrado/avulso, construtor de itens (catalogo + avulso) e servicos (LC 116), opcoes fiscais, baixa de estoque, trilho de totais e modal de resultado; CTA "Emitir nota" em `/erp/fiscal`.
- Validacao: `tsc` (0), `lint` (0), `build` (rotas incluidas) e smoke contra PostgreSQL: NF-e (cliente+catalogo), NF-e (destinatario+item avulsos) e NFS-e (LC 116 17.01) todas AUTORIZADAS.

## Atualizacao operacional - 2026-05-30 - retencoes na NFS-e

- NFS-e passa a suportar retencoes na fonte: ISS retido pelo tomador + retencoes federais (IRRF, PIS, COFINS, CSLL, INSS) por aliquota.
- Contrato: `NormalizedFiscalDocument.retencoes` (tipos `RetencoesFiscais`/`RetencaoTributo`); builder `buildNfseFromOrdemServico` aceita `retencoes`; provider Spedy mapeia para `total` (issWithheld + *Rate/*Amount/*Withheld por tributo, aliquotas em fracao, netAmount).
- Schema `NotaFiscal` += `issRetido`, `valorIrRetido`, `valorPisRetido`, `valorCofinsRetido`, `valorCsllRetido`, `valorInssRetido`, `valorRetidoTotal`, `valorLiquido` (migration `add_nfse_retentions`); emissao persiste esses valores.
- Emissao avulsa de NFS-e (`emitServiceInvoiceAvulsa`) calcula as retencoes a partir da base e das aliquotas; UI `/erp/fiscal/emitir` ganhou card "Retencoes na fonte" (ISS retido + IRRF/INSS/PIS/COFINS/CSLL %) com total retido e liquido a receber.
- Validacao: `tsc` (0), `lint` (0), `build` (ok) e smoke: NFS-e R$10.000 com ISS retido + IRRF 1,5% + PIS 0,65% + COFINS 3% + CSLL 1% -> retido R$615, liquido R$9.385, AUTORIZADA.

## Atualizacao operacional - 2026-05-30 - NFS-e: ISS informado, deducoes, base e descricao maior

- Emissao de NFS-e melhorada: discriminacao do servico agora e textarea grande (ate 2000 caracteres, multilinha) com contador.
- ISS informavel na emissao: campo de aliquota de ISS (%) que sobrepoe a regra tributaria, deducoes (R$) e base de calculo do ISS (valor dos servicos - deducoes), com base e valor do ISS exibidos em tempo real. Motor (`computeItemTaxes`) passou a respeitar `aliquotaIssInformada`/`baseIssInformada` no item.
- Retencoes: base de calculo das retencoes federais informavel (sobrepoe o valor dos servicos); item carrega base/aliquota de ISS distribuidas proporcionalmente entre os servicos.
- Pesquisa de referencia (subagentes com busca web) sobre como NFE.io/Focus/eNotas/PlugNotas/Ambiente Nacional estruturam emissao de NFS-e/NF-e, para guiar a UX.
- Validacao: `tsc` (0), `lint` (0), `build` (ok) e smoke: NFS-e R$10.000 com deducoes R$2.000 e ISS 5% -> base 8.000, ISS 400; IRRF 1,5% sobre base de retencao 8.000 -> 120; AUTORIZADA.

## Atualizacao operacional - 2026-05-30 - NFS-e: natureza do ISS + retencoes/ISS no faturamento de OS

- Pesquisa de referencia (subagente web: NFE.io/Focus/PlugNotas/Bling/Conta Azul/Omie/Ambiente Nacional) confirmou o modelo: discriminacao 2000 chars; base ISS = servico - deducoes - desconto incondicionado; retencoes federais sobre o valor bruto; campos avancados colapsaveis.
- Natureza/exigibilidade do ISS: novo `taxationType` no documento NFS-e (tributado no/fora do municipio, isento, imune, exportacao, nao incidencia, exigibilidade suspensa) mapeado no provider Spedy (`total.taxationType`); seletor na emissao avulsa e no faturamento de OS.
- Helpers compartilhados `src/domains/fiscal/nfse-tax.ts` (`computeRetencoes`, `issPorServico`) reusados pela emissao avulsa e pelo faturamento de OS (sem duplicacao).
- Faturamento de OS (`faturarOrdemServico` + rota + `OrdemServicoDetail`) passou a aceitar alIquota de ISS, deducoes, base de calculo, natureza do ISS e retencoes (ISS retido + IRRF/INSS/PIS/COFINS/CSLL + base de retencao), exibidos quando "Emitir NFS-e" esta marcado.
- Validacao: `tsc` (0), `lint` (0), `build` (ok) e smoke: OS com servico R$5.000, ISS 5% -> R$250; ISS retido + IRRF 1,5% (75) + PIS 0,65% (32,5) -> liquido R$4.892,50, AUTORIZADA.

## Atualizacao operacional - 2026-05-30 - certificado A1 via ERP + teste real Spedy

- Implementado envio do certificado digital A1 (.pfx) pela plataforma ao provedor (Spedy): helper `uploadSpedyCertificate` (descobre o companyId pela chave, POST multipart `CertificateFile`/`Password`, idempotente quando "ja cadastrado"), use-case `uploadFiscalCertificate` (so persiste metadados: nome/validade; nunca o arquivo/senha), rota `POST /api/erp/configuracoes/fiscal/certificado` (multipart) e card "Certificado digital A1" no `FiscalSettingsForm` (somente Spedy).
- Teste real (sandbox) validou o fluxo fiscal ponta a ponta:
  - Payload da NFS-e corrigido (bloco do tomador) — passou na validacao de schema do Ambiente Nacional.
  - Com o certificado vinculado, a assinatura deixou de falhar (E0717 resolvido); o erro evoluiu para SPD005 ("servico de autorizacao indisponivel no ambiente de Homologacao para o municipio de Luis Eduardo Magalhaes") — limitacao da prefeitura emitente, nao do sistema.
  - Upload de certificado pela nossa rota retornou ok (idempotente: "ja cadastrado").
- Empresa de teste reconfigurada como Regime Normal (Lucro Presumido), conforme cadastro real.
- Validacao: `tsc` (0), `lint` (0), `build` (rota incluida).

## Atualizacao operacional - 2026-05-30 - NF-e via Spedy: estado REAL (HTTP 500 nao resolvido)

- CORRECAO DE REGISTRO (importante): commits anteriores afirmaram, de forma incorreta, "NF-e AUTORIZADA" (b92a894) e depois "500 resolvido / rejeicao 760" (b956900). NENHUM dos dois ocorreu. Esta entrada e a fonte da verdade.
- Estado REAL e verificado: o `POST /v1/product-invoices` (modo completo) da Spedy retorna HTTP 500 com corpo vazio, inclusive para o payload MINIMO da propria documentacao (Simples Nacional CSOSN 400, pis/cofins cst 7, payments.method "pix"). A nota nem aparece no painel da Spedy.
- O mesmo CNPJ/chave emite com sucesso (HTTP 200) via `POST /v1/orders` (modo simplificado), e a NFS-e foi assinada (E0717 resolvido). Logo, o problema do 500 e especifico do endpoint de NF-e completo, no lado da Spedy.
- Ajuste de codigo mantido (defensavel pela doc, mas NAO resolveu o 500): `taxes.icms.rate` em fracao (0.18), conforme o exemplo do swagger `SefazInvoiceItemIcmsDto`.
- Encaminhamento: abrir chamado na Spedy com o x-trace-id de um 500 (a API retorna esse header) para que eles verifiquem o erro interno; ou usar `/v1/orders` como caminho alternativo (porem a tributacao passa a ser controlada no backoffice da Spedy, nao no nosso motor).

## Atualizacao operacional - 2026-05-30 - validacao previa de NF-e + mensagens SPD003

- Mensagens de rejeicao agora aparecem no nosso sistema de forma clara: mapeado SPD003 (campo obrigatorio/ausente/fora de ordem) e heuristicas para "logradouro/endereco invalido" e "campo abaixo do tamanho minimo" em fiscal-messages.ts.
- Validacao PREVIA na emissao de NF-e/NFC-e avulsa (antes de enviar a Spedy): NCM obrigatorio com 8 digitos por item; endereco do destinatario com logradouro (>=2), bairro (>=2) e CEP (8 digitos). Espelha as rejeicoes da SEFAZ/Spedy e evita ida desnecessaria ao provedor.
- Verificado (contas de grep resistentes a duplicacao de display): payload valido passa e chega a Spedy; NCM curto/ausente bloqueia com mensagem de NCM; logradouro curto bloqueia com mensagem de endereco.
- Validacao: tsc (0), lint (0), build (ok).
- Observacao de ambiente: o terminal desta sessao esta duplicando/embaralhando a saida (linhas repetidas, null bytes); os resultados foram conferidos por contagem (grep -c) e arquivos, nao pela exibicao direta.

## Atualizacao operacional - 2026-06-09 - modulo SPED Fiscal (EFD ICMS/IPI) liberado por tenant

- Novo modulo SPED Fiscal: gera o arquivo mensal da EFD ICMS/IPI (leiaute 020 / NT 2025.001, vigente 2026) para envio ao contador, com apuracao visual de ICMS/ICMS-ST/IPI (e PIS/COFINS informativo) na tela.
- Gate duplo: liberado POR TENANT pelo dono do SaaS (`Tenant.spedFiscalHabilitado`, toggle em `/admin/clientes/{id}` + `PUT /api/admin/clientes/{id}/sped-fiscal`, auditado) e por perfil via novo modulo RBAC `sped-fiscal` (incluido no perfil padrao FISCAL; admins ja recebem por `TODOS_MODULOS`). Item de menu "SPED Fiscal" so aparece com o tenant habilitado (ErpShell + `ErpShellContext.spedFiscalHabilitado`). Para perfis FISCAL de tenants criados antes desta data, conceder o modulo em /admin → Perfis.
- Gerador puro em `src/domains/fiscal/sped/` (writer.ts, types.ts, gerador.ts, dados.ts): blocos 0, B, C, D, E, G, H, K, 1 e 9; saidas NF-e/NFC-e AUTORIZADAS e CANCELADAS (C100/C190; canceladas so identificacao), entradas CONFERIDAS/PROCESSADAS com C170 (credito "sob o enfoque do declarante": so escritura credito quando `recuperavel`, senao CST 90/60 zerado), E110/E116 (ICMS), E200/E210 (ST por UF), E500/E510/E520 (IPI), bloco H de inventario FINALIZADO no periodo, 0150 de fornecedor enriquecido pelo XML original da entrada. Saldo credor anterior (ICMS/IPI) transportado automaticamente do arquivo do mes anterior.
- Reforma tributaria: leiaute versionado por ano (`resolveVersaoLeiaute`, 020 em 2026); CBS/IBS/IS nao escriturados nem somados aos totais (NT 2025.001), com nota informativa na tela. Quando sair leiaute com registros de IBS/CBS, basta acrescentar o COD_VER e os builders.
- Modelos novos: `SpedConfiguracao` (perfil A/B/C, IND_ATIV, contador 0100, cod. receita/dia vencimento E116) e `SpedArquivo` (1 por competencia; conteudo .txt + resumo JSON + avisos; status GERADO/ENVIADO_CONTADOR). Migration `20260610005932_sped_fiscal_modulo` aplicada no banco de teste.
- APIs `/api/erp/sped-fiscal` (GET lista, POST gerar), `/configuracao` (GET/PUT), `/{id}` (DELETE admin), `/{id}/download` (.txt em ISO-8859-1), `/{id}/enviado` (POST). Todas validam sessao + modulo + gate do tenant + escopo tenant/empresa; geracao/exclusao/envio auditados.
- Telas: `/erp/sped-fiscal` (KPIs, gerar competencia, lista com download/marcar enviado/excluir admin), `/erp/sped-fiscal/{id}` (apuracao E110 visual, documentos, ST por UF, IPI, C190 por CFOP/CST, registros do arquivo, avisos, nota da reforma) e `/erp/sped-fiscal/configuracao` (perfil do arquivo, contador, guia ICMS).
- Validacao: `tsc` (0), `build` (ok, 3 rotas novas); `scripts/sped-validar.ts` valida estrutura (n. de campos por registro do leiaute 020, x990/9900/9990/9999) com dados reais ou fixture sintetica — estrutura OK e apuracao conferida (debitos 72,00 / creditos 120,00 / saldo credor 48,00 / ST 30,50 / IPI 20,00).
- Pendencias conhecidas (avisadas na geracao): E250 (guias ST por UF) e bloco K detalhado (K200) nao gerados; empresas Simples/MEI recebem alerta de obrigatoriedade; PVA exige IE/municipio IBGE/contador preenchidos.

## Atualizacao operacional - 2026-06-09 - SPED por XML avulso + auditoria da apuracao por IA

- SPED Fiscal agora funciona tambem SO com XMLs (caso "gerador de SPED por XML" do mercado): novo modelo `SpedXmlDocumento` + card "XMLs avulsos" em /erp/sped-fiscal para importar lotes de XML de NF-e/NFC-e (saida quando o emitente e a propria empresa; entrada quando e terceiro) e eventos de cancelamento (110111 — inclusive sem a nota, criando stub cancelado a partir da chave). Dedupe por chave de acesso: notas ja emitidas/importadas pelo ERP prevalecem.
- Entradas por XML: finalidade e creditos INFERIDOS por heuristica reusando `sugerirFinalidadeEntrada` + `creditoPorFinalidade` (CFOP espelhado por `resolveCfopEntrada`), com aviso para revisao do contador. Parser completo em `src/domains/fiscal/sped/xml-avulso.ts` (impostos por item, participantes com endereco/IE, duplicatas).
- Auditoria por IA (OpenRouter ja integrado ao ERP): botao "Analisar com IA" na tela da apuracao envia o RESUMO (nunca gera o arquivo) e devolve parecer + inconsistencias (CST x CFOP x aliquota, creditos x regime, ST) + checklist pre-envio. Persistida em `SpedArquivo.analiseIa` (invalidada ao regerar), auditada, respeitando gates `spedFiscalHabilitado` + `iaHabilitada` + config de IA da empresa.
- APIs novas: `/api/erp/sped-fiscal/xml` (GET/POST), `/xml/{id}` (DELETE), `/{id}/analise-ia` (POST). Migration `sped-xml-avulso-e-analise-ia` aplicada no banco de teste.
- Validacao: `tsc` (0), `build` (ok); `scripts/sped-validar.ts` ganhou smoke do parser XML (NF-e completa, cancelamento, dados da chave) — tudo OK, estrutura do arquivo segue valida.

## Atualizacao operacional - 2026-06-09 - fix: service worker quebrava chunks em dev

- Corrigido erro "Cannot read properties of undefined (reading 'call')" (webpack.js) que aparecia ao abrir paginas novas (ex.: /erp/sped-fiscal) em desenvolvimento: o sw.js fazia cache-first de /_next/static/, mas em DEV esses arquivos nao tem hash imutavel e mudam a cada rebuild — o SW servia chunk velho e o grafo de modulos quebrava.
- sw.js v3: nao intercepta NADA em localhost (dev passa direto pela rede); bump do cache para "jrbrasil-gastos-v3" forca a limpeza dos caches antigos na ativacao. Producao continua com cache-first de assets imutaveis.

## Atualizacao operacional - 2026-06-09 - finalidade POR NOTA nos XMLs avulsos do SPED

- O usuario agora define a finalidade de entrada (Revenda / Uso e consumo / Imobilizado / Industrializacao) POR NOTA no card "XMLs avulsos" (seletor na linha; "Automatica" volta ao comportamento padrao). Precedencia na geracao: MANUAL (nota "*" ou por item) -> regra De/Para (/erp/regras-finalidade, casando NCM/CFOP/fornecedor pelo CNPJ do XML) -> heuristica.
- Persistencia em `SpedXmlDocumento.finalidadesItens` (Json; chave "*" = nota inteira; migration `sped_xml_finalidades_manuais`). APIs: GET/PUT `/api/erp/sped-fiscal/xml/{id}` (detalhe com finalidade efetiva + origem + credito por item; PUT `{finalidade}` aplica a nota). Auditado (`sped.definir_finalidades_xml`).
- Aviso da geracao agora discrimina contagens (definidos por voce / por regra / inferidos) e so alerta quando ha item inferido por heuristica.
- Validacao: `tsc` (0); geracao em memoria com os 41 XMLs reais da competencia 05/2026 manteve a apuracao (ICMS a recolher 9.993,16) e os avisos novos por contagem.

## Atualizacao operacional - 2026-06-09 - validacao cruzada com SPED de outro sistema

- Comparado nosso arquivo (competencia 05/2026, Valleteclab) com docs/sped_fiscal_15130181000148_20260609054619.txt (gerado por sistema de mercado): DEBITOS IDENTICOS ao centavo (30.833,29); estrutura equivalente (0000 leiaute 020, blocos, E110/E116). Diferenca de creditos (20.840,13 vs 15.112,30) e 100% de CLASSIFICACAO de finalidade: o contador tratou compras de material de construcao/insumos como uso-consumo/servico (CFOP 1128/CST 090, sem credito) e nossa heuristica assumiu revenda — resolvido pelo seletor de finalidade por nota.
- Ajuste no gerador a partir da comparacao: C170/C190 de entrada agora preservam o DIGITO DE ORIGEM e o CST original do XML (ex.: 400, 220, 090) como o sistema de referencia, em vez de forcar origem 0; valores zerados continuam decidindo o credito.
- Diferencas opcionais do sistema de referencia (nao geradas por nos, validas): 0400/0450/0500, C110, K010/K100/K200 e H005 mensal. Avisos ja orientam o caso do bloco K.

## Atualizacao operacional - 2026-06-10 - SPED: limpeza de XMLs por competencia

- UX do card "XMLs avulsos": filtro por competencia + botao "Remover todos da competencia" (DELETE /api/erp/sped-fiscal/xml?ano=&mes=, auditado como sped.limpar_xmls_competencia). Texto do card agora explica o vinculo XML->competencia (excluir o arquivo SPED nao apaga os XMLs; regerar a competencia substitui o arquivo).

## Atualizacao operacional - 2026-06-10 - relatorio Livro de Entradas (Acompanhamento de Entradas)

- Nova aba "Livro de entradas" em /erp/relatorios: espelho do Livro Registro de Entradas (modelo P1) que a contabilidade entrega — notas agrupadas por CFOP de entrada com Valor Contabil / Base de Calculo / Aliquota / Imposto Creditado / Isentas / Outras, subtotais por CFOP, total geral, filtro mes/ano, CSV e impressao.
- Fonte de dados: a MESMA carga do SPED (carregarSpedInput — entradas do ERP + XMLs avulsos, creditos pela precedencia manual -> De/Para -> heuristica), garantindo que o relatorio bate com o arquivo EFD. Coluna "Origem" indica ERP ou XML. CST 40/41/30 classificados em Isentas/Nao Tributadas (mais correto que o relatorio da contabilidade de referencia, que usa Outras).
- SpedParticipante ganhou campo uf (alimenta o relatorio; nao altera o 0150). Servico em src/lib/services/livro-entradas.ts + rota CSV /api/erp/relatorios/livro-entradas/csv.
- Validacao: tsc (0); conferido contra docs/Entradas.pdf (estrutura/colunas) e contra os dados atuais do banco de teste.

## Atualizacao operacional - 2026-06-10 - ICMS Antecipacao Parcial (BA) no SPED e relatorios

- Calculo automatico da antecipacao parcial: (aliquota interna da UF da empresa - aliquota interestadual) x valor das ENTRADAS INTERESTADUAIS para REVENDA sem ST (aliquotas do baseline nacional; usa a destacada no XML quando houver). Confirmado contra o PDF da contabilidade: 14.250,00 x 8,5% = 1.211,25.
- Escrituracao na EFD (orientacao SEFAZ-BA): E111 credito (BA020002, conta-corrente fiscal) + E111 debito especial (BA050004) + E116 com COD_OR 005 e receita 2175 (DAE, venc. dia 25 do mes seguinte); E110 recebe VL_AJ_CREDITOS e DEB_ESP. Codigos padrao embutidos para BA; demais UFs configuram em SPED -> Configuracoes (novos campos em SpedConfiguracao; migration sped_antecipacao_parcial). Sem codigos configurados, o valor fica so informativo com aviso.
- Visual: card "ICMS Antecipacao Parcial" na apuracao do SPED (por nota, escriturada/da-guia) e coluna "ICMS Antecipacao" no Livro de Entradas (tela + CSV), como o relatorio da contabilidade (coluna ICMSA).
- Validacao: tsc (0); fixture sintetica gera E111x2 + E116 (entrada 2102 de 1.000 -> antecip 85,00; saldo credor 48+85=133) e estrutura do arquivo segue OK; dados reais atuais sem compras interestaduais -> antecipacao 0 (esperado).

## Atualizacao operacional - 2026-06-10 - credito de ICMS de fornecedor do Simples (LC 123, art. 23)

- O sistema agora LE o credito de ICMS permitido por fornecedores do Simples Nacional (notas sem destaque nos itens): primeiro os campos estruturados do XML (ICMSSN101/900: pCredSN/vCredICMSSN, inclusive no fluxo de entradas via dadosOriginais); sem eles, extrai o valor do TEXTO das informacoes complementares (infCpl) e rateia pelos itens, com aviso para confirmacao.
- Escrituracao conforme orientacao SEFAZ-SP (RC 26918/2022): o credito vai nos proprios C170/C190 da entrada com CST 90 sob o enfoque do declarante (base = valor da operacao, aliquota = pCredSN, valor = vCredICMSSN), fluindo naturalmente para os creditos do E110 — sem codigo de ajuste por UF. Gate: finalidade creditavel (revenda/industrializacao) x regime normal; mercadoria com ST nao credita.
- Resumo do SPED ganhou "Credito ICMS do Simples (LC 123)" (linha em Outros tributos); avisos por nota indicam a origem (estruturado ou texto rateado). Livro de Entradas reflete automaticamente (mesma carga).
- Validacao: tsc (0); smoke do parser cobre ICMSSN101 (pCredSN 2,80 / vCredICMSSN 14,00) e a extracao do credito do texto do infCpl; estrutura do arquivo OK.

## Atualizacao operacional - 2026-06-10 - credito do Simples no fluxo de ENTRADAS (manual + ACBr)

- O parser oficial das entradas (nfe-server-parser, usado por /erp/entradas-fiscais/nova e pela importacao das "notas recebidas" via ACBr — ambos convergem em importNfeXml) agora le: pCredSN/vCredICMSSN por item (ICMSSN101/900) e as informacoes complementares (infAdic/infCpl), com extracao do credito mencionado so no texto (rateado pelos itens quando nenhum item traz os campos estruturados; helper compartilhado extrairCreditoSimplesDoTexto).
- Novos campos (migration entrada_credito_simples_infcpl): EntradaFiscal.informacoesComplementares; EntradaFiscalItemImposto.aliquotaCredSn/valorCredSn. Importacao persiste; SPED le das colunas novas (fallback dadosOriginais p/ entradas antigas).
- Conferencia (/erp/entradas-fiscais/nova): banner "Credito de ICMS do Simples Nacional nesta nota: R$ X" + exibicao do infCpl; resumo de impostos por item mostra "Cred. Simples R$ X (Y%)".
- Validacao: tsc (0), smoke do parser OK. Entradas ja importadas antes da mudanca: reimportar o XML para popular os campos (ou o SPED le do dadosOriginais quando estruturado).

## Atualizacao operacional - 2026-06-10 - NF 431 (VERTO): credito do Simples visivel ja no upload + backfill

- Diagnostico da NF 431 (VERTO BRASIL, Simples): o XML traz o credito nos DOIS lugares (ICMSSN101 pCredSN 3,37 / vCredICMSSN 1.149,98 e no texto do infCpl); a importacao ja persistia os campos novos, mas a RESPOSTA do POST /entradas-fiscais/xml nao incluia impostos/infCpl — o banner so aparecia ao reabrir a conferencia. Corrigido: importNfeXml devolve infCpl + impostos por item (com credSn), e o wizard mostra o credito imediatamente apos o upload.
- Novo scripts/backfill-credito-simples.ts: rele o XML original das importacoes existentes e preenche EntradaFiscal.informacoesComplementares + aliquotaCredSn/valorCredSn nas entradas antigas (idempotente). Executado no banco de teste: 8 entradas com infCpl preenchido; NF 431 com credito 1.149,98 (3,37%) confirmado no banco.

## Atualizacao operacional - 2026-06-10 - imobilizado nao credita ICMS integral na entrada (CIAP)

- Correcao de tratamento fiscal: finalidade IMOBILIZADO marcava o ICMS como recuperavel integral na entrada, superestimando creditos na apuracao e no SPED. O direito existe, mas a apropriacao e em 48 parcelas mensais via CIAP (LC 87/96 art. 20 par. 5 — bloco G da EFD, que ainda nao geramos). Agora IMOBILIZADO retorna recuperavel=false com observacao orientando o controle do CIAP com o contador; PIS/COFINS de ativo idem (Lei 10.833 art. 3 par. 14).
- INDUSTRIALIZACAO segue creditando integral (insumo), como REVENDA. Vale para conferencia de entradas, apuracao gerencial e geracao do SPED (todos usam creditoPorFinalidade).

## Atualizacao operacional - 2026-06-10 - blocos G (CIAP) e K (estoque) no SPED

- BLOCO G completo: novo modelo CiapBem (migration sped_ciap_bloco_g_k) com criacao AUTOMATICA ao processar entrada com finalidade IMOBILIZADO (ICMS destacado ou credito do Simples) + cadastro manual em /erp/sped-fiscal/ciap (listar, cadastrar, baixar, excluir; auditado). Gerador emite 0300/0305 (cadastro do bem) + 0500/0600 (conta/centro de custo genericos) + G110 (saldo inicial, soma das parcelas, fator VL_TRIB_EXP/VL_TOTAL com 8 decimais, ICMS_APROP) + G125 (IM no mes da imobilizacao com G130/G140 do documento; SI nos demais) e credito mensal no E111/E110 com codigo de ajuste da tabela 5.1.1 da UF (configuravel; sem ele, gera o bloco e avisa que o credito ficou fora). Parcela = total/48 x fator de saidas tributadas (inclui ST do substituto e exportacao 7xxx); apropriacao derivada dos meses decorridos (idempotente); baixa encerra com aviso (G125 BA com o contador).
- BLOCO K (estoque): flag gerarBlocoK na configuracao gera K001=0 + K010 modo 2 (escrituracao restrita ao saldo) + K100 + K200 a partir do EstoqueSaldo agregado por produto (itens no 0200), com aviso de que o saldo informado e o ATUAL.
- UI: pagina /erp/sped-fiscal/ciap, botao CIAP na tela principal, card CIAP na apuracao (fator, parcelas por bem, escriturado ou nao), campos novos na configuracao (codAjusteCreditoCiap, bloco K).
- Estrutura validada: fixture com 2 bens (IM novo + SI antigo) e estoque K200x2 — 123 linhas, todos os contadores e larguras de campos do leiaute 020 conferidos (0300:7, 0305:4, 0500:7, 0600:4, G110:10, G125:10, G130:9, G140:9, K010:2, K100:3, K200:6); tsc e build ok.
- Blocos restantes do leiaute NAO gerados (sem dado no ERP, documentado): C101/C105 (DIFAL EC 87 consumidor final), D100/D190 (CT-e de frete tomado), 1601 (instrumentos de pagamento — cartao/PIX), B com movimento (ISS-DF). Avaliar conforme necessidade dos clientes.

## Atualizacao operacional - 2026-07-03 - formacao de precos a vista/a prazo e vinculo por codigo do fornecedor

- PRECOS: Produto ganhou preco a prazo (`precoVendaPrazo`; `precoVenda` segue sendo o A VISTA usado por PDV/vendas) e margens memorizadas (`margemVistaPercentual`/`margemPrazoPercentual`). Empresa ganhou margens padrao (`margemPadraoVistaPct`/`margemPadraoPrazoPct`, editaveis em Configuracoes) que sugerem os precos automaticamente (custo x (1 + margem/100)) no cadastro de produto e na importacao de XML. Migration `20260703160000_precos_vista_prazo` (PENDENTE de aplicar com `prisma migrate deploy`).
- CADASTRO DE PRODUTO: aba Precos com margem a vista %, preco a vista, margem a prazo %, preco a prazo; digitar a margem calcula o preco a partir do custo, mudar o custo recalcula os precos com margem definida; produto novo ja nasce com as margens padrao da empresa. Informar fornecedor + codigo no fornecedor (aba Compras) agora grava o vinculo `ProdutoFornecedor` quando o fornecedor ja existe no cadastro.
- IMPORTACAO XML (conferencia): bloco "novo SKU" com margem/preco a vista e a prazo (sugeridos pelas margens padrao; itens sem vinculo ja chegam com precos preenchidos), persistidos em `EntradaFiscalItem.precoVendaPrazoDefinido`.
- CODIGO INTERNO: produto criado pela entrada fiscal agora recebe SKU interno gerado (`PRD-NNNNNN`) em vez do cProd do fornecedor; o codigo do fornecedor fica em `codigoOriginal` e no vinculo `ProdutoFornecedor` (ja gravado no vinculo manual e no processamento), que vincula automaticamente as proximas importacoes do mesmo fornecedor (matchProduct por fornecedor+codigo ja existia). O processamento reusa produto ja vinculado ao fornecedor+codigo antes de criar (evita duplicar entre notas).
- Validacao: `prisma generate`, `tsc --noEmit` e `next lint` ok.

## Atualizacao operacional - 2026-07-10 - CNPJ alfanumerico

- NUCLEO: validacao oficial do CNPJ alfanumerico consolidada em `src/lib/fiscal/documento.ts`, com normalizacao em maiusculas, formato `[A-Z0-9]{12}[0-9]{2}` e calculo dos DVs por ASCII menos 48. Vetor oficial `12.ABC.345/01DE-35` coberto por teste automatizado.
- CADASTROS: empresa, onboarding fiscal, cadastro publico do Emissor, clientes, fornecedores, loja, PDV, caixa, assistente e lookup passaram a preservar letras e validar o documento canonico sem mascara.
- DFE: chave NF-e/NFC-e de 44 caracteres agora preserva o CNPJ alfanumerico e calcula o DV pelo valor ASCII; XML direto SEFAZ, referencias, distribuicao, eventos, consulta, cancelamento, CC-e e inutilizacao foram adaptados.
- DANFE/NFC-e: parser e URLs preservam chaves alfanumericas; codigo de barras passou de Code-128C puro para alternancia Code-128C/Code-128A conforme a NT Conjunta DFe 2025.001.
- NFS-E/SPED/FINANCEIRO: campos CNPJ da DPS/NFS-e, importacao XML, participantes SPED, chaves DFe, Pix CNPJ, bancos, Asaas e bureau passaram a usar normalizacao alfanumerica.
- SCHEMAS: adicionado o pacote oficial `PL_010d_v1.02` da NT 2026.004 v1.01 em `docs/xsd-nt2026004/`.
- BANCO DE TESTES: conexao local confirmada no PostgreSQL Railway; 12 migrations pendentes foram aplicadas com sucesso por `prisma migrate deploy`; campos de CNPJ/documento permanecem `TEXT`, sem migration adicional necessaria para armazenar letras.
- VALIDACAO: `npm run test:cnpj`, `npx tsc --noEmit`, `npm run lint`, build Next.js standalone e NF-e assinada validada contra `docs/xsd-nt2026004/NFe/nfe_v4.00.xsd` (`XSD_NT2026004_VALIDO`).

## Atualizacao operacional - 2026-07-03 - vendedor escolhe o preco na venda (a vista / a prazo / manual)

- VENDA (Atendimento e PDV): o vendedor escolhe o preco de cada item — tabela A VISTA (padrao), tabela A PRAZO ou preco MANUAL negociado. Atendimento: preco unitario editavel na linha + seletor de tabela; PDV: botao "R$" abre modal (a vista / a prazo / manual). Quando a forma de pagamento e a prazo (boleto/faturado/crediario), o sistema SUGERE aplicar o preco a prazo com um clique — nunca troca sozinho.
- CONTROLE COMERCIAL (server-side): novo guard `autorizarPrecosVenda` (price-guard.ts) — preco manual abaixo da tabela escolhida vira DESCONTO IMPLICITO e soma na regra `descontoSemAutorizacaoPct` (senha de admin acima do limite); preco abaixo do PRECO MINIMO do produto sempre exige senha; acima da tabela e livre. Fecha a brecha em que o servidor aceitava qualquer preco do cliente sem revalidar. Aplicado em createSale, editConfirmedSale e pdvCheckout (que agora repassa a senhaAdmin ao checkoutSale).
- AUDITORIA: `PedidoVendaItem.tipoPreco` (VISTA/PRAZO/MANUAL) gravado por item — migration `20260703200000_pedido_item_tipo_preco` (PENDENTE de aplicar). Logs DESCONTO_AUTORIZADO/PDV_DESCONTO_AUTORIZADO agora incluem desconto implicito e itens abaixo do minimo. Edicao de venda confirmada preserva o tipoPreco.
- Conversao de orcamento aprovado em pedido nao passa pelo guard (preco negociado do orcamento e mantido). Loja virtual usa preco do servidor (sem impacto).
- Validacao: `prisma generate`, `tsc --noEmit` e `next lint` ok.

## Atualizacao operacional - 2026-07-03 - envio de orcamentos, boletos e notas fiscais ao cliente (e-mail + WhatsApp)

- WHATSAPP: reaproveitada a integracao Z-API existente (ConfiguracaoWhatsapp). Novo `sendWhatsappDocument` no zapi-client (send-document/{ext} com PDF em base64 — sem URL publica). Decisao registrada: Z-API e provedor NAO OFICIAL (risco de banimento em alta em 2026); a arquitetura isola o provedor (enum ProvedorWhatsapp) para futura migracao a Meta Cloud API se o volume crescer.
- E-MAIL: infraestrutura criada do zero — model `ConfiguracaoEmail` (SMTP por empresa, senha criptografada via secret-crypto; migration `20260703220000_configuracao_email`, PENDENTE de aplicar), lib `nodemailer` (nova dependencia), cliente `src/lib/email/smtp-client.ts` (getEmailRuntime/saveEmailConfig/sendEmail), tela Configuracoes -> E-mail (EmailSettings + rota /api/erp/configuracoes/email, POST restrito a admin) e item no menu.
- ENVIO: `src/domains/comms/application/document-send-use-cases.ts` — enviarOrcamento (WhatsApp: mensagem formatada com itens/total/validade; e-mail: HTML com tabela), enviarBoleto (PDF do Sicoob anexado + linha digitavel copia-e-cola; tolera sandbox sem PDF) e enviarNotaFiscal (DANFE PDF + XML anexados; so notas AUTORIZADAS; destinatario cai para destinatarioEmail da NF). Destinatario padrao = contato PRINCIPAL do cliente (ClienteContato), sobreponivel na tela. Cada envio auditado (acao ENVIO_CLIENTE) com resultado por canal.
- ROTAS: POST /api/erp/orcamentos/[id]/enviar, /api/erp/financeiro/contas-receber/[id]/boleto/enviar, /api/erp/fiscal/[id]/enviar.
- UI: modal compartilhado `EnviarDocumentoModal` (escolha de canais, override de destinatario, resultado por canal) + botoes "Enviar" em QuotesList, FinanceManager (aba receber, boleto emitido) e NotaFiscalRowActions (usado tambem no detalhe da venda).
- Validacao: `prisma generate`, `tsc --noEmit` e `next lint` ok.

## Atualizacao operacional - 2026-07-03 - provedor Zernio (API oficial Meta/WABA) no WhatsApp

- PROVEDOR PLUGAVEL: ConfiguracaoWhatsapp.provedor agora aceita ZAPI (nao oficial, atual) ou ZERNIO (camada sobre a API OFICIAL da Meta/WABA — docs.zernio.com). Escolha na tela Configuracoes -> WhatsApp; campos condicionais por provedor. Migration `20260703230000_whatsapp_provedor_zernio` (PENDENTE) adiciona o valor do enum + zernioAccountId/zernioTemplateNome/zernioTemplateIdioma (a API key sk_... reusa tokenCripto).
- ARQUITETURA: novo `src/lib/whatsapp/whatsapp-service.ts` (getWhatsappRuntime/saveWhatsappConfig/sendWhatsappText/sendWhatsappDocument — dispatcher por provedor); `zapi-client.ts` virou transporte puro Z-API (sendZapiText/sendZapiDocument); novo `zernio-client.ts` (abrir conversa com TEMPLATE via POST /inbox/conversations, mensagem livre/PDF multipart via POST /inbox/conversations/{id}/messages, listagem de contas e templates). Call sites (agente, gastos, envio de documentos, rota de config) importam do service.
- REGRA DA META (respeitada, nao burlada): conversa iniciada pela empresa exige TEMPLATE aprovado — o texto do ERP vai como parametro {{1}} do template (sanitizado: sem quebras de linha, limite de tamanho); o PDF e tentado na conversa em seguida e, fora da janela de 24h, o envio retorna `aviso` (o cliente recebeu as informacoes; o PDF pode ser reenviado quando ele responder). O modal de envio exibe o aviso.
- SETUP: rota GET /api/erp/configuracoes/whatsapp/zernio lista contas WhatsApp conectadas e templates aprovados da WABA (usa a key salva) — a tela preenche selects sem digitacao manual.
- LIMITES v1: o AGENTE de atendimento (webhook de recebimento) continua funcionando apenas com Z-API; webhook de recebimento da Zernio e evolucao futura. Requisitos para usar ZERNIO: conta Zernio + WABA conectada + template UTILITY aprovado com corpo {{1}}.
- Validacao: `prisma generate`, `tsc --noEmit` e `next lint` ok.

## Atualizacao operacional - 2026-07-25 - Kokoro TTS

- Auditada a VPS de producao do ERP: 4 vCPU, 15 GiB de RAM, 153 GiB livres e carga baixa no momento da verificacao.
- Criada stack Docker Swarm separada para o Kokoro FastAPI CPU-only, sem porta publica e ligada somente a rede privada `erp_erp_internal`.
- Fixada a imagem `ghcr.io/remsky/kokoro-fastapi-cpu:v0.2.4`, com uma replica, limite de 1,5 vCPU e 3 GiB de RAM.
- Stack `kokoro` implantada na VPS com o servico `kokoro_api` em estado 1/1.
- Endpoint interno validado: `http://kokoro_api:8880/v1/audio/speech`; voz PT-BR inicial: `pf_dora`.
- Teste real gerou MP3 de 64 KB em 6,48 segundos; consumo ocioso apos o teste ficou em aproximadamente 1,2 GiB.
- Confirmado que a porta 8880 nao esta publicada e que o ERP continuou respondendo HTTP 200.
- Integracao do endpoint TTS com as respostas do assistente web fica como evolucao futura.

## Atualizacao operacional - 2026-07-25 - voz do assistente no Telegram

- Respostas livres do agente no Telegram agora mantem o texto e enviam em seguida um MP3 narrado pelo Kokoro com a voz PT-BR `pf_dora`.
- Adicionado cliente TTS com limpeza de markdown, URLs e emojis, limite configuravel de 1.200 caracteres, timeout de 60 segundos e validacao do tipo/tamanho do audio.
- Adicionado envio multipart pelo metodo oficial `sendVoice` da Bot API do Telegram.
- Falhas no Kokoro ou no envio do audio sao registradas, mas nunca interrompem a resposta textual nem as acoes do agente.
- Menus guiados, senhas, mensagens de erro e documentos continuam somente em texto; a voz e aplicada a resposta final do assistente.
- Variaveis `KOKORO_TTS_*` documentadas em `.env.example` e configuradas na stack do ERP com endpoint apenas interno.
- Validacao: TypeScript e lint aprovados; build Docker de producao compilou 190 paginas; rollout do ERP concluido sem indisponibilidade e `https://erp.sisgov.app.br` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-25 - transcricao de voz no Telegram

- Criada stack isolada `whisper` com `onerahmet/openai-whisper-asr-webservice:v1.9.1`, motor `faster_whisper`, modelo multilingue `base` e execucao CPU-only.
- O servico nao publica portas, compartilha somente a rede privada do ERP e tem limite de 1,5 vCPU/3 GiB de RAM.
- Mensagens de voz privadas do Telegram sao baixadas pelo Bot API, limitadas a 60 segundos/6 MB, transcritas em PT-BR e processadas pelo mesmo agente e escopo tenant/empresa do texto.
- O usuario recebe a transcricao reconhecida antes do processamento; falhas retornam aviso claro sem executar acoes do agente.
- Senha de certificado A1 continua obrigatoriamente digitada e nunca e aceita por audio.
- Fluxo completo: voz Telegram -> Faster-Whisper -> agente -> resposta textual -> Kokoro -> voz Telegram.
- Validacao real: um MP3 de 8,64 segundos foi transcrito em portugues com HTTP 200 em 3,28 segundos.
- Deploy concluido: `whisper_api`, `kokoro_api` e ERP ativos; nova configuracao carregada no container e `https://erp.sisgov.app.br` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-25 - estabilidade da voz no Telegram

- Updates repetidos pelo Telegram passam a ser deduplicados por `update_id` durante 30 minutos.
- A geracao de voz deixou de bloquear a resposta HTTP do webhook e passou a uma fila unica por processo, evitando geracoes concorrentes e duplicacao por reentrega.
- O limite do Kokoro foi elevado de 1,5 para 2 vCPU; a memoria permanece limitada a 3 GiB e a API continua restrita a rede privada.
- Validacao: TypeScript, lint e stack aprovados; imagem de producao `ba2497c692fb` implantada, servicos em `1/1` e ERP respondendo HTTP 200.

## Atualizacao operacional - 2026-07-25 - experiencia multimodal no Telegram

- Mensagem de voz passa a receber resposta prioritariamente em voz, sem mensagens extras de "transcrevendo", transcricao reconhecida e resposta textual duplicada.
- Mensagem digitada recebe resposta em texto, sem audio automatico.
- Valores, links, documentos, codigos, certificados, rascunhos e respostas que usam ferramentas continuam visiveis em texto e tambem podem ser narrados quando a entrada foi por voz.
- Se a geracao ou o envio do audio falhar em uma conversa por voz, a resposta e enviada automaticamente em texto.
- O status nativo `sendChatAction` informa digitacao, gravacao e envio de voz sem poluir o historico.
- Validacao: TypeScript e lint aprovados; imagem de producao `264053b4f53c` implantada, servicos em `1/1` e ERP respondendo HTTP 200.
- Listas informativas e mencoes genericas a recursos do ERP, como Pix ou boletos, nao exigem mais uma copia textual; texto permanece obrigatorio quando uma ferramenta foi executada, existe rascunho, valor, link ou bloco de codigo.
- Validacao do ajuste: imagem de producao `2740300bb9c9` implantada, ERP/Kokoro/Whisper em `1/1` e endpoint publico respondendo HTTP 200.

## Atualizacao operacional - 2026-07-25 - identidade institucional do agente

- O nome publico passa a ser `Assistente <nome da empresa>`, respeitando o contexto multiempresa.
- Ao se apresentar, o agente informa que e o assistente virtual do sistema da empresa e que foi desenvolvido pela Valleteclab.
- Provedores e modelos de IA sao tratados como tecnologia utilizada, nunca como criadores do agente ou do sistema.
- A identidade vale para web, Telegram e WhatsApp porque foi aplicada no prompt central do runtime.
- Validacao: TypeScript e lint aprovados; imagem de producao `b92cd7e2880f` implantada, servicos em `1/1` e ERP respondendo HTTP 200.

## Atualizacao operacional - 2026-07-25 - sessoes e memorias do agente

- `ConversaAgente` passa a ter estado `ATIVA/ENCERRADA`, data, motivo e resumo seguro de encerramento.
- Telegram e WhatsApp encerram automaticamente a sessao apos 4 horas de inatividade; `/finalizar`, `finalizar conversa`, `/nova` e `nova conversa` encerram explicitamente.
- O chat web ganhou o botao `Nova conversa` e tambem aceita os comandos textuais de encerramento.
- O contexto foi corrigido para usar as 20 mensagens mais recentes, em ordem cronologica; o historico completo continua persistido para auditoria.
- Memorias permanentes sao isoladas por tenant/empresa e so nascem por comando explicito de GESTOR: `lembre que ...`.
- Gestores podem usar `listar memorias`, `esqueca <numero>` e `esqueca tudo`; remocoes sao logicas e auditadas.
- Senhas, tokens, certificados, chaves privadas, CVV e outros segredos sao recusados pela memoria.
- Memorias autorizadas entram no prompt de gestor/vendedor como orientacao e nunca substituem dados operacionais consultados por ferramentas.
- Validacao: Prisma, TypeScript, lint e build de producao aprovados; os dois avisos de lint preexistentes permanecem sem relacao com esta entrega.
- Backup anterior a migracao salvo em `/root/backups/erp-before-agent-sessions-20260725.dump` (18 MiB).
- Migracao `20260725193000_agente_sessoes_memorias` aplicada; imagem `b2c5a8ab999d` implantada, ERP/PostgreSQL/Kokoro/Whisper em `1/1` e endpoint publico de saude respondendo HTTP 200.

## Atualizacao operacional - 2026-07-25 - voz no WhatsApp

- O webhook da Z-API passa a aceitar o payload oficial `audio` (`audioUrl`, `mimeType`, `seconds`) e encaminha a midia para `processWhatsappMessage`.
- Mensagens sao deduplicadas por `instanceId/messageId` durante 30 minutos; grupos, canais e mensagens da propria conta sao ignorados.
- Antes de baixar a midia, o telefone e a empresa sao resolvidos e o `instanceId` recebido precisa coincidir com a configuracao Z-API da empresa.
- O download aceita somente HTTPS publico, bloqueia enderecos privados, limita redirecionamentos, tempo e 6 MB e nao persiste o arquivo.
- Fluxo completo: audio WhatsApp -> Faster-Whisper -> agente -> Kokoro -> `send-audio` da Z-API em base64.
- A mesma politica multimodal do Telegram foi centralizada: resposta comum em voz; dados operacionais tambem em texto; falha de audio faz fallback para texto.
- O plumbing de recebimento continua exclusivo da Z-API; a Zernio permanece somente para envios iniciados pelo ERP nesta versao.
- Validacao: teste de bloqueio de URL privada, TypeScript, lint e build de 190 paginas aprovados; ajuste MIME complementar no commit `7cc7561`.
- Imagem `d06a1dc65120` implantada; ERP/PostgreSQL/Kokoro/Whisper em `1/1`, sem migration pendente e endpoint publico de saude respondendo HTTP 200.

## Atualizacao operacional - 2026-07-26 - consultas do agente

- Nova ferramenta `consultar_notas_fiscais` lista NF-e, NFC-e e NFS-e da empresa e do ambiente fiscal ativos, com filtros por modelo, status, cliente, numero/chave, periodo e limite.
- A resposta fiscal inclui `notaId`, numero, destinatario, valor, status, datas, pedido relacionado, chave e link de PDF quando disponivel, permitindo encadear envio ou cancelamento sem adivinhar IDs.
- Nova ferramenta `consultar_pedidos` lista pedidos recentes por cliente, status e periodo quando o usuario ainda nao conhece um numero especifico.
- `consultar_pedido` passou a devolver o `notaId` e o numero oficial da NFS-e nas notas vinculadas.
- O prompt orienta o agente a consultar as listagens antes de exigir numero de nota ou pedido.
- Isolamento preservado por `tenantId`, `empresaId` e ambiente fiscal, com limite maximo de 50 registros por chamada e total encontrado separado.
- Validacao: `npx tsc --noEmit` e `npm run lint` aprovados; os dois avisos de lint preexistentes permanecem sem relacao com esta entrega. O Windows bloqueou o encerramento de um worker do Next.js (`kill EPERM`), mas o build Docker/Linux concluiu as 191 paginas.
- Deploy concluido com a imagem `jrb-erp:2f75f7c` (`sha256:13a613a05743`); servico convergido, sem migrations pendentes, logs limpos e `https://erp.sisgov.app.br` respondendo HTTP 200.

## Atualizacao operacional - 2026-07-26 - caixa de ferramentas do agente

- Adicionadas seis consultas: `consultar_nota_fiscal`, `consultar_orcamentos`, `consultar_contas_pagar`, `consultar_fluxo_caixa`, `consultar_fornecedores` e `consultar_compras`.
- O detalhe fiscal retorna itens, impostos, eventos, protocolo e links de PDF/XML; numero ambiguo nao escolhe documento arbitrariamente e devolve candidatos com `notaId`.
- Listagens limitam a resposta a 50 registros e omitem itens extensos quando nao ha numero especifico, preservando o contexto da IA.
- Nova acao `registrar_despesa` exige confirmacao explicita e, por padrao, nao movimenta banco; `lancarFinanceiro=true` so deve ser usado quando o gestor pedir e confirmar o debito.
- Nova acao `emitir_nota_produto` emite NF-e/NFC-e avulsa por SKU, exige `EMITIR`, permite baixa de estoque apenas quando explicitamente confirmada e reaproveita o motor fiscal existente.
- A ferramenta `emitir_nfse` existente continua responsavel pela emissao avulsa de servicos.
- Buscas por documento nas ferramentas do agente passaram a preservar CNPJ alfanumerico.
- Seguranca: todas as consultas usam `tenantId`, `empresaId` e, quando aplicavel, ambiente fiscal; acoes permanecem restritas ao perfil GESTOR e reutilizam use cases com validacao/auditoria.
- Validacao: sete consultas executadas com sucesso no banco de teste, bloqueios de confirmacao das duas novas acoes aprovados sem mutacao, catalogo com 33 ferramentas e sem nomes duplicados, `npx tsc --noEmit`, `npm run lint` e build Docker/Linux das 191 paginas aprovados (dois avisos preexistentes).
- Deploy concluido com a imagem `jrb-erp:cc920bf` (`sha256:4c8e2c67bcc`); servico convergido, sem migrations pendentes, logs limpos e `https://erp.sisgov.app.br` respondendo HTTP 200.

## Atualizacao operacional - 2026-07-26 - recadastro controlado do plano Chat

- O cadastro publico continua bloqueando CNPJ ja existente por padrao.
- Somente o plano `CHAT` pode repetir um documento explicitamente informado em `CADASTRO_TEST_CNPJ_ALLOWLIST`; o plano Emissor e demais CNPJs permanecem bloqueados.
- A tela informa que o CNPJ foi liberado para teste e orienta usar um e-mail diferente, pois o login continua globalmente unico.
- Cada cadastro cria tenant e empresa separados; o isolamento operacional continua baseado em `tenantId` e `empresaId`.
- Nao ha wildcard nem alteracao de schema. Remover o CNPJ da variavel encerra imediatamente a excecao para novos cadastros.
- Validacao: helper testado para CHAT/Emissor/CNPJ nao autorizado, endpoint de producao liberando `15130181000148` no CHAT e mantendo o bloqueio no Emissor, `npx tsc --noEmit`, `npm run lint` e build Docker/Linux das 191 paginas aprovados (dois avisos preexistentes).
- Deploy concluido com a imagem `jrb-erp:6075158` (`sha256:669ee5bd106c`); allowlist persistida no servidor, servico convergido, sem migrations pendentes, logs limpos e `https://erp.sisgov.app.br` respondendo HTTP 200.

## Atualizacao operacional - 2026-07-26 - onboarding pronto para emitir

- O cadastro self-service agora cria a sessao do novo administrador e continua automaticamente no onboarding fiscal, sem exigir login manual entre as etapas.
- O usuario escolhe se emitira NF-e, NFC-e e/ou NFS-e; os campos de serie e proximo numero aparecem somente para os modelos selecionados.
- NF-e/NFC-e exigem inscricao estadual; quando NFC-e e selecionada, o wizard pede `idCSC` e codigo CSC do ambiente escolhido (homologacao ou producao), preservando segredo ja configurado.
- O certificado A1 e solicitado no proprio wizard, validado pela senha, armazenado criptografado e distribuido aos provedores fiscais em uso.
- Quando o titular do A1 puder ser identificado, o backend rejeita certificado cujo CNPJ seja diferente da empresa cadastrada.
- Para NFS-e, o wizard exige inscricao municipal, municipio IBGE, servico principal da lista LC 116 e uma descricao padrao personalizavel.
- A descricao oficial do item LC 116 e sugerida automaticamente, mas pode ser adaptada ao servico real antes de concluir.
- O codigo LC 116 e a descricao padrao passam a pre-preencher novas NFS-e no ERP; o agente tambem pode usar esses defaults quando o gestor informar somente o tomador e o valor.
- Adicionada migration aditiva `20260726203000_descricao_servico_onboarding` para persistir `descricaoServicoPadrao` na configuracao fiscal.
- Validacao: Prisma Client regenerado, `npx tsc --noEmit`, `npm run lint`, `git diff --check` e build Docker/Linux das 191 paginas aprovados; permanecem somente os dois avisos de lint preexistentes.
- Deploy concluido com a imagem `jrb-erp:02600b2` (`sha256:d44948aa768f`); migration aplicada entre as 130 encontradas, servico convergido, logs limpos e cadastro CHAT respondendo HTTP 200.
- Complemento final validado e publicado na imagem `jrb-erp:03f5f4f` (`sha256:4a92b24a39cf`), com IE obrigatoria para NF-e/NFC-e e CSC separado por ambiente; servico convergido, sem migrations pendentes e cadastro CHAT respondendo HTTP 200.
- A inspecao visual automatizada nao foi executada porque a conexao do navegador integrado nao iniciou neste ambiente; a navegacao deve ser conferida no proximo cadastro manual.

## Atualizacao operacional - 2026-07-26 - IA e anexos no chat web

- Corrigida a diferenca entre o modulo de IA habilitado e a credencial efetivamente configurada: novos tenants do plano CHAT passam a receber, ainda criptografada, a configuracao OpenRouter padrao definida por `PLATFORM_AI_CONFIG_EMPRESA_ID`.
- O tenant CHAT de teste da VALLETECLAB foi corrigido sem expor a chave; chamada real ao modelo `openai/gpt-4o-mini` respondeu HTTP 200.
- O chat web agora aceita imagens JPG/PNG/WebP, PDF, TXT, CSV, XML e JSON, com limite geral de 10 MB.
- Imagens e PDFs sao lidos pela camada multimodal; arquivos textuais sao extraidos localmente e limitados a 40 mil caracteres. O binario nao e persistido no banco.
- Audio pode ser anexado ou gravado pelo microfone do navegador; o Whisper privado transcreve arquivos de ate 6 MB antes de encaminhar o pedido ao agente.
- O frontend mostra o anexo selecionado, permite remove-lo e aceita uma instrucao opcional junto do arquivo.
- Validacao aprovada: `npx tsc --noEmit`, `npm run lint`, `git diff --check`, leitura local de CSV, chamada real da IA e build Docker/Linux das 191 paginas; permanecem somente os dois avisos de lint preexistentes.
- Deploy concluido com a imagem `jrb-erp:26edfd1` (`sha256:cf2301d043f9`), sem migrations pendentes e servico saudavel. Um teste autenticado de CSV no chat de producao retornou HTTP 200 e resposta da IA; sessao, conversa e consumo criados pelo teste foram removidos depois.

## Atualizacao operacional - 2026-07-27 - conversa por voz no chat web

- Ao clicar em `Audio`, gravar e depois clicar em `Parar`, a mensagem de voz e enviada imediatamente; nao e mais necessario selecionar o arquivo nem escrever uma mensagem auxiliar.
- O audio do usuario aparece como player de mensagem de voz, em vez de anexo comum.
- Depois da transcricao pelo Whisper e do processamento pelo agente, a resposta e sintetizada pelo Kokoro com a voz configurada para a empresa e devolvida como WAV no proprio chat.
- O WAV foi adotado apenas no chat web porque o encoder MP3 nativo da imagem atual do Kokoro encerrou o processo em uma resposta real; WhatsApp e Telegram continuam usando MP3.
- A politica acompanha WhatsApp/Telegram: respostas simples podem ficar somente em audio; valores, links, codigos e operacoes continuam tambem em texto.
- Falha do TTS nao perde a resposta: o texto permanece como fallback.
- Validacao: `npx tsc --noEmit`, `npm run lint`, `git diff --check` e build Docker/Linux das 191 paginas aprovados; permanecem somente os dois avisos de lint preexistentes.
- Teste autenticado em producao enviou um MP3 sem mensagem auxiliar e recebeu HTTP 200, `audio/wav` valido com 779.186 bytes e resposta simples somente em audio; sessao, conversa, mensagens e consumo criados pelo teste foram removidos.
- Deploy concluido com a imagem `jrb-erp:d970d38` (`sha256:cf4f0e5ba519`); ERP e Kokoro permaneceram ativos e `https://erp.sisgov.app.br/login` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-27 - workspace visual do assistente

- O chat web foi redesenhado como um workspace de IA, preservando a identidade amarela, preta e branca do ERP.
- O estado inicial agora apresenta a identidade do copiloto, presenca online, sugestoes em cards e capacidades de dados, confirmacao e multimodalidade, eliminando o grande vazio da tela anterior.
- Mensagens passaram a exibir autoria, avatar do assistente, bubbles distintas, anexos, audio e acoes de rascunho com hierarquia visual consistente.
- O estado de processamento ganhou indicador animado; a gravacao agora mostra cronometro, waveform e acao explicita de parar e enviar.
- O composer aceita Enter para enviar, Shift + Enter para nova linha, arquivo, voz e texto em uma unica superficie responsiva.
- A interface respeita movimento reduzido do sistema e possui adaptacoes para telas menores sem alterar APIs, escopo multiempresa ou regras do agente.
- Validacao: TypeScript, lint, `git diff --check` e build local de producao das 191 paginas aprovados; permanecem somente os dois avisos de lint preexistentes.
- A inspecao visual automatizada nao foi executada porque nenhum navegador integrado estava disponivel nesta sessao.
- Build Docker/Linux das 191 paginas aprovado e deploy concluido com a imagem `jrb-erp:fc5f2f7` (`sha256:6ef676901ccb`); servico convergido e `https://erp.sisgov.app.br/login` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-27 - cadastro de produtos pelo agente

- Adicionada a ferramenta `cadastrar_produto`, disponivel somente para o perfil GESTOR no chat web, WhatsApp, Telegram e MCP, pois todos usam o mesmo registro de ferramentas.
- O agente coleta nome e preco de venda, pergunta o estoque inicial quando ausente e aceita SKU opcional, tipo, marca, categoria, GTIN, unidade, descricao, NCM, CEST, origem, CFOPs, custos, precos, limites de estoque, deposito e visibilidade na loja.
- SKU vazio usa o gerador seguro `PRD-NNNNNN`; SKU duplicado e rejeitado pelo caso de uso existente e GTIN ja vinculado e bloqueado antes da criacao.
- Antes de gravar, o agente deve mostrar nome, SKU, preco, estoque, unidade e dados fiscais e pedir a resposta `CADASTRAR`; o handler recusa chamadas sem `confirmar=true`.
- A criacao reutiliza o caso de uso de produtos, mantendo transacao, isolamento por tenant/empresa, movimento de saldo inicial e auditoria `Produto/CREATE`.
- Produto sem NCM pode ser criado, mas a resposta alerta que a classificacao fiscal deve ser completada antes da emissao de nota.
- Validacao: TypeScript e lint aprovados; catalogo com 34 ferramentas sem nomes duplicados, ferramenta presente para GESTOR e bloqueio sem confirmacao testado sem acesso ao banco.
- Build Docker/Linux das 191 paginas aprovado e deploy concluido com a imagem `jrb-erp:025fda2` (`sha256:ea7557061301`); servico convergido e `https://erp.sisgov.app.br/login` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-27 - botoes de confirmacao e produto fiscal completo

- O protocolo do agente agora aceita marcadores estruturados para `CADASTRAR`, `EMITIR`, `CANCELAR` e `CONFIRMAR`; o backend remove o marcador do texto e devolve acoes tipadas ao chat web.
- O chat renderiza botoes contextuais como `Cadastrar produto` e `Agora nao`; ao clicar, a resposta de confirmacao e enviada na mesma conversa e os botoes anteriores sao desativados para evitar duplo acionamento.
- Respostas do assistente passaram a interpretar negrito simples (`**texto**`), eliminando os asteriscos literais exibidos nos resumos.
- Para produtos, o agente deve coletar antes do resumo: nome, preco, estoque inicial, unidade, NCM, origem fiscal e respostas explicitas para GTIN e CEST, aceitando `SEM GTIN` e `SEM CEST`.
- A ferramenta agora exige esses campos no schema e no handler: NCM precisa ter 8 digitos, origem deve estar entre 0 e 8, GTIN deve ser valido ou ausente explicitamente, e CEST deve ter 7 digitos ou ser marcado como nao aplicavel.
- O fluxo continua restrito ao GESTOR, isolado por tenant/empresa, transacional e auditado; nenhuma classificacao fiscal e inventada pela IA.
- Validacao: TypeScript, lint e `git diff --check` aprovados; parser gerou as acoes `CADASTRAR`/`NAO`, ocultou o marcador da mensagem e o handler bloqueou cadastro sem NCM antes de acessar o banco.
- Teste autenticado em producao confirmou as duas etapas: o primeiro pedido solicitou os dados fiscais sem exibir confirmacao prematura; apos NCM, origem, unidade, `SEM GTIN` e `SEM CEST`, a API retornou os botoes `CADASTRAR` e `NAO` sem expor o marcador interno. Sessao, conversa, mensagens e consumo do teste foram removidos.
- Build Docker/Linux das 191 paginas aprovado e deploy concluido com a imagem `jrb-erp:847f26a` (`sha256:fe472664f5e2`); servico convergido e `https://erp.sisgov.app.br/login` respondeu HTTP 200.

## Atualizacao operacional - 2026-07-27 - sugestao fiscal no cadastro por chat

- O agente passou a expor `sugerir_fiscal_produto`, reaproveitando o enriquecimento fiscal ja usado pelo cadastro visual de produtos.
- A ferramenta consulta Dataload/Cosmos quando houver GTIN, busca candidatos reais na tabela oficial de NCM, usa IA somente para escolher entre esses candidatos e valida novamente o codigo retornado.
- O CEST e cruzado pelos candidatos vinculados ao NCM; ambiguidades permanecem para revisao e a resposta inclui descricao oficial, confianca, fonte, justificativa e avisos.
- Quando o gestor nao informar NCM/CEST, o agente chama essa ferramenta, apresenta a sugestao no resumo e permite correcao antes do botao `Cadastrar produto`; a classificacao nunca e aplicada de forma oculta.
- GTIN deixou de ser obrigatorio e nao precisa ser perguntado quando ausente. CEST pode ser confirmado como `SEM CEST`.
- Origem fiscal nao trava mais o fluxo: o cadastro usa `0 - Nacional` por padrao e o agente so pergunta outro codigo quando o usuario informar que a mercadoria e importada.
- A ferramenta de escrita ainda exige NCM validado e confirmacao explicita, preservando o bloqueio contra cadastro fiscal incompleto.
- Validacao: TypeScript, lint e `git diff --check` aprovados; catalogo com 35 ferramentas sem duplicidade, sugestao fiscal presente para GESTOR e bloqueio de NCM ausente testado sem acesso ao banco.
- A expansao fiscal sempre complementa a busca textual, evitando que falsos positivos por termos comerciais curtos (como RAM/SSD) impeçam a recuperacao correta; ela gera vocabulario fiscal e ate cinco codigos provaveis usados somente como chaves de recuperacao. Codigos inexistentes sao descartados, os existentes viram candidatos com descricao oficial e a selecao/validacao final continua obrigatoria.
- Producao atualizada com a imagem `jrb-erp:00dec93` (`sha256:433722b5dcdc`), build de 191 paginas e smoke test publico com HTTP 200.
- Teste E2E real no CHAT aprovado para notebook: o agente chamou `sugerir_fiscal_produto`, retornou NCM oficial, exibiu as acoes `CADASTRAR`/`NAO` e nao perguntou origem fiscal.

## Atualizacao operacional - 2026-07-27 - confirmacao e historico do CHAT

- Os botoes de confirmacao deixaram de depender exclusivamente do marcador gerado pelo modelo: respostas que pedem confirmacao de cadastro, emissao, cancelamento ou outra acao segura tambem sao reconhecidas de forma deterministica.
- O cadastro de produto usa `UN` quando a unidade nao for informada; a unidade saiu dos campos obrigatorios da ferramenta e o agente nao deve mais interromper o fluxo para pergunta-la.
- A API autenticada do CHAT passou a listar as ultimas 30 conversas WEB do usuario e carregar ate 100 mensagens da conversa selecionada, sempre isoladas por tenant, empresa e usuario.
- A tela restaura a conversa ativa ao abrir, oferece painel de historico e mantem conversas encerradas disponiveis para consulta, com data, status e previa.
- Validacao local: TypeScript, lint e `git diff --check` aprovados; inferencia de `CADASTRAR` validada com a frase real exibida no CHAT.
- Build Docker/Linux das 191 paginas aprovado e deploy concluido com a imagem `jrb-erp:e48ed2b` (`sha256:0243ee7cd8e8`); servico convergido e login publico respondeu HTTP 200.
- Verificacao no banco de producao encontrou 8 conversas WEB recuperaveis, todas com mensagens e escopo de usuario, incluindo 1 conversa ativa para restauracao automatica.

## Atualizacao operacional - 2026-07-28 - estrutura comercial para captacao de leads

- Criado um CRM global da plataforma, separado dos tenants do ERP, com funil `NOVO`, `EM_CONVERSA`, `QUALIFICADO`, `DEMONSTRACAO`, `TESTE`, `PROPOSTA`, `ASSINANTE`, `NUTRICAO`, `PERDIDO` e `OPT_OUT`.
- Cada lead guarda contato, origem, campanha, UTMs, qualificacao fiscal/comercial, score, consentimento, opt-out, necessidade de atendimento humano, follow-up e linha do tempo auditavel.
- O painel `/admin/leads` exibe indicadores, busca, filtros, score, status, follow-up, sinalizacao de atendimento humano e historico integral das interacoes.
- O painel `/admin/agente-comercial` configura o numero separado, instancia Z-API, credenciais criptografadas, modelo OpenRouter, preco, link de teste, telefone humano e orientacoes comerciais.
- Adicionado webhook exclusivo `/api/webhooks/comercial/whatsapp/[secret]`; ele nao usa o roteamento dos clientes do ERP e nunca acessa notas, produtos, empresas ou dados operacionais dos tenants.
- O agente se identifica como IA do XERP, conduz uma pergunta por vez, qualifica tipo de empresa, dor, emissao fiscal, sistema atual e urgencia, oferece teste com link rastreavel e transfere casos comerciais sensiveis para uma pessoa.
- Mensagens de voz recebidas no numero comercial usam o Whisper existente; reentregas sao deduplicadas e grupos, canais e mensagens da propria conta sao ignorados.
- Opt-out por frases como `sair`, `parar` e `nao quero contato` e deterministico, cancela follow-up e impede prospeccao posterior sem nova iniciativa do contato.
- Criado endpoint publico `/api/public/leads` para landing pages e campanhas, com honeypot, limite basico por IP, deduplicacao por telefone/e-mail/Instagram e captura de UTMs.
- O link individual do agente inclui o `leadId`; ao concluir o cadastro, o lead vira `TESTE`, e a confirmacao de pagamento pelo Asaas promove automaticamente para `ASSINANTE`.
- Migration aditiva `20260727230000_agente_comercial_leads` cria a configuracao global, leads e interacoes sem alterar entidades operacionais existentes.
- Validacao local: Prisma format/generate/validate, TypeScript, lint, `git diff --check` e build Next.js aprovados; permanecem apenas os dois avisos de lint preexistentes.
- A ativacao do canal permanece pendente ate informar o novo numero, a instancia/token Z-API e a chave OpenRouter no painel administrativo.
- Build Docker/Linux das 194 paginas aprovado e deploy concluido com a imagem `jrb-erp:1547e91` (`sha256:90cb2efe6afd`); as 131 migrations foram reconhecidas e a nova migration foi aplicada com sucesso.
- Smoke test publico criou um lead `NOVO` com origem `LANDING_PAGE`, consentimento e interacao auditavel; o lead temporario foi removido em seguida. Login e saude responderam HTTP 200, `/admin/leads` redirecionou sem sessao e o servico permaneceu em `1/1`.

## Atualizacao operacional - 2026-07-28 - landing de lancamento da nota por audio

- Criada a campanha publica `/nota-por-audio`, pensada como destino de videos curtos e anuncios sobre emissao fiscal por voz.
- A narrativa parte das dores reais da pequena empresa — nota deixada para depois, operacao espalhada, dependencia da memoria e sistemas burocraticos — antes de apresentar o mecanismo `Fale. Confira. Resolvido.`.
- O hero demonstra uma mensagem de voz sendo organizada como NFS-e, com resumo, botoes de confirmacao e retorno de autorizacao, sem prometer execucao automatica sem consentimento.
- A pagina contrasta a rotina antes/depois, explica as capacidades reais do XERP, oferece exemplos de pedidos, apresenta preco/trial vindos do plano `CHAT` e responde duvidas fiscais e operacionais sem depoimentos ou escassez inventados.
- O formulario captura nome, WhatsApp, segmento, consentimento, origem e UTMs pelo endpoint global de leads; apos a captura, encaminha ao cadastro CHAT com `leadId`, preservando a conversao automatica para `TESTE` e `ASSINANTE`.
- A home publica ganhou acesso direto para `Nota por audio`; a campanha possui CTA fixo no celular, navegacao por secoes, foco visivel, layout responsivo e respeito a movimento reduzido.
- Validacao local: TypeScript, lint e `git diff --check` aprovados; a rota respondeu HTTP 200 em servidor local e entregou hero, formulario e FAQ no HTML. Permanecem somente os dois avisos de lint preexistentes.
- O build local do Next gerou a rota, mas o worker do Windows nao encerrou antes do limite e nao concluiu o manifesto final; o build Docker/Linux de producao permanece como validacao definitiva.
- A inspecao visual automatizada nao foi executada porque nenhum navegador integrado estava disponivel nesta sessao.
- Build Docker/Linux das 195 paginas aprovado e deploy concluido com a imagem `jrb-erp:28b9f2c` (`sha256:d725ea911504`); servico convergido em `1/1`, sem migrations pendentes.
- A URL publica `https://erp.sisgov.app.br/nota-por-audio` respondeu HTTP 200 com hero, formulario e FAQ. O smoke test criou um lead com origem da landing, Instagram/Reels, conteudo UTM, consentimento e interacao; o registro temporario foi removido em seguida.

## Atualizacao operacional - 2026-07-29 - landing nota por audio versao B

- Build Docker/Linux das 196 paginas aprovado e deploy da `main` concluido com a imagem `jrb-erp:latest` (`sha256:e16f01e79bca430e65b1515b66ec7d1e9f01d964576faf00a3f5275f8fd45d1b`).
- O servico `erp_erp` convergiu em `1/1`, iniciou sem migrations pendentes e o endpoint `/api/health` respondeu HTTP 200.
- As URLs publicas `/nota-por-audio` e `/nota-por-audio-v2` responderam HTTP 200; a versao B entregou o titulo SEO e o hero `Fale. A nota sai sozinha.` esperados.

## Atualizacao operacional - 2026-07-29 - landing nota por audio v4 (XERP Vox)

- Criada a quarta versao da campanha em `/nota-por-audio-v4`, com identidade e nome proprios: **XERP Vox — "o microfone e o novo teclado"**, em paleta midnight/violeta/ambar (diferente do verde-conversa da v3).
- O hero e um ORBE de microfone interativo: ao apertar (ou ao entrar na tela), o ciclo completo acontece — gravacao com cronometro e forma de onda orbital, transcricao sendo digitada, nota se montando linha a linha e carimbo `AUTORIZADA`, fechando com a voz real do assistente (MP3 Kokoro em `/audio/voz-assistente.mp3`).
- Secoes novas: marquee de frases reais de comando, abas "fale uma frase, escolha o final" (nota, cobranca Pix, pergunta de vendas, gasto por foto), linha do tempo segundo a segundo (0s→31s), comparador teclado × voz e calculadora com dois eixos (notas/mes e minutos por nota).
- Reaproveita `LaunchLeadForm` com campanha `nota-por-audio-v4` e origem propria, mantendo o rastreamento de leads no CRM; preco/trial seguem vindos do plano `CHAT` no banco.
- Metadados OpenGraph e FAQ JSON-LD proprios; FAQ reforca confirmacao explicita (EMITIR) e IA propria (audio processado no Brasil, sem big tech).
- Os arquivos da v3 (Fable) estavam untracked nesta working tree e NAO foram incluidos neste commit; apenas os arquivos da v4, o MP3 publico compartilhado e o STATUS foram versionados.
- Validacao local: TypeScript (`tsc --noEmit`) e ESLint aprovados sem avisos; build de producao validado no deploy Docker/Linux da VPS.
- Build Docker/Linux das 198 paginas aprovado e deploy concluido com a imagem `jrb-erp:latest` (`sha256:191da7caf845`); servico `erp_erp` convergido em `1/1`, sem migrations pendentes.
- Smoke test: `https://erp.sisgov.app.br/nota-por-audio-v4` respondeu HTTP 200 com hero `O microfone e o novo teclado.`, marca XERP Vox e campanha `nota-por-audio-v4`; `/api/health` e `/audio/voz-assistente.mp3` tambem responderam HTTP 200.

## Atualização operacional - 2026-09-06 - WhatsApp comercial próprio

- Implementada conexão do agente comercial com a Evolution API hospedada na VPS nova,
  em instância `xerp-comercial-v1`, separada da conexão do CRM. QR Code, consulta de
  conexão e orientação de pareamento disponíveis no painel administrativo.
- Token exclusivo e segredo do webhook em Docker secrets; chave mestre do CRM não é
  transferida ao ERP. Provisionamento verificou autenticação da instância e bloqueio
  de acesso à outra instância. Nenhuma mensagem real enviada.
- Webhook exclusivo autentica header, valida instância, ignora grupos/mensagens próprias
  e aceita texto/áudio com transcrição pelo Whisper. Transporte comercial usa Evolution;
  WhatsApps operacionais das empresas mantêm seus provedores atuais.
- Reentregas preservam opt-out, serializam atendimento por contato e reutilizam respostas
  persistidas após falha de envio. Recuperação depende de reentrega pelo provedor; não há
  worker de retry independente. Sem garantia de exactly-once em falha após envio externo.
- Não houve alteração de schema ou migration. README e guia de deploy atualizados.
- Testes de transporte/parser e deduplicação/recuperação/opt-out aprovados sem banco ou
  envio reais. TypeScript aprovado; lint tem apenas dois avisos preexistentes.
- Pendências de ativação: parear o telefone comercial e informar chave OpenRouter no
  painel (cadastro comercial ainda inexistente na inspeção). Prospecção ativa desativada.
- Commit/push/deploy: A gerar. Build e validação de produção em andamento.

## Atualização operacional - 2026-09-06 - guardrails do agente comercial

- Diagnóstico em produção confirmou respostas fora do escopo comercial e uma negativa incorreta sobre SPED. A inspeção foi somente leitura, sem envio de mensagens nem alterações remotas.
- Política comercial centralizada e base verificada distinguindo EMISSOR, CHAT, COMPLETO e SPED Fiscal como adicional sujeito à liberação. Presets de módulos vêm de `src/lib/auth/feature-flags.ts`; preços/links/contato humano continuam vindo da configuração comercial. Coberturas, integrações, prazos e condições não confirmadas devem ir ao especialista.
- Cada resposta livre passa por classificação de escopo, geração e revisão em chamadas separadas. Validação inválida, indisponível ou reprovada não libera a resposta: usa texto fixo e sinaliza `precisaHumano`. Assuntos alheios ou tentativas de alterar o papel recebem redirecionamento ao XERP sem qualificar o lead.
- Instruções complementares limitadas a preferências de estilo. Respostas antigas ou reprovadas do assistente não entram no histórico enviado à IA. Campos numéricos nulos da qualificação não apagam valores já coletados.
- Respostas pendentes da Evolution sem a versão atual de guardrail passam por validação antes do retry. Respostas já validadas reutilizam o conteúdo persistido, sem repetir chamadas à IA. Deduplicação histórica da Z-API e comportamento de opt-out/retomada pelo próprio contato permanecem inalterados.
- Decisão e versão ficam nos metadados da interação e nos logs `[agente-comercial/guardrail]`, sem conteúdo de mensagens ou credenciais nos logs. `SAIR` continua independente da IA.
- Até três chamadas à IA por resposta livre, com timeouts de 10s/30s/10s; há custo/latência adicionais. São verificações probabilísticas, não garantia absoluta: reteste real com o modelo configurado continua necessário.
- Teste de regressão primeiro falhou ao enviar conteúdo sobre PHP; após a implementação, testes simulados cobrem desvio, instruções adversariais, revisão de SPED, falhas/timeout, JSON inválido, pedido humano, histórico, retry legado e opt-out. Nenhuma IA, banco ou mensagem real usados nos testes.
- Validação: testes `test-commercial-delivery.ts` e `test-commercial-evolution.ts` aprovados; TypeScript aprovado; lint sem erros, com os dois avisos preexistentes. `npm run build` local aprovado (201 páginas geradas).
- Sem novas dependências, mudanças de schema ou migrations. Arquivos: `commercial-guardrails.ts`, `process-commercial-whatsapp.ts`, `scripts/test-commercial-delivery.ts`, README e STATUS.
- Entrega concluída no código: commit `633716f`, enviado para `origin/main`; registro de status em `48b1fa0`.
- Deploy autorizado concluído na `vps-nova` em 2026-09-06, às 10:45 BRT: checkout `48b1fa0`, build Docker/Linux aprovado (201 páginas), imagem `jrb-erp:48b1fa0` e atualização `start-first` do serviço `erp_erp`, com rollback automático preservado. Tag anterior `jrb-erp:74badce` mantida.
- Verificação pós-deploy: atualização `completed`, ERP e PostgreSQL em `1/1`, container `healthy`; `/api/health` confirmou `status=ok` e `db=up`, landing v4 HTTP 200, painel comercial sem sessão redireciona ao login (307). Logs de inicialização sem erros e sem migrations pendentes.
- Variáveis, referências de Docker secrets e mounts do serviço preservados, conferidos por hash antes/depois sem expor valores. Nenhuma mensagem de teste real enviada por esta sessão.
- Pendente: reteste humano no WhatsApp (perguntas fora de escopo, SPED, conversa comercial, áudio curto e opt-out). A saúde do deploy não comprova a qualidade semântica da IA.

## 2026-11-03 — Meta Pixel na aquisição (campanhas Instagram/Facebook)

| Tarefa | Status | Observações |
| --- | --- | --- |
| Carregar o Meta Pixel no site | Concluído | `MetaPixel.tsx` + `meta-pixel.ts`; ID vem de `META_PIXEL_ID`, lido no servidor e passado por prop. |
| Evento `Lead` na landing `/brasil` | Concluído | Disparado após o POST em `/api/public/leads` retornar o lead. |
| Evento `CompleteRegistration` no cadastro | Concluído | Disparado em `CadastroEmissorForm` quando a conta é criada. |
| Definir o Pixel ID em produção | Pendente | Criar o conjunto de dados no Gerenciador de Eventos e preencher `META_PIXEL_ID` na VPS. |
| Campanha otimizada por conversão | Pendente | Só depois que o pixel acumular eventos; hoje as campanhas otimizam por clique/visita. |

- Motivo: a 1ª campanha (03/11) mostrou que, sem evento de conversão, o leilão busca o clique mais barato — mais da metade da verba foi para a Audience Network e o Instagram não recebeu nenhuma impressão. Audience Network removida dos dois conjuntos no mesmo dia.
- `META_PIXEL_ID` documentada em `deploy/erp.env.example` e repassada em `deploy/erp-stack.yml`. Vazia = nada é carregado no site, inclusive em desenvolvimento.
- Lida no servidor (não `NEXT_PUBLIC_*`) de propósito: permite ligar/desligar trocando a variável do serviço, sem rebuild da imagem.
- Validação: `npx tsc --noEmit` sem erros. Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/lib/analytics/meta-pixel.ts`, `src/components/analytics/MetaPixel.tsx`, `src/app/layout.tsx`, `src/components/landing/BrasilLanding.tsx`, `src/components/public/CadastroEmissorForm.tsx`, `deploy/erp.env.example`, `deploy/erp-stack.yml`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Atalhos de período no contas a pagar/receber

| Tarefa | Status | Observações |
| --- | --- | --- |
| Atalhos de período no financeiro | Concluído | Este mês, Mês anterior, Próximo mês, Hoje, Últimos 30 dias e Este ano. |
| Componente reutilizável | Concluído | `PeriodoRapido.tsx` só escreve o par (de, ate) que a tela já usava. |
| Cálculo das faixas fora da UI | Concluído | `src/lib/periodo.ts`, com `scripts/test-periodo.ts` (12 casos). |

- Pedido de cliente em uso real: ninguém quer digitar duas datas para ver "o mês passado".
- Os filtros manuais de data continuam valendo; clicar no atalho já ativo limpa o período.
- Faixas calculadas no fuso local — `toISOString()` devolveria o dia anterior à noite no Brasil e deslocaria o mês inteiro.
- Os totais da tela (vencido, a vencer, quitado) já usavam a lista filtrada, então respeitam o período sem alteração.
- Validação: `npx tsx scripts/test-periodo.ts` com 12 casos aprovados (virada de ano, fevereiro bissexto e não bissexto, dia 31 voltando para fevereiro); `npx tsc --noEmit` sem erros.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/lib/periodo.ts`, `src/components/shared/PeriodoRapido.tsx`, `src/components/erp/FinanceManager.tsx`, `scripts/test-periodo.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Baixa de contas a pagar: campos de recebimento removidos

| Tarefa | Status | Observações |
| --- | --- | --- |
| Tirar maquininha/bandeira/parcelas da baixa de contas a pagar | Concluído | Era o cadastro de RECEBIMENTO aparecendo na tela de pagamento. |
| Pagar no crédito escolhe o cartão da empresa | Concluído | Seletor filtra conta tipo CARTAO, igual ao assistente de entrada fiscal. |
| Mensagem de entrada fiscal já processada | Concluído | Agora aponta o caminho: Financeiro → Contas a pagar → baixar. |
| Fatura de cartão como conta a pagar | Pendente | Enquanto não existir, a baixa no crédito lança direto na conta do cartão. |

- Relato de uso real (cliente, nota da LATOYS IMPORTS): ao baixar uma conta a pagar com cartão de crédito, a tela pedia maquininha e bandeira — dados de quem RECEBE. `MaquinaCartao` tem taxa de adquirente, prazo de recebível e "conta onde os recebíveis liquidam"; quem passa na maquininha é o fornecedor.
- O campo aparecia **somente** em contas a pagar (`tipo === "pagar"`), ou seja, exatamente no lugar errado — em contas a receber, onde faria sentido, não existia.
- O modelo correto já estava no `FiscalEntryWizard`: forma CARTAO_CREDITO paga por conta do tipo CARTAO. As duas telas estavam se contradizendo; agora seguem a mesma regra.
- `BankAccountSummary` passou a expor `tipo`; as formas de pagamento passam a carregar `tipo`/`contaBancariaId` até a tela, então a detecção de crédito usa o cadastro e não o nome digitado.
- Aviso de saldo negativo não aparece mais no cartão: ali saldo negativo é fatura em aberto, não falta de dinheiro.
- Removido código morto: constante BANDEIRAS, prop `maquinas` e a consulta `listMaquinasCartaoOptions` na página do financeiro (o serviço segue disponível para quando a maquininha for para contas a receber).
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos nos arquivos alterados.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/components/erp/FinanceManager.tsx`, `src/app/erp/financeiro/page.tsx`, `src/lib/services/finance.ts`, `src/domains/products/application/fiscal-entry-use-cases.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Maquininha no contas a receber (com taxa e prazo)

| Tarefa | Status | Observações |
| --- | --- | --- |
| Maquininha/bandeira/parcelas no recebimento | Concluído | Aparece quando a forma é cartão de crédito ou débito. |
| Taxa e prazo do cadastro na tela | Concluído | Mostra percentual, valor retido, líquido e data prevista do crédito. |
| Registro no movimento financeiro | Concluído | `settleReceivable` grava maquinaCartaoId, bandeira e parcelas. |
| Lançar o líquido e a taxa automaticamente | Pendente | Hoje a baixa credita o valor cheio; a taxa precisa ser lançada à parte. |

- Complemento da correção anterior: a maquininha saiu de contas a pagar (lugar errado) e passou a existir em contas a receber, que é onde a empresa de fato recebe por maquininha.
- As taxas e prazos já existiam no cadastro (Configurações → Máquinas de cartão) mas **nunca eram usados em lugar nenhum** — é a origem da diferença entre o sistema e o extrato, já conhecida no backlog de antecipação de recebíveis.
- `src/lib/cartao.ts` concentra o cálculo (taxa por modalidade/parcelamento e previsão de crédito), com `scripts/test-cartao.ts` (14 casos).
- A tela informa o líquido mas NÃO altera o valor da baixa: mudar isso mexe em saldo e em despesa, e fica para a etapa de lançar a taxa automaticamente.
- `MaquinaCartaoOption` passou a expor taxas e prazos (Decimal convertido para number, senão não serializa para o client component).
- Validação: `npx tsx scripts/test-cartao.ts` com 14 casos aprovados; `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/lib/cartao.ts`, `scripts/test-cartao.ts`, `src/components/erp/FinanceManager.tsx`, `src/app/erp/financeiro/page.tsx`, `src/lib/services/finance.ts`, `src/domains/finance/application/finance-use-cases.ts`, `src/app/api/erp/financeiro/contas-receber/[id]/baixar/route.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Atalho do DANFE no contas a pagar

| Tarefa | Status | Observações |
| --- | --- | --- |
| Link do DANFE na linha da conta | Concluído | Botão "📄 NF-e 123/1" ao lado do nº do documento, abre em outra aba. |
| Rota do PDF da nota de entrada | Concluído | `GET /api/erp/entradas-fiscais/[id]/danfe`, gera na hora do XML guardado. |

- Pedido de cliente: para ver a nota era preciso sair do financeiro e procurar em entradas fiscais.
- O PDF é gerado por `gerarDanfePdf` a partir do `xmlImportacao.xmlOriginal` — a mesma função já usada na distribuição DF-e, então vale para XML de terceiro.
- O atalho só aparece quando a entrada tem XML; lançamento manual não tem DANFE e a rota responde 404 com a explicação.
- A rota filtra por tenant/empresa, então o id de uma nota de outra empresa não abre.
- Em produção: 103 contas a pagar passam a exibir o atalho; nenhuma entrada manual sem XML.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/app/api/erp/entradas-fiscais/[id]/danfe/route.ts`, `src/lib/services/finance.ts`, `src/components/erp/FinanceManager.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Fim do F5: telas do ERP revalidam sozinhas

| Tarefa | Status | Observações |
| --- | --- | --- |
| Revalidar ao voltar para a aba | Concluído | `RevalidarAutomatico` montado no layout do ERP — vale para todas as telas. |
| Revalidar após baixa, exclusão e nova conta | Concluído | `router.refresh()`, o mesmo padrão que o estorno já usava. |
| "Conta já quitada" deixa de ser erro cru | Concluído | Recarrega a tela e explica, em vez de mandar o usuário tentar de novo. |

- Caso real (conta nº 1295, E R COSTA, R$ 3.600): baixa em 29/10, estorno em 29/10 e nova baixa em 05/11 17:41. A baixa de 05/11 **funcionou**; a lista continuou mostrando "vencido", a cliente tentou outra vez e recebeu "esta conta já está quitada ou cancelada". Conferido no banco: três movimentos, sendo um deles estorno — **nenhuma duplicidade de valor**, saldo íntegro.
- Causa: as telas do ERP são Server Components lidos uma vez na abertura; alterações feitas depois (por quem está na tela ou por outra pessoa) só apareciam com F5.
- O revalidador não faz polling: dispara quando a aba volta a ficar visível, com intervalo mínimo de 10s.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/components/shared/RevalidarAutomatico.tsx`, `src/lib/hooks/use-revalidar.ts`, `src/app/erp/layout.tsx`, `src/components/erp/FinanceManager.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Fornecedor na despesa de NFS-e e na baixa

| Tarefa | Status | Observações |
| --- | --- | --- |
| NFS-e recebida cadastra o prestador | Concluído | `upsert` por CNPJ/CPF; antes só vinculava se já existisse e a despesa nascia órfã. |
| Vincular fornecedor na hora da baixa | Concluído | Campo aparece só quando a conta está sem fornecedor, com atalho para o cadastro. |

- Relato do cliente: ao importar NFS-e a despesa era lançada sem fornecedor. Em produção, **39 das 167 contas a pagar** estavam sem fornecedor — a conta 1295 (E R COSTA) é uma delas, origem `NFSE`.
- O código tinha o comentário "vincula se já cadastrado (não cria automaticamente)": agora cria com razão social e documento do prestador, marcando em observações a origem do cadastro.
- `documento` é único por empresa (`@@unique([tenantId, empresaId, documento])`), então o upsert não duplica nem em concorrência.
- Na baixa, o vínculo é gravado ANTES do pagamento (PATCH em contas-pagar/[id], que já aceitava `fornecedorId`), para o histórico nascer correto.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration. As 39 contas antigas seguem sem fornecedor até alguém vincular (a baixa agora oferece).
- Arquivos: `src/lib/services/nfse-distribution.ts`, `src/components/erp/FinanceManager.tsx`, `src/app/erp/financeiro/page.tsx`, `src/lib/services/finance.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Fatura do cartão de crédito

| Tarefa | Status | Observações |
| --- | --- | --- |
| Modelos `FaturaCartao` e `LancamentoFaturaCartao` | Concluído | Migration `20261105180000_fatura_cartao` (aplicada e validada no banco de teste). |
| Ciclo do cartão no cadastro da conta | Concluído | `cartaoDiaFechamento` / `cartaoDiaVencimento`, obrigatórios para pagar no crédito. |
| Compra no crédito entra na fatura | Concluído | `settlePayable` lança na fatura do ciclo; parcelado divide entre as faturas seguintes. |
| Fechar / reabrir fatura | Concluído | Fechar gera a conta a pagar do vencimento; reabrir só enquanto ela não tiver pagamento. |
| Pagar a fatura quita o ciclo | Concluído | Marca PAGA e devolve o saldo do cartão. |
| Tela de faturas | Concluído | `/erp/financeiro/faturas`, com as compras de cada fatura para conferir com o banco. |

- Decisões do usuário: fechamento por dia fixo **com** botão manual, e compra parcelada **dividida** entre as faturas seguintes (igual ao cartão de verdade).
- Ciclo em `fatura-cartao-ciclo.ts`, puro e testado (`scripts/test-fatura-cartao.ts`, 16 casos): compra no dia do fechamento já cai na fatura seguinte; fechamento 31 vira 28/30 em mês curto; vencimento menor que o fechamento é mês seguinte; parcelas somam o total exato.
- A fatura de um cartão não pode ser paga com cartão — bloqueado no `settlePayable` para não criar ciclo infinito.
- Fatura fechada não recebe compra nova (a conta a pagar já existe e divergiria); para corrigir, reabrir.
- O saldo da conta tipo CARTAO representa a dívida: a compra reduz, o pagamento da fatura devolve.
- Migration roda sozinha no deploy (o Dockerfile executa `prisma migrate deploy` no start do container).
- Validação: 16 casos do ciclo aprovados; `npx prisma validate` ok; `npx prisma db execute` aplicou o SQL no banco de teste; `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Arquivos: `prisma/schema.prisma`, `prisma/migrations/20261105180000_fatura_cartao/migration.sql`, `src/domains/finance/application/fatura-cartao-ciclo.ts`, `fatura-cartao-use-cases.ts`, `finance-use-cases.ts`, `payment-config-use-cases.ts`, `src/app/api/erp/financeiro/faturas-cartao/[id]/{fechar,reabrir}/route.ts`, `src/app/erp/financeiro/faturas/page.tsx`, `src/components/erp/FaturasCartaoManager.tsx`, `ContasFinanceirasManager.tsx`, `ErpShell.tsx`, `scripts/test-fatura-cartao.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Corrigir a forma de pagamento de conta já paga

| Tarefa | Status | Observações |
| --- | --- | --- |
| Botão "Forma" em conta com baixa | Concluído | Corrige o rótulo sem mexer em valor, data ou saldo. |
| Atualizar também o movimento da baixa | Concluído | Senão o "como foi pago" da listagem continuaria com a forma antiga. |
| Esconder "Editar" quando há pagamento | Concluído | O backend já recusava; a tela mostrava o botão à toa em conta PARCIAL. |

- Relato do cliente: cadastrou a conta, confirmou a forma de pagamento e não achou como alterar depois.
- Causa: `Editar` só aparece com `canSettle`, e o backend (`garantirEditavel`) recusa conta PAGA ou com baixa parcial. Em conta PARCIAL havia descompasso — o botão aparecia e o salvamento dava erro.
- Trocar a CONTA de onde o dinheiro saiu continua exigindo estorno: isso refaz saldo e não é correção de rótulo. O aviso no prompt diz isso.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/domains/finance/application/payable-edit-use-cases.ts`, `src/app/api/erp/financeiro/contas-pagar/[id]/forma-pagamento/route.ts`, `src/components/erp/FinanceManager.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Atalho da nota também para NFS-e recebida

| Tarefa | Status | Observações |
| --- | --- | --- |
| Atalho cobre NFS-e, não só NF-e | Concluído | `notaHref` genérico: DANFE da entrada OU DANFSE da distribuição. |

- O atalho entregue antes só olhava `EntradaFiscal`. Conta vinda de **NFS-e recebida** (origem `NFSE`, caso da conta 1295) não tem entrada fiscal — o vínculo é `DistribuicaoNfseDocumento.contaPagarId` —, então ficava sem botão. Era o caso mais comum de despesa de serviço.
- `PayableSummary.entradaFiscalId` virou `notaHref` (link pronto), para a tela não precisar saber de onde a nota veio.
- Uma query a mais na listagem (`distribuicaoNfseDocumento` por lote de contas), sem N+1.
- Atenção: a rota do DANFSE exige o módulo `fiscal` e a do DANFE exige `entradas-fiscais`. Usuário só com financeiro recebe erro de permissão ao clicar.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Arquivos: `src/lib/services/finance.ts`, `src/components/erp/FinanceManager.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Reclassificar finalidade sem estornar a entrada

| Tarefa | Status | Observações |
| --- | --- | --- |
| Trocar finalidade com a entrada já processada | Concluído | Botão "Finalidade" na lista de entradas fiscais. |
| Prévia do impacto antes de confirmar | Concluído | Diz se o item entra/sai do estoque e se o SPED do mês já foi gerado. |
| Ajuste de estoque e custo médio | Concluído | Movimento próprio (AJUSTE / RECLASSIFICACAO_FINALIDADE), não estorno. |
| CIAP ao sair de IMOBILIZADO | Concluído | O bem do ativo criado pela finalidade é removido junto. |

- Fluxo antigo: estornar → excluir a nota → voltar na distribuição → dar ciência de novo → reimportar o XML. Para um clique errado na conferência.
- A finalidade decide quatro coisas, e todas são refeitas aqui: entrada no estoque, CFOP de entrada (SPED), crédito por tributo e o bem do CIAP.
- Reaproveita `applyFinalidadeManual`, a mesma regra da conferência — CFOP e crédito não podem divergir entre os dois caminhos.
- **Trava deliberada**: se o saldo não cobrir a retirada (item já vendido/consumido), a operação é recusada com explicação, porque o custo daquela saída já foi calculado pela finalidade antiga. Esse caso continua exigindo estorno.
- **Aviso de SPED**: se o mês já tem arquivo gerado, a tela avisa que a mudança exige declaração retificadora — avisa, não bloqueia: a decisão é do contador.
- Custo médio extraído para `custo-medio.ts` com teste (`scripts/test-custo-medio.ts`, 8 casos): entrada, saída, saldo zerado preservando o custo e proteção contra custo negativo.
- Validação: 8 casos do custo médio aprovados; `npx tsc --noEmit` sem erros; `npx next lint` sem avisos; `npx next build` compilou as rotas novas (o `kill EPERM` ao final é o encerramento do worker no Windows, já conhecido, posterior ao build).
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/domains/products/application/reclassificar-finalidade-use-cases.ts`, `custo-medio.ts`, `fiscal-entry-use-cases.ts` (export de `applyFinalidadeManual`), `src/app/api/erp/entradas-fiscais/itens/[itemId]/reclassificar/route.ts`, `src/components/erp/ReclassificarFinalidade.tsx`, `FiscalEntriesList.tsx`, `scripts/test-custo-medio.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Busca de produto no vínculo da entrada fiscal

| Tarefa | Status | Observações |
| --- | --- | --- |
| Busca no servidor (até 30 resultados) | Concluído | `GET /api/erp/produtos/buscar` por nome, SKU, marca ou GTIN. |
| Lista abre com sugestões do próprio item | Concluído | Usa a descrição da nota como busca inicial, em vez dos 30 primeiros por data. |
| Mais contexto em cada linha | Concluído | Unidade, marca, saldo em estoque e código de barras. |
| Botão para limpar o vínculo | Concluído | Vínculo automático errado se desfaz sem recarregar a tela. |

- Relato do cliente: item "mini pc" foi vinculado automaticamente a "brita", e a lista para corrigir "não deixa pesquisar".
- Causa: `listProductPickerOptions` carrega **todos** os produtos ativos (são milhares nesta base) e o filtro rodava no navegador a cada tecla; ao abrir, mostrava os 30 primeiros por data de criação, sem relação com o item.
- Agora o banco faz o filtro, com pausa de 250 ms entre as teclas, e cada palavra é casada em qualquer um dos campos — "mini pc" encontra "PC MINI GAMER".
- Saldo vem em uma única consulta agregada (sem N+1).
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/app/api/erp/produtos/buscar/route.ts`, `src/components/erp/FiscalEntryWizard.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Heurística de vínculo automático mais exigente

| Tarefa | Status | Observações |
| --- | --- | --- |
| Ordem dos critérios invertida | Concluído | Memória do fornecedor (98) → GTIN (92) → SKU (100, condicionado). |
| Código curto não casa sozinho | Concluído | Menos de 4 caracteres vai para conferência. |
| Produto de outro fornecedor não casa | Concluído | Código igual entre fornecedores é coincidência, não vínculo. |

- Caso real: item "mini pc" vinculado a "brita" com 100% de confiança e sem marcar revisão.
- Causa: o SKU interno era comparado com o código do fornecedor. Código de fornecedor **não é único no mundo** ("7", "001", "123" se repetem), e produtos criados por entrada nascem com esse código virando SKU — daí a colisão entre itens sem nenhuma relação.
- Princípio adotado: **na dúvida, não sugerir**. Item sem vínculo aparece na conferência e alguém resolve; vínculo errado com 100% passa batido e entra no estoque errado.
- Regras isoladas em `match-produto-regras.ts` com teste (`scripts/test-match-produto.ts`, 8 casos), incluindo espaços tentando burlar o tamanho mínimo.
- Efeito colateral esperado: mais itens chegando sem vínculo na conferência. É intencional — e a busca de produto, melhorada no commit anterior, é o que torna isso aceitável.
- Validação: 8 casos aprovados; `npx tsc --noEmit` sem erros; `npx next lint` sem avisos.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/domains/products/application/match-produto-regras.ts`, `fiscal-entry-use-cases.ts`, `src/components/erp/FiscalEntryWizard.tsx`, `scripts/test-match-produto.ts`, STATUS.
- Commit/push: A gerar.

## 2026-11-05 — Despesa lançada duas vezes: detecção e correção

| Tarefa | Status | Observações |
| --- | --- | --- |
| Detector de duplicidade | Concluído | Pontua valor, data, fornecedor, descrição e origem (`duplicidade-despesa.ts`). |
| Trava ao importar NFS-e | Concluído | Recusa com HTTP 409 e devolve as candidatas, em vez de criar a segunda conta. |
| Vincular NFS-e a despesa existente | Concluído | `vincularContaPagarId`: a nota aponta para a conta do extrato e completa o fornecedor. |
| Tela de revisão dos casos antigos | Concluído | `/erp/financeiro/duplicidades`, com ação de mesclar. |

- Caso real: o pagamento da E R COSTA foi lançado pela conciliação do extrato (conta já paga, **sem fornecedor**) e depois a NFS-e da mesma prestação foi importada como despesa. Dois registros, um único gasto.
- Causa de fundo: há quatro caminhos para registrar a mesma despesa (extrato OFX, entrada fiscal, NFS-e recebida, lançamento manual) e nenhum olhava o conjunto.
- Pontuação conservadora por decisão: **valor igual é condição necessária**, e valor igual com datas distantes (mensalidade) é descartado. Falso positivo irrita; falso negativo dobra a despesa no resultado do mês.
- Mesclar mantém a conta por onde o dinheiro saiu, move o vínculo da NFS-e e só apaga conta SEM pagamento — duas contas pagas significam pagamento em duplicidade, que se resolve por estorno, não por mesclagem.
- Teste: `scripts/test-duplicidade.ts` (9 casos), incluindo o caso E R COSTA, mensalidade de mesmo valor em meses diferentes e diferença de 1 centavo.
- Validação: 9 casos aprovados; `npx tsc --noEmit` sem erros; `npx next lint` sem avisos; `npx next build` compilado com sucesso.
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/domains/finance/application/duplicidade-despesa.ts`, `buscar-duplicidade-use-cases.ts`, `src/lib/services/nfse-distribution.ts`, `src/app/api/erp/financeiro/duplicidades/route.ts`, `src/app/api/erp/nfse-recebidas/[id]/importar/route.ts`, `src/app/erp/financeiro/duplicidades/page.tsx`, `src/components/erp/DuplicidadesManager.tsx`, `ErpShell.tsx`, `scripts/test-duplicidade.ts`, STATUS.
- Commit/push: A gerar.

### Diagnóstico: notas 8048, 15209 e 1721 "não apareceram" no contas a pagar

- As três **geraram conta a pagar corretamente** (R$ 200,00, R$ 936,34 e R$ 200,00), mesma empresa, ambiente PRODUCAO, status ABERTO, vencimento 04/11/2026.
- Não é bug de dados: a listagem ordena por vencimento **crescente** com 25 por página, e **150 das 153 contas da empresa vencem antes de 04/11** — as três caem na última página.
- Pendente (proposto, aguardando decisão): inverter a ordenação para vencidas/a vencer primeiro e abrir a tela já filtrada por "Este mês".

## 2026-11-05 — Tela do extrato mostra os avisos de ordem do fluxo

| Tarefa | Status | Observações |
| --- | --- | --- |
| Avisos na tela de conciliação | Concluído | O 409 do servidor vira aviso com as saídas certas, não erro genérico. |
| Atalho para lançar a nota antes | Concluído | Link para NFS-e recebidas, que é o caminho correto. |
| Escape consciente | Concluído | "Não tem nota — lançar mesmo assim" envia `confirmarSemNota`. |

- Fecha o ciclo da duplicidade: o servidor já recusava, mas a tela mostrava só a mensagem, sem o que fazer.
- Enquanto há aviso, o botão de confirmar some — para seguir é preciso escolher conscientemente o escape.
- Os avisos são limpos ao abrir outra linha, para não vazarem de uma transação para outra.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos; `npx next build` compilado (o `kill EPERM` final é o encerramento do worker no Windows, posterior ao build).
- Arquivos: `src/components/erp/ExtratoBancarioWorkspace.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-11-06 — Cartão previsto no cadastro da conta a pagar

| Tarefa | Status | Observações |
| --- | --- | --- |
| Campo de conta/cartão no cadastro | Concluído | Aparece depois de escolher a forma; mesma regra de filtro da baixa. |
| Backend aceita a previsão | Concluído | `CreatePayableInput.contaBancariaId` grava em `ContaPagar.contaBancariaId`. |

- Origem: o cliente procurou o cartão no CADASTRO da conta a pagar. Confirmado no git que ali o campo nunca existiu — ele existe na BAIXA, onde a troca de maquininha por cartão da empresa (commit d74438d) mudou o que a lista mostra.
- É **previsão**: quem confirma por onde o dinheiro saiu continua sendo a baixa, que pode escolher outra conta.
- Cartão de crédito lista contas tipo CARTAO; as demais formas listam contas de dinheiro — a mesma regra dos dois lados, para não divergirem de novo.
- Produção já tem os cartões prontos: CARTAO NUBANK (fecha 18, vence 25) e CARTÃO CAIXA (fecha 16, vence 28) — a fatura do cartão está operacional.
- Validação: `npx tsc --noEmit` sem erros; `npx next lint` sem avisos; `npx next build` compilado (o `kill EPERM` final é o encerramento do worker no Windows, posterior ao build).
- Sem dependências novas, sem mudança de schema, sem migration.
- Arquivos: `src/domains/finance/application/finance-use-cases.ts`, `src/app/api/erp/financeiro/contas-pagar/route.ts`, `src/components/erp/FinanceManager.tsx`, STATUS.
- Commit/push: A gerar.

## 2026-12-07 — MCP opera o sistema inteiro

- **Pedido**: tudo o que é possível fazer no sistema deve ser possível fazer via MCP.
- **Como**: em vez de ~300 ferramentas escritas à mão, o MCP ganhou três ferramentas genéricas que executam, em processo, as **mesmas rotas `/api/erp/**`** das telas:
  - `erp_listar_operacoes`: catálogo com busca;
  - `erp_consultar`: GET;
  - `erp_executar`: escrita, com `confirmar=true` obrigatório.
- **Sessão do agente**: a sessão é a do **usuário que criou a chave**. Fica num `AsyncLocalStorage` (`src/lib/auth/agent-context.ts`) que `getSession()` consulta antes do cookie. Valem as mesmas regras da tela: módulo, perfil admin, plano da conta, isolamento tenant/empresa e validações. Nenhuma regra de negócio foi duplicada.
- **Catálogo gerado** (`npm run mcp:catalogo`, `scripts/gerar-catalogo-mcp.ts`): usa o compilador do TypeScript e extrai de cada handler:
  - descrição (comentário);
  - `requireModulo` / `requireAdmin`;
  - query (`searchParams.get`);
  - campos do corpo, pelo tipo real do caso de uso;
  - campos multipart;
  - funções de domínio chamadas.

  Resultado: 249 rotas e 312 operações. 155 operações ainda não têm comentário no handler (a IA usa a rota e as funções chamadas). Comentar os handlers melhora a descrição.
- **Fora do MCP**:
  - `assistente` (o chat de IA);
  - `realtime` (SSE);
  - `qz` (impressora);
  - `configuracoes/agente` (uma chave não cria chave nem autoriza telefone).
- **Schema**: `ChaveApiAgente.usuarioId` (nullable). Migration aditiva `20261207120000_chave_api_agente_usuario`, aplicada no start pelo entrypoint. Chaves antigas, sem usuário, continuam só com as ferramentas curadas; o usuário gera uma chave nova de Gestor. Chave de Vendedor também fica só com as curadas.
- **Auditoria**: cada escrita via MCP grava `Auditoria` com entidade `MCP`, ação `MCP_<MÉTODO>`, rota e status (sem o corpo, que pode ter certificado).
- **Correção de defeito antigo**: a chave MCP montava o escopo **sem o ambiente fiscal**, e as consultas filtram por ele. Uma empresa em PRODUÇÃO via listas vazias nas ferramentas curadas. Agora o ambiente é carregado como no chat web, no WhatsApp e no Telegram.
- **Protocolo**: negocia `2025-06-18`/`2025-03-26`/`2024-11-05`, envia `instructions` e `annotations` (somente leitura × destrutiva).
- **Validação** (local, Postgres 16 com seed):
  - `npm run test:mcp` passou. Cobre catálogo em dia, roteamento, GET, POST com confirmação e auditoria, rota com `[id]`, chave sem usuário, chave de vendedor, 403 por módulo e usuário inativo.
  - Teste HTTP no build de produção (`next start`) passou: listar, consultar configuração fiscal, baixar CSV, cadastrar fornecedor e **upload multipart de OFX**.
  - `npx tsc --noEmit` sem erros; `npm run lint` só com os 2 avisos antigos; `npm run build` ok.
- **Não testado**: emissão/cancelamento reais na SEFAZ e na Prefeitura via MCP (dependem de certificado e credenciais). O caminho é o mesmo das telas.
- **Pendente**: resolvido em 2026-12-08 (OAuth e comentários dos handlers; ver a seção abaixo).
- **Arquivos**:
  - `src/mcp/{server,erp-ops,erp-catalog-types,erp-catalog.generated,auth}.ts`;
  - `src/lib/auth/{agent-context,session}.ts`;
  - `src/app/api/erp/configuracoes/agente/chaves/route.ts`;
  - `src/components/erp/AgentApiKeys.tsx`;
  - `prisma/schema.prisma` + migration;
  - `scripts/{gerar-catalogo-mcp,test-mcp-erp}.ts`;
  - `package.json` (scripts `mcp:catalogo`, `test:mcp`);
  - `docs/MCP.md`, README, AGENTS, STATUS.
- Commit/push: `8c53bfb` no branch `claude/relaxed-sagan-gi3y9u` (ainda não está em `main`).

## 2026-12-08 — OAuth no MCP e descrição de todas as operações

- **OAuth 2.1** (spec MCP Authorization), para o claude.ai e o ChatGPT conectarem com o login do próprio usuário, sem chave:
  - descoberta: `/.well-known/oauth-protected-resource` e `/.well-known/oauth-authorization-server` (também com sufixo de caminho); o 401 do MCP traz `WWW-Authenticate` com `resource_metadata`;
  - registro dinâmico em `/api/oauth/registrar` (redirect só https, ou http em localhost);
  - consentimento em `/oauth/autorizar`, sobre o login normal (2FA incluso); o login ganhou `?voltar=` restrito a `/oauth/autorizar` (sem open redirect);
  - decisão em `/api/oauth/autorizar` (cookie SameSite=strict = proteção CSRF; `X-Frame-Options: DENY` + `frame-ancestors 'none'` contra clickjacking);
  - código de 10 min, uso único, PKCE S256 obrigatório (plain recusado), `iss` no retorno (RFC 9207);
  - token em `/api/oauth/token`: access de 1h e refresh de 30 dias, rotativo;
  - revogação RFC 7009 em `/api/oauth/revogar`.
- **Modelos** (migration aditiva `20261208120000_oauth_mcp`): `OAuthCliente` (global, sem tenant), `OAuthCodigo` e `OAuthToken` (tenant/empresa/usuário). Só hashes. Faxina automática: códigos vencidos há mais de 1 dia e clientes nunca autorizados em 7 dias.
- **Token = o usuário que autorizou**, na empresa ativa no consentimento. O MCP trata o token como chave GESTOR vinculada ao usuário: sistema completo, permissões revalidadas a cada chamada. Na auditoria, `entidadeId` = `oauth:<id>`.
- **Gestão**: Configurações → IA → "Aplicativos conectados" (lista + desconectar). Rotas `configuracoes/agente/oauth` (fora do MCP). O admin desconecta qualquer conexão; os demais usuários, só as próprias. A desconexão fica na auditoria.
- **URL pública**: `ERP_BASE` → `APP_URL` → `NEXT_PUBLIC_APP_URL` → cabeçalhos do proxy. O stack de produção já define `ERP_BASE=https://erp.sisgov.app.br`.
- **Descrições**: os 155 handlers do ERP sem comentário foram comentados (commit `e24f9a4`, +335 linhas, só comentários, conferido por diff). O catálogo agora tem descrição para as 312 operações.
- **Validação**:
  - `npm run test:mcp-oauth` passou: metadados, registro, redirect não registrado, PKCE, código reusado, cliente errado, refresh reusado, revogação, cliente confidencial e usuário desativado;
  - `npm run test:mcp` passou;
  - HTTP no build de produção passou: 401 com descoberta → registro → consentimento sem login redireciona ao login → login → tela de consentimento (com anti-iframe) → código → token → `erp_consultar` com o token → conexão listada;
  - tsc ok, lint (2 avisos antigos), build ok.
- **Não testado**: conexão real a partir do claude.ai/ChatGPT. Depende do deploy em `erp.sisgov.app.br`.
- **Pendente**: limite de taxa no registro dinâmico e no endpoint de token (hoje sem rate limit).
- **Achados ao ler as rotas** (só registrados, NÃO corrigidos; decidir prioridade):
  - **Isolamento/permissão:**
    - `createPayable` (contas a pagar) não confere se `fornecedorId`/`classificacaoId`/`contaBancariaId` pertencem ao tenant/empresa; `createReceivable` não confere `classificacaoId`;
    - `GET /api/erp/vendedores` sem `requireModulo` (expõe e-mail e comissão a qualquer logado);
    - `POST inventarios/[id]/cancelar` sem `requireModulo`;
    - `certificado-nacional` POST exige só o módulo `fiscal`, enquanto `certificado` exige admin;
    - `fiscal/onboarding` grava token CSC só com o módulo `configuracoes`;
    - `enviarEvento` do MDF-e busca a empresa sem `tenantId`;
    - `listUsuariosDaEmpresa` filtra sem `tenantId`;
    - `regras-finalidade/[id]` edita regras globais (sem empresa) do tenant.
  - **Fiscal:**
    - rejeição de cancelamento/CC-e é gravada e depois desfeita pelo rollback da transação (o motivo da SEFAZ se perde);
    - `syncNotaFiscalStatus` marca CANCELADA sem o estorno da venda;
    - MDF-e numera por max+1 contando rejeitados e não checa o prazo de 24h no cancelamento;
    - ~~`processFiscalEntry` lança no depósito fixo "Galpão LEM-1" (BA) e sobrescreve NCM/CEST do produto~~ (corrigido em 2026-12-08, ver "Agente operador");
    - outras receitas do presumido podem ser alteradas em período fechado;
    - distribuição de NFS-e usa o ambiente de emissão, e a de NF-e sempre produção.
  - **Atualização parcial apaga dados** (PUT/POST que substituem tudo):
    - `configuracoes/empresa`;
    - `fiscal/configuracao` (omitir `active` desativa);
    - `sped-fiscal/configuracao`;
    - `configuracoes/ia` (omitir `enabled` desliga);
    - `produtos/[id]` (omitir `availableStock` zera o estoque e gera ajuste).

    Pelo MCP a IA tende a mandar só o campo alterado; os comentários das rotas avisam, mas o ideal é aceitar atualização parcial.
  - **Vendas/OS:**
    - `clientes` POST aceita `status` e pula a aprovação;
    - não há rota para desbloquear cliente, e BLOQUEADO não impede venda;
    - `orcamentos/[id]/converter` não checa vencimento;
    - `os/[id]/status` não permite CANCELADA;
    - `os/[id]/faturar` descarta as opções de ISS;
    - cancelar venda com conta PARCIAL cancela sem registrar devolução.
  - **Menores:**
    - `perfis` POST sem `permissoes` dá 500;
    - texto com encoding quebrado em `downloadDistributedNfeDocument`;
    - estoque ajuste/transferência e finalizar inventário sem `usuarioId`.
- **Arquivos**:
  - `src/mcp/oauth.ts`;
  - `src/mcp/auth.ts`;
  - `src/app/api/mcp/[transport]/route.ts`;
  - `src/app/.well-known/**`;
  - `src/app/api/oauth/**`;
  - `src/app/oauth/autorizar/page.tsx`;
  - `src/app/login/page.tsx`;
  - `src/components/auth/LoginForm.tsx`;
  - `src/app/api/erp/configuracoes/agente/oauth/**`;
  - `src/components/erp/AgentApiKeys.tsx`;
  - `next.config.mjs` (cabeçalhos anti-iframe);
  - `prisma/schema.prisma` + migration;
  - `scripts/test-mcp-oauth.ts`;
  - `package.json`;
  - `docs/MCP.md`, README, STATUS.
- Commit/push: `4e43a2c` (comentários em `e24f9a4`), branch `claude/relaxed-sagan-gi3y9u`, PR #37.

## 2026-12-08 — Agente operador (entrada de notas automática)

Pedido do usuário: um agente dentro do sistema que faça sozinho as operações manuais (dar entrada na nota, lançar, vincular com pagamento, SPED), **comunicando** o que fez. Decisões do usuário: primeira rotina = entrada de notas; autonomia = automático já (só com alta confiança, o resto vira pendência); aviso = painel no ERP + WhatsApp.

- **Como funciona (rotina `ENTRADA_NOTAS`)**, a cada ciclo e por empresa com o agente ligado:
  1. pega os documentos da distribuição DF-e com XML completo já salvo (`resumo=false`, sem evento, `LISTADO`, emitidos a partir de "considerar notas desde"), até 20 por ciclo;
  2. importa só do XML salvo (`importDistributedNfeFromStoredXml`: não fala com a SEFAZ nem exige certificado; recusa NF-e cujo `<dest>` não é o CNPJ da empresa, ex.: transporte);
  3. avalia com `avaliarEntradaParaLancamento` (regras puras em `src/domains/agente-operador/entrada-notas-regras.ts`). Lança sozinho só se:
     - todo item que movimenta estoque está vinculado com confiança ≥ 90 e sem "revisar" (memória fornecedor+código ou GTIN) e tem NCM;
     - a finalidade de todo item veio do cadastro do produto, de regra De/Para ou foi manual (heurística e IA não bastam);
     - finalidade é revenda, uso/consumo, industrialização, material de serviço ou combustível (devolução, transferência, retorno, bonificação e imobilizado ficam para uma pessoa);
     - a nota não é devolução (CFOP x201/x202/x410/x411);
     - as duplicatas do XML existem, têm vencimento e fecham com o total;
     - o total está dentro do teto por nota (se configurado);
  4. lança com o mesmo `processFiscalEntry` da tela (estoque, custo médio, contas a pagar) e audita `AGENTE_OPERADOR_LANCOU`;
  5. caso contrário, deixa a entrada em conferência e registra uma PENDÊNCIA com todos os motivos.
- **Nunca cria produto novo** (o lançamento criaria produto para item sem vínculo, e isso exige preço de venda): item desconhecido = pendência.
- **Cada documento é tratado uma vez**: se a pessoa exclui a entrada (a exclusão devolve o documento para "Notas recebidas"), o agente não reimporta.
- **Pendências fecham sozinhas** quando a pessoa lança, estorna ou exclui a nota pela tela normal.
- **Comunicação**: atividade no painel; notificação no sino para quem tem o módulo `entradas-fiscais`; resumo por WhatsApp (provedor configurado da empresa) para o telefone informado. Só atividades novas são avisadas.
- **Painel** `/erp/agente-operador` (menu Suprimentos → Agente operador): ligar/desligar (só admin), teto por nota, data inicial (ao ligar sem data: 7 dias atrás), WhatsApp, "Rodar agora", lista de pendências/atividades com "Abrir", "Desfazer" (estorna a entrada pelo `reverseFiscalEntry`; vale a regra do estorno, ex.: conta já baixada impede) e "Resolvido/Descartar".
- **Rotas**:
  - `GET/PUT /api/erp/agente-operador` (PUT só admin), `POST /api/erp/agente-operador/executar`, `POST /api/erp/agente-operador/atividades/[id]` (`desfazer`/`resolver`/`descartar`). Entram no catálogo do MCP (catálogo regenerado);
  - `GET|POST /api/cron/agente-operador` com `CRON_SECRET` (header `x-cron-secret` ou `?secret=`).
- **Modelos** (migration aditiva `20261209120000_agente_operador`): `AgenteOperadorConfig` (uma linha por empresa) e `AgenteOperadorAtividade` (EXECUTADO/PENDENCIA/ERRO/DESFEITO, `@@unique([empresaId, chave])` para não duplicar).
- **Correções de pré-requisito na entrada fiscal**:
  - o lançamento usa o depósito padrão da empresa (`Deposito.padrao`, via `getDefaultDeposito`; sem nenhum, cria/usa o "Galpão LEM-1 · Estoque geral" de antes, então empresas existentes não mudam);
  - estorno, reclassificação de finalidade e troca de vínculo usam o depósito em que a própria entrada lançou (`depositoDaEntrada`), não mais o nome fixo;
  - o perfil fiscal do produto (`ProdutoFiscal`) segue a mesma regra do cadastro: NCM do XML só substitui se estiver vazio ou for da mesma posição.
- **Validação**:
  - `npm run test:agente-operador` passou: 13 casos de regra; com banco, três NF-e na distribuição (lança, pendência, destinatário errado), ciclo repetido sem duplicar, desfazer (estoque volta), pendência fechada ao excluir a nota, não reimporta, isolamento por tenant. Cria e remove os próprios dados;
  - `npm run test:mcp` passou; tsc ok; lint (2 avisos antigos); build ok;
  - HTTP no build de produção: painel 200, GET/PUT/executar/ações, 401 sem sessão e sem segredo do cron, validação do telefone.
- **Módulo por cliente** (pedido do usuário depois do primeiro commit): o agente é liberado pelo dono do SaaS em `/admin` → cliente → "Agente operador" (flag `Tenant.agenteOperadorHabilitado`, opt-in, desligada por padrão; migration aditiva `20261209130000_agente_operador_modulo`). Sem a flag:
  - o item some do menu (`HREF_FLAG`) e a página mostra "Agente operador indisponível";
  - as rotas `/api/erp/agente-operador/**` respondem 403;
  - `executarCicloEmpresa` e o cron não rodam para o cliente, mesmo com o agente ligado no painel (a configuração fica guardada).
  A leitura dessa flag é fail-closed (diferente das outras flags, que são fail-open), porque o agente age sozinho. Como SPED e loja, a troca de plano aplica o preset e desliga a flag.
- **Para ativar em produção**:
  1. deploy (migrations aditivas rodam no start);
  2. no crontab da VPS, chamar `/api/cron/agente-operador` logo depois do `/api/cron/distribuicao` (ex.: a cada hora, 10 minutos depois), com o mesmo `CRON_SECRET`;
  3. dono do SaaS libera o módulo para o cliente em `/admin`;
  4. admin do cliente liga em ERP → Agente operador.
- **Não testado**: envio real do WhatsApp e notas reais da SEFAZ (depende de produção).
- **Próximas rotinas sugeridas** (não feitas): conciliar contas a pagar com o extrato OFX ("vincular nota com pagamento"), gerar o SPED do mês e avisar, sugerir vínculo por IA nas pendências.
- **Arquivos**: `src/domains/agente-operador/*`, `src/app/api/erp/agente-operador/**`, `src/app/api/cron/agente-operador/route.ts`, `src/app/erp/agente-operador/page.tsx`, `src/components/erp/AgenteOperadorPainel.tsx`, `src/components/erp/ErpShell.tsx`, `src/lib/services/nfe-distribution.ts`, `src/domains/products/application/{fiscal-entry-use-cases,estoque-ajuste,reclassificar-finalidade-use-cases}.ts`, `scripts/test-agente-operador.ts`, `prisma/schema.prisma`, migration.
- Commit/push: `9845f7b` (depósito/NCM) e `6e92c52` (agente), no branch da PR #37.
- **Modo "só observar"** (2026-12-09, pedido para testar com segurança num cliente real como a Valleteclab): `AgenteOperadorConfig.somenteObservar` (default true). O ciclo usa `analisarNfeDistribuidaSemGravar` (`src/lib/services/nfe-distribution.ts`), que roda `importNfeXmlTx` + a avaliação dentro de uma transação e a desfaz; fica só a atividade `OBSERVADO` (chave `OBSERVADO:DFE:<documentoId>`, `detalhes.decisao` + `detalhes.itens`). Notas já observadas não são reanalisadas; ao desligar o modo, o ciclo normal ignora as observações e lança. Os documentos já tratados saem da busca antes do limite de 20 por ciclo. **Pendente:** ligar na Valleteclab em produção (liberar o módulo em /admin e ligar o agente; opcionalmente começar com "Só observar").
- **Confirmar e lançar** (2026-12-09, pedido do usuário: "o que tiver 100% de confiança ele já salva; o que não tiver, um humano só confirma e ele faz"): `confirmarPendencia` em `agente-operador-use-cases.ts`. Recusa pendência fechada, nota já lançada/estornada/excluída e item sem quantidade; para item que vira produto novo exige preço de venda (informado ou pela `margemPadraoVistaPct`/`PrazoPct` da empresa, mesma conta da tela de entrada) e grava em `precoVendaDefinido`. Depois chama `processFiscalEntry` e registra auditoria `AGENTE_PENDENCIA_CONFIRMADA`. Teto, finalidade sugerida e vínculo novo são liberados pela confirmação. Bonificação/devolução/transferência/imobilizado também podem ser confirmados (a pessoa assume). Simulação: `-- --manter --sem-confirmar` deixa a NF 1003 pendente para testar o botão.
- **Só observar** passou a opcional (default `false`) na mesma PR, antes do merge.
- **Simulação** (`scripts/simular-agente-operador.ts`, `npm run simular:agente-operador`): cria fornecedores/produtos "SIM" na empresa do seed e roda o agente em 2 dias. Dia 1: NF 1001 (fornecedor novo) vira pendência; uma pessoa vincula e lança, e o sistema aprende o vínculo. Dia 2: NF 1002 lançada sozinha (FLT-2201 → CFOP 2102, bateria com ST → 2403), NF 2001 de papelaria lançada como uso e consumo (regra De/Para, CFOP 1556, sem estoque), NF 1003 pendência (rolamento novo), NF 1004 pendência (acima do teto), NF 9001 erro (outro destinatário). `--manter` deixa os dados para ver nas telas; `--limpar` remove. Relatório em markdown em `SIM_RELATORIO`.

## 2026-12-09 — Conferência do relatório de revisão fiscal da contadora (Valleteclab, nov/2026)

Relatório de 07/12 (confronto EFD x ZIP SIEG), item a item contra o código e o registro da correção feita em 08/12 (commits 65a4bb1, 57d99f5, c83bf74 e a correção de dados):

- **§2 saídas 381/382/383 sem C170**: correto pelo Guia Prático (NF-e de emissão própria só C100+C190; `gerador.ts`). Os XMLs não vieram porque o ZIP é do SIEG; o ERP entrega em Fiscal → Pacote do contador (`/api/erp/fiscal/pacote-contador`).
- **§3 17 NF-e fora do SPED** (16 monitores Mega Byte + Gecar 213): não lançadas no ERP. Pendente do usuário lançar (ou o agente operador) e regerar o SPED.
- **§4 entradas sem XML (1721, 8048, 15209)**: emitidas em outubro, lançadas em novembro; pedir XML ao fornecedor/SIEG.
- **§5 NCM suspeitos do fornecedor**: decisão da contadora/fornecedor; o ERP não copia mais NCM de outra posição para o produto (65a4bb1).
- **§6/§7 NCM e 0200 trocados (brita, cimento, areia, gasolina)**: corrigidos nos dados (15 itens revinculados, 7 NCMs repostos) e a causa (memória fornecedor/SKU/IA apontando para outro tipo de mercadoria) bloqueada em 65a4bb1.
- **§8 CFOP**: 36676 5102→1102, 4051430 diesel 1553→1653, 678 1126→1128 corrigidos nos dados; CFOP de saída numa entrada travado e convertido com aviso no gerador. 48223 (6404, ST), 330 (uso próprio/ativo/revenda), 1807 dependem de decisão do usuário.
- **§9 origem/CST**: origem do XML no CST e CST 61 do diesel (65a4bb1).
- **§10 PIS/COFINS/IPI zerados**: por desenho só o tributo com direito a crédito vai para os campos de imposto (Lucro Presumido é cumulativo: sem crédito de PIS/COFINS). O IPI não recuperável não entrava no VL_OPR — **corrigido hoje** (linha acima).
- **§11 CT-e**: **lacuna aberta** — o ERP não importa CT-e e o bloco D sai sempre sem movimento (`gerador.ts`, D001=1). O CT-e 48669, se a Valleteclab for a tomadora, deveria ir em D100. Não implementado.

