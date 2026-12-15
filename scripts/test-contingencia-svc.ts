/**
 * Teste da contingência SVC da NF-e — SEM REDE, SEM BANCO.
 * O que importa: só ir para a SVC quando é SEGURO (a nota não saiu daqui), senão o mesmo número
 * pode acabar autorizado duas vezes.
 */
import { chaveEmitidaEmSvc, dataHoraBrasilia, falhouAntesDoEnvio, justificativaContingencia, tpEmisDaChave } from "../src/domains/fiscal/providers/sefaz/contingencia";
import { resolveSvcEndpoints } from "../src/domains/fiscal/providers/sefaz/endpoints";

let falhas = 0;
function conferir(titulo: string, obtido: unknown, esperado: unknown) {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!ok) falhas += 1;
  console.log(`${ok ? "ok  " : "FALHA"} ${titulo}`);
  if (!ok) console.log(`      esperado ${JSON.stringify(esperado)}\n      obtido   ${JSON.stringify(obtido)}`);
}
const erro = (code: string, syscall = "connect") => Object.assign(new Error(code), { code, syscall });

// Seguro: nada saiu daqui.
conferir("conexão recusada (o caso da SEFAZ-BA) vai para a SVC", falhouAntesDoEnvio(erro("ECONNREFUSED")), true);
conferir("servidor não encontrado (DNS) vai para a SVC", falhouAntesDoEnvio(erro("ENOTFOUND", "getaddrinfo")), true);
conferir("rede inalcançável vai para a SVC", falhouAntesDoEnvio(erro("EHOSTUNREACH")), true);
conferir("tempo esgotado no CONNECT vai para a SVC", falhouAntesDoEnvio(erro("ETIMEDOUT", "connect")), true);
// Não seguro: a nota pode ter chegado.
conferir("tempo esgotado na LEITURA não vai (a UF pode ter autorizado)", falhouAntesDoEnvio(erro("ETIMEDOUT", "read")), false);
conferir("conexão derrubada no meio não vai", falhouAntesDoEnvio(erro("ECONNRESET", "read")), false);
conferir("erro sem código não vai", falhouAntesDoEnvio(new Error("timeout")), false);
conferir("nada não vai", falhouAntesDoEnvio(null), false);

// SVC por UF: a Bahia usa a SVC-RS (tpEmis 7).
const ba = resolveSvcEndpoints("BA", "PRODUCAO");
conferir("BA usa SVC-RS", ba?.nome, "SVC-RS");
conferir("SVC-RS é tpEmis 7", ba?.tpEmis, "7");
conferir("SVC-RS autoriza no host da SVRS", ba?.endpoints.autorizacao, "https://nfe.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx");
conferir("SVC-RS homologação no host de homologação", resolveSvcEndpoints("BA", "HOMOLOGACAO")?.endpoints.autorizacao, "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx");
conferir("UF da SVC-AN ainda não suportada devolve null", resolveSvcEndpoints("SP", "PRODUCAO"), null);

// Chave: o tpEmis é o 35º dígito.
const chaveNormal = "29261115130181000148550010000003871000003873";
const chaveSvc = "29261115130181000148550010000003877000003873";
conferir("tpEmis da chave normal é 1", tpEmisDaChave(chaveNormal), "1");
conferir("chave com tpEmis 7 é de SVC", chaveEmitidaEmSvc(chaveSvc), true);
conferir("chave normal não é de SVC", chaveEmitidaEmSvc(chaveNormal), false);

// Formatos do leiaute.
conferir("dhCont no fuso de Brasília", dataHoraBrasilia(new Date("2026-12-14T15:30:05Z")), "2026-12-14T12:30:05-03:00");
const xJust = justificativaContingencia("ba", "SVC-RS");
conferir("xJust tem de 15 a 256 caracteres", xJust.length >= 15 && xJust.length <= 256, true);
conferir("xJust cita a UF", xJust.includes("SEFAZ BA"), true);

console.log(falhas === 0 ? "\nTodos os casos passaram." : `\n${falhas} caso(s) com falha.`);
process.exit(falhas === 0 ? 0 : 1);
