import assert from "node:assert/strict";
import { test } from "node:test";
import { PADRAO, base, calcular, extras, formatarQuantidade, type Base } from "./calculadora";
import type { Confirmacao, ConviteFamilia, Faixa } from "./convidados";

function convite(...pessoas: [Faixa, Confirmacao][]): ConviteFamilia {
  return {
    id: "c", nome: "c", lado: "ambos", grupo: null,
    pessoas: pessoas.map(([faixa, confirmacao], i) => ({
      id: String(i), conviteId: "c", nome: String(i), faixa, idade: null, confirmacao,
      telefone: null, email: null, restricaoAlimentar: null, observacao: null, papeis: [], precisaTransporte: false, precisaHospedagem: false,
    })),
  };
}

const b = (adultos: number, criancas = 0, bebes = 0): Base => ({
  adultos, criancas, bebes, pessoas: adultos + criancas, confirmados: 0, pendentesConsiderados: 0, convites: 0,
});

test("base: confirmados inteiros, parte dos pendentes (para cima, por faixa), quem não vai fica fora", () => {
  const lista = [
    convite(["adulto", "confirmado"], ["adulto", "confirmado"], ["crianca", "confirmado"]),
    convite(["adulto", "pendente"], ["adulto", "pendente"], ["adulto", "pendente"], ["bebe", "pendente"]),
    convite(["adulto", "recusado"], ["crianca", "recusado"]),
  ];
  assert.deepEqual(base(lista, 80), { adultos: 5, criancas: 1, bebes: 1, pessoas: 6, confirmados: 3, pendentesConsiderados: 4, convites: 2 });
  assert.deepEqual(base(lista, 0), { adultos: 2, criancas: 1, bebes: 0, pessoas: 3, confirmados: 3, pendentesConsiderados: 0, convites: 1 });
  assert.equal(base(lista, 100).adultos, 5);
});

test("zero convidados: tudo zero, sem cadeiras dos noivos nem divisão por zero", () => {
  const r = calcular(b(0), PADRAO);
  assert.ok(Object.values(r).every((v) => v === 0), JSON.stringify(r));
});

test("100 adultos com os padrões", () => {
  const r = calcular(b(100), PADRAO);
  assert.equal(r.mesas, 10);
  assert.equal(r.cadeiras, 102);
  assert.equal(r.cervejaLitros, 140); // 70 que bebem × 2 L
  assert.equal(r.refrigeranteSucoLitros, 60);
  assert.equal(r.aguaLitros, 50);
  assert.equal(r.espumanteGarrafas, 17);
  assert.equal(r.geloKg, 100);
  assert.equal(r.boloKg, 10);
  assert.equal(r.doces, 400);
  assert.equal(r.bemCasados, 100);
  assert.equal(r.garcons, 7);
});

test("só crianças: sem cerveja nem espumante, mas com bolo, doces, mesas e garçons", () => {
  const r = calcular(b(0, 12, 3), PADRAO);
  assert.deepEqual([r.cervejaLitros, r.espumanteGarrafas], [0, 0]);
  assert.deepEqual([r.mesas, r.cadeiras, r.cadeirinhas, r.boloKg, r.doces, r.garcons], [2, 14, 3, 1.5, 48, 1]);
});

test("horas e perfil escalam a bebida; arredonda sempre para cima", () => {
  const longa = calcular(b(10), { ...PADRAO, horasFesta: 8, perfilBebida: "animado", bebemAlcoolPct: 100 });
  assert.equal(longa.cervejaLitros, 42); // 10 × 2 × 8/5 × 1,3 = 41,6
  assert.equal(longa.aguaLitros, 8);
  assert.equal(calcular(b(11), { ...PADRAO, pessoasPorMesa: 10 }).mesas, 2);
  assert.equal(calcular(b(1), PADRAO).boloKg, 0.5);
});

test("formatarQuantidade em pt-BR", () => {
  assert.equal(formatarQuantidade(1.5, "kg"), "1,5 kg");
  assert.equal(formatarQuantidade(1200, ""), "1.200");
});

test("lembrancinhas: por pessoa ou por convite, com margem, arredondando para cima", () => {
  assert.equal(calcular({ ...b(90, 10), convites: 40 }, PADRAO).lembrancinhas, 105); // 100 × 1,05
  assert.equal(calcular({ ...b(90, 10), convites: 40 }, { ...PADRAO, lembrancinhaPor: "convite", lembrancinhaMargemPct: 10 }).lembrancinhas, 44);
  assert.equal(calcular({ ...b(7), convites: 3 }, { ...PADRAO, lembrancinhaMargemPct: 0 }).lembrancinhas, 7);
  assert.equal(calcular(b(0), PADRAO).lembrancinhas, 0);
});

test("convites na conta: com algum confirmado inteiros; só pendentes pela porcentagem; todos recusados fora", () => {
  const lista = [
    convite(["adulto", "confirmado"], ["adulto", "recusado"]),
    convite(["adulto", "pendente"]), convite(["adulto", "pendente"]), convite(["adulto", "pendente"]),
    convite(["adulto", "recusado"]),
  ];
  assert.equal(base(lista, 50).convites, 3); // 1 + ceil(3 × 0,5)
  assert.equal(base(lista, 0).convites, 1);
});

test("extras: recreadores por crianças e bebês; transporte e hospedagem sem quem não vai", () => {
  const lista = [
    convite(["adulto", "confirmado"], ["crianca", "confirmado"]),
    convite(["adulto", "pendente"], ["bebe", "pendente"]),
    convite(["adulto", "recusado"]),
  ];
  lista[0].pessoas[0].precisaHospedagem = true; lista[0].pessoas[1].precisaHospedagem = true;
  lista[1].pessoas[0].precisaTransporte = true;
  lista[2].pessoas[0].precisaTransporte = true; lista[2].pessoas[0].precisaHospedagem = true;
  const r = extras(lista, base(lista, 100));
  assert.deepEqual(r, {
    kids: 2, recreadores: 1, transporte: 1, transporteConfirmados: 0,
    hospedagem: 2, hospedagemConfirmados: 2, hospedagemConvites: 1,
  });
  assert.equal(extras([], base([], 80)).recreadores, 0);
  assert.equal(extras([], { ...base([], 80), criancas: 17 }).recreadores, 3);
});
