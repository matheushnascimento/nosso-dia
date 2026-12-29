import assert from "node:assert/strict";
import { test } from "node:test";
import { aDescartar, linhasDeCampos, menorOrcado } from "./comparador";
import { formatarBRL } from "./formato";
import type { StatusFornecedor } from "./rotulos";

const f = (id: string, valorOrcado: number | null, status: StatusFornecedor = "orcamento_recebido", detalhes: Record<string, unknown> = {}) => ({
  id,
  nome: id,
  status,
  valorOrcado,
  detalhes,
});

test("linhasDeCampos: campos da categoria na ordem, com o texto de cada fornecedor; some o que ninguém preencheu", () => {
  const linhas = linhasDeCampos("buffet", [
    f("a", 1, "pesquisando", { preco_por_pessoa: 15000, tipo_servico: "volante" }),
    f("b", 2, "pesquisando", { preco_por_pessoa: 18000, inclusos: ["bolo", "doces"] }),
  ]);
  assert.deepEqual(linhas, [
    { rotulo: "Preço por pessoa", valores: [formatarBRL(15000), formatarBRL(18000)] },
    { rotulo: "Tipo de serviço", valores: ["Volante", null] },
    { rotulo: "Inclusos", valores: [null, "Bolo, Doces"] },
  ]);
});

test("linhasDeCampos: categoria sem campos próprios não tem linhas", () => {
  assert.deepEqual(linhasDeCampos("trajes", [f("a", 1)]), []);
});

test("menorOrcado: destaca o menor valor (empate destaca os dois)", () => {
  assert.deepEqual(menorOrcado([f("a", 500), f("b", 300), f("c", null)]), new Set(["b"]));
  assert.deepEqual(menorOrcado([f("a", 300), f("b", 300), f("c", 400)]), new Set(["a", "b"]));
});

test("menorOrcado: sem dois valores, ou todos iguais, não destaca ninguém", () => {
  assert.equal(menorOrcado([f("a", 300), f("b", null)]).size, 0);
  assert.equal(menorOrcado([f("a", 300), f("b", 300)]).size, 0);
});

test("aDescartar: só os outros ainda em negociação", () => {
  const lista = [f("a", 1, "pesquisando"), f("b", 1, "visita"), f("c", 1, "contratado"), f("d", 1, "descartado"), f("e", 1, "orcamento_pedido")];
  assert.deepEqual(
    aDescartar(lista, "a").map((x) => x.id),
    ["b", "e"],
  );
});
