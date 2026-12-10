import assert from "node:assert/strict";
import { test } from "node:test";
import type { Email } from "./email";
import { agruparLembretes, montarEmail, processarLembretes, type LinhaLembrete } from "./lembretes";

const hoje = "2027-03-10";
const ana = { usuario_id: "a", email: "ana@x.com", nome: "Ana Souza", evento: "Ana & Bruno" };
const linhas: LinhaLembrete[] = [
  { ...ana, tipo: "parcela", titulo: "Buffet · parcela 2/3", valor_centavos: "233333", data: "2027-03-12" },
  { ...ana, tipo: "parcela", titulo: "Buffet · entrada", valor_centavos: 300000, data: "2027-03-08" },
  { ...ana, tipo: "parcela", titulo: "Banda · parcela 1/2", valor_centavos: 50000, data: "2027-03-10" },
  { ...ana, tipo: "tarefa", titulo: "Provar o bolo", valor_centavos: null, data: "2027-03-01" },
  { usuario_id: "b", email: "bruno@x.com", nome: "Bruno", evento: "Ana & Bruno", tipo: "tarefa", titulo: "Ternos", valor_centavos: null, data: "2027-02-20" },
];

test("agrupa por pessoa e separa vencidas, próximas e tarefas", () => {
  const [a, b] = agruparLembretes(linhas, hoje);
  assert.equal(a.usuarioId, "a");
  assert.deepEqual(a.parcelasVencidas.map((i) => i.titulo), ["Buffet · entrada"]);
  assert.deepEqual(a.parcelasProximas.map((i) => i.titulo), ["Banda · parcela 1/2", "Buffet · parcela 2/3"]);
  assert.equal(a.parcelasProximas[1].valor, 233333);
  assert.deepEqual(b.tarefas.map((i) => i.titulo), ["Ternos"]);
  assert.equal(agruparLembretes([], hoje).length, 0);
});

test("e-mail: assunto com o resumo, listas e link para desligar", () => {
  const [a] = agruparLembretes(linhas, hoje);
  const e = montarEmail(a, hoje, "https://nossodia.exemplo");
  assert.equal(e.para, "ana@x.com");
  assert.equal(e.assunto, "Nosso Dia · 1 pagamento vencido, 2 pagamentos esta semana, 1 tarefa atrasada");
  assert.equal(e.titulo, "Ana & Bruno");
  assert.ok(e.paragrafos[0].startsWith("Oi, Ana."));
  assert.deepEqual(e.secoes?.map((s) => s.titulo), ["Pagamentos vencidos", "Pagamentos dos próximos 7 dias", "Tarefas atrasadas"]);
  assert.match(e.secoes![0].itens[0], /^Buffet · entrada: R\$\s3\.000,00, venceu em 8 de mar$/);
  assert.match(e.secoes![1].itens[0], /^Banda · parcela 1\/2: R\$\s500,00, vence hoje$/);
  assert.equal(e.secoes![2].itens[0], "Provar o bolo (prazo: 1 de mar)");
  assert.ok(e.rodape?.includes("https://nossodia.exemplo/configuracoes#lembretes"));
  assert.equal(e.botao.link, "https://nossodia.exemplo/painel");
});

test("muitas tarefas: lista as 10 primeiras e resume o resto", () => {
  const muitas = Array.from({ length: 13 }, (_, i) => ({ ...ana, tipo: "tarefa", titulo: `T${String(i).padStart(2, "0")}`, valor_centavos: null, data: "2027-03-01" }));
  const e = montarEmail(agruparLembretes(muitas, hoje)[0], hoje, "https://x");
  assert.equal(e.secoes![0].itens.length, 11);
  assert.equal(e.secoes![0].itens.at(-1), "e mais 3 tarefas");
});

test("envio: uma vez por dia; falha libera para tentar de novo", async () => {
  const lembretes = agruparLembretes(linhas, hoje);
  const marcados = new Set<string>();
  const enviados: Email[] = [];
  let falhar = "b";
  const deps = {
    marcar: async (u: string, d: string) => (marcados.has(u + d) ? false : (marcados.add(u + d), true)),
    desmarcar: async (u: string, d: string) => void marcados.delete(u + d),
    enviar: async (e: Email) => (e.para.startsWith(falhar) ? false : (enviados.push(e), true)),
  };
  assert.deepEqual(await processarLembretes(lembretes, hoje, "https://x", deps), { pessoas: 2, enviados: 1, jaEnviados: 0, falhas: 1 });
  // segunda execução no mesmo dia: Ana não recebe de novo; Bruno (que falhou) tenta outra vez
  falhar = "nada";
  assert.deepEqual(await processarLembretes(lembretes, hoje, "https://x", deps), { pessoas: 2, enviados: 1, jaEnviados: 1, falhas: 0 });
  assert.deepEqual(enviados.map((e) => e.para), ["ana@x.com", "bruno@x.com"]);
  // terceira: ninguém
  assert.deepEqual(await processarLembretes(lembretes, hoje, "https://x", deps), { pessoas: 2, enviados: 0, jaEnviados: 2, falhas: 0 });
  // erro lançado no envio conta como falha e libera o dia
  const comErro = { ...deps, enviar: async () => { throw new Error("rede"); } };
  assert.deepEqual(await processarLembretes(lembretes, "2027-03-11", "https://x", comErro), { pessoas: 2, enviados: 0, jaEnviados: 0, falhas: 2 });
  assert.ok(!marcados.has("a2027-03-11"));
});
