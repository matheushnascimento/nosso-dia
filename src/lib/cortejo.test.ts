import assert from "node:assert/strict";
import { test } from "node:test";
import { entradas, juntarNomes, ordenar, papeisDaEntrada, resumoTrajes, type MembroCortejo } from "./cortejo";

function m(nome: string, extra: Partial<MembroCortejo> = {}): MembroCortejo {
  return {
    pessoaId: nome, nome, papel: "padrinho", traje: "pendente", ordem: null,
    juntoAnterior: false, nota: null, recusou: false, ...extra,
  };
}

test("ordenar: posição escolhida primeiro; sem posição no fim, na ordem de chegada", () => {
  const r = ordenar([m("A"), m("B", { ordem: 2 }), m("C"), m("D", { ordem: 1 })]);
  assert.deepEqual(r.map((x) => x.nome), ["D", "B", "A", "C"]);
});

test("entradas: junta com o anterior; a primeira pessoa sempre abre uma entrada", () => {
  const r = entradas([m("Gil", { juntoAnterior: true }), m("Rita", { juntoAnterior: true }), m("Lia"), m("Téo", { juntoAnterior: true })]);
  assert.deepEqual(r.map((g) => g.map((x) => x.nome)), [["Gil", "Rita"], ["Lia", "Téo"]]);
  assert.deepEqual(entradas([]), []);
});

test("nomes e papéis da entrada", () => {
  assert.equal(juntarNomes(["Gil"]), "Gil");
  assert.equal(juntarNomes(["Gil", "Rita", "Lia"]), "Gil, Rita e Lia");
  assert.equal(papeisDaEntrada([m("Gil"), m("Rita", { papel: "madrinha" })]), "padrinho e madrinha");
  assert.equal(papeisDaEntrada([m("Lia", { papel: "daminha" }), m("Bia", { papel: "daminha" })]), "daminhas");
  assert.equal(papeisDaEntrada([m("Téo", { papel: "pajem" })]), "pajem");
});

test("resumo das situações do traje", () => {
  assert.deepEqual(resumoTrajes([m("A"), m("B", { traje: "provou" }), m("C", { traje: "provou" })]), {
    pendente: 1, avisada: 0, providenciou: 0, provou: 2,
  });
});
