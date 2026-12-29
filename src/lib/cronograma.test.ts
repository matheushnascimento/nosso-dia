import assert from "node:assert/strict";
import { test } from "node:test";
import { MODELO, lerItem, montarModelo, ordenarItens, posicaoNoDia, rotuloHora } from "./cronograma";

test("ordenarItens: madrugada vem depois da festa; empate pelo título", () => {
  const itens = [
    { horario: "01:30", titulo: "Fim" },
    { horario: "16:00", titulo: "Cerimônia" },
    { horario: "09:00", titulo: "Cabelo" },
    { horario: "16:00", titulo: "Bênção" },
    { horario: "23:00", titulo: "Bolo" },
  ];
  assert.deepEqual(
    ordenarItens(itens).map((i) => i.titulo),
    ["Cabelo", "Bênção", "Cerimônia", "Bolo", "Fim"],
  );
  assert.ok(posicaoNoDia("04:59") > posicaoNoDia("23:59"));
  assert.ok(posicaoNoDia("05:00") < posicaoNoDia("06:00"));
});

test("rotuloHora", () => {
  assert.equal(rotuloHora("16:00"), "16h");
  assert.equal(rotuloHora("09:30"), "9h30");
});

test("montarModelo: horários relativos à cerimônia e à festa, virando a meia-noite", () => {
  const itens = montarModelo({ cerimonia: "17:00", festa: "19:00" }, [])!;
  const h = Object.fromEntries(itens.map((i) => [i.modelo, i.horario]));
  assert.equal(h.foto_chegada, "15:30");
  assert.equal(h.cerimonia_inicio, "17:00");
  assert.equal(h.festa_recepcao, "19:00");
  assert.equal(h.encerramento, "01:00");
  assert.equal(itens.length, MODELO.length);
  assert.ok(itens.every((i) => i.fornecedorId === null && i.local === null));
});

test("montarModelo: sem um dos horários usa 1h de intervalo; sem nenhum, null", () => {
  const soCerimonia = montarModelo({ cerimonia: "16:00", festa: null }, [])!;
  assert.equal(soCerimonia.find((i) => i.modelo === "festa_recepcao")!.horario, "17:00");
  const soFesta = montarModelo({ cerimonia: null, festa: "20:00" }, [])!;
  assert.equal(soFesta.find((i) => i.modelo === "cerimonia_inicio")!.horario, "19:00");
  assert.equal(montarModelo({ cerimonia: null, festa: null }, []), null);
});

test("montarModelo: liga ao fornecedor contratado da categoria e põe a festa no espaço", () => {
  const itens = montarModelo({ cerimonia: "16:00", festa: "18:00" }, [
    { id: "b2", nome: "Zeca Buffet", categoria: "buffet" },
    { id: "b1", nome: "Ana Buffet", categoria: "buffet" },
    { id: "e", nome: "Villa Jardim", categoria: "local" },
  ])!;
  const jantar = itens.find((i) => i.modelo === "jantar")!;
  assert.equal(jantar.fornecedorId, "b1");
  assert.equal(jantar.local, "Villa Jardim");
  assert.equal(itens.find((i) => i.modelo === "cerimonia_inicio")!.local, null);
  assert.equal(itens.find((i) => i.modelo === "padrinhos_chegam")!.responsavel, "Padrinhos");
});

test("lerItem: valida e limpa", () => {
  const base = { horario: "16:00", titulo: " Cerimônia ", local: "", responsavel: " Júlia ", fornecedor: "", notas: "" };
  assert.deepEqual(lerItem(base), { horario: "16:00", titulo: "Cerimônia", local: null, responsavel: "Júlia", fornecedorId: null, notas: null });
  assert.deepEqual(lerItem({ ...base, horario: "" }), { erro: "Informe o horário." });
  assert.deepEqual(lerItem({ ...base, horario: "25:00" }), { erro: "Informe o horário." });
  assert.deepEqual(lerItem({ ...base, titulo: "  " }), { erro: "Diga o que acontece nesse horário." });
  assert.equal((lerItem({ ...base, horario: "16:00:00" }) as { horario: string }).horario, "16:00");
});
