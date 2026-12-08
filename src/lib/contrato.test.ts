import assert from "node:assert/strict";
import { test } from "node:test";
import { ehItemDoContrato, formatarTamanho, itensDoContrato, nomeParaCaminho, pastaDoFornecedor, progressoRevisao } from "./contrato";

test("itens: os comuns para todos e os da categoria por cima, sem chave repetida", () => {
  const local = itensDoContrato("local");
  const outros = itensDoContrato("outros");
  assert.ok(local.length > outros.length);
  assert.ok(outros.every((i) => local.some((l) => l.item === i.item)));
  for (const cat of ["local", "buffet", "bebidas", "foto_video", "musica", "decoracao", "assessoria", "trajes"] as const) {
    const chaves = itensDoContrato(cat).map((i) => i.item);
    assert.equal(new Set(chaves).size, chaves.length, cat);
    assert.ok(chaves.every((c) => /^[a-z0-9_]{1,40}$/.test(c)), cat); // o check do banco
  }
  assert.equal(ehItemDoContrato("buffet", "buf_minimo"), true);
  assert.equal(ehItemDoContrato("foto_video", "buf_minimo"), false);
});

test("progresso ignora itens de outra categoria", () => {
  const todos = itensDoContrato("musica").map((i) => i.item);
  assert.deepEqual(progressoRevisao("musica", [...todos, "buf_minimo"]), { feitos: todos.length, total: todos.length, completo: true });
  assert.equal(progressoRevisao("musica", ["multa"]).feitos, 1);
  assert.equal(progressoRevisao("musica", []).completo, false);
});

test("nome do arquivo para o caminho e pasta do fornecedor", () => {
  assert.equal(nomeParaCaminho("Contrato Buffet São João (v2).PDF"), "contrato-buffet-sao-joao-v2.pdf");
  assert.equal(nomeParaCaminho("../../etc/passwd"), "etc-passwd");
  assert.equal(nomeParaCaminho("foto"), "foto");
  assert.equal(nomeParaCaminho("???.pdf"), "arquivo.pdf");
  assert.equal(pastaDoFornecedor("e", "f"), "eventos/e/fornecedores/f/");
});

test("tamanho legível", () => {
  assert.equal(formatarTamanho(500), "1 KB");
  assert.equal(formatarTamanho(2.5 * 1024 * 1024), "2,5 MB");
});
