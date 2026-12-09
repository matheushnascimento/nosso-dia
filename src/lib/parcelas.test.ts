import assert from "node:assert/strict";
import { test } from "node:test";
import { dividirParcelas, resumirParcelas, rotuloParcela, situacaoParcela, somarMeses, type ParcelaNova } from "./parcelas";

const plano = { total: 1_000_000, entrada: 0, vencimentoEntrada: "2027-01-10", vezes: 3, primeiroVencimento: "2027-02-10" };
const soma = (ps: ParcelaNova[]) => ps.reduce((s, p) => s + p.valor, 0);

test("divisão soma exatamente o contratado, com os centavos que sobram na última", () => {
  const r = dividirParcelas(plano) as ParcelaNova[];
  assert.deepEqual(r.map((p) => p.valor), [333_333, 333_333, 333_334]);
  assert.equal(soma(r), 1_000_000);
  assert.deepEqual(r.map((p) => p.numero), [1, 2, 3]);

  // vários totais e vezes: sempre soma exata, iguais exceto a última, que nunca fica menor
  for (const total of [1, 99, 100, 101, 1_234_567, 3_250_050, 99_999_999]) {
    for (const vezes of [1, 2, 3, 7, 12, 60]) {
      for (const entrada of [0, Math.floor(total / 3)]) {
        const ps = dividirParcelas({ ...plano, total, entrada, vezes });
        if ("erro" in ps) {
          assert.ok(total - entrada < vezes, `${total}/${vezes}`); // só recusa quando sobra menos de 1 centavo por vez
          continue;
        }
        assert.equal(soma(ps), total, `${total} em entrada ${entrada} + ${vezes}`);
        const vezesValores = ps.filter((p) => p.numero > 0).map((p) => p.valor);
        assert.ok(vezesValores.slice(0, -1).every((v) => v === vezesValores[0]));
        assert.ok(vezesValores.at(-1)! >= vezesValores[0]);
        assert.ok(ps.every((p) => p.valor > 0));
      }
    }
  }
});

test("entrada + N vezes, com vencimentos mensais", () => {
  const r = dividirParcelas({ ...plano, entrada: 300_000 }) as ParcelaNova[];
  assert.deepEqual(r, [
    { numero: 0, valor: 300_000, vencimento: "2027-01-10" },
    { numero: 1, valor: 233_333, vencimento: "2027-02-10" },
    { numero: 2, valor: 233_333, vencimento: "2027-03-10" },
    { numero: 3, valor: 233_334, vencimento: "2027-04-10" },
  ]);
  // só a entrada, à vista
  assert.deepEqual(dividirParcelas({ ...plano, entrada: 1_000_000, vezes: 0 }), [{ numero: 0, valor: 1_000_000, vencimento: "2027-01-10" }]);
});

test("recusa planos que não fecham", () => {
  const erro = (p: Partial<typeof plano>) => "erro" in (dividirParcelas({ ...plano, ...p }) as object);
  assert.ok(erro({ total: 0 }));
  assert.ok(erro({ entrada: 2_000_000 }));
  assert.ok(erro({ entrada: -1 }));
  assert.ok(erro({ vezes: 0 }));
  assert.ok(erro({ vezes: 61 }));
  assert.ok(erro({ vezes: 1.5 }));
  assert.ok(erro({ entrada: 1_000_000, vezes: 2 }));
  assert.ok(erro({ total: 2, vezes: 3 }));
  assert.ok(erro({ primeiroVencimento: "2027-02-30" }));
  assert.ok(erro({ entrada: 10, vencimentoEntrada: "" }));
});

test("somar meses mantém o dia e cai no último dia quando o mês é curto", () => {
  assert.equal(somarMeses("2027-01-31", 1), "2027-02-28");
  assert.equal(somarMeses("2028-01-31", 1), "2028-02-29");
  assert.equal(somarMeses("2027-01-31", 2), "2027-03-31");
  assert.equal(somarMeses("2027-11-15", 3), "2028-02-15");
  assert.equal(somarMeses("2027-05-10", 0), "2027-05-10");
  const r = dividirParcelas({ ...plano, primeiroVencimento: "2027-01-31", vezes: 4 }) as ParcelaNova[];
  assert.deepEqual(r.map((p) => p.vencimento), ["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
});

test("situação e resumo", () => {
  const hoje = "2027-02-01";
  assert.equal(situacaoParcela({ vencimento: "2027-01-31", pagaEm: null }, hoje), "atrasada");
  assert.equal(situacaoParcela({ vencimento: "2027-01-31", pagaEm: "2027-01-30" }, hoje), "paga");
  assert.equal(situacaoParcela({ vencimento: "2027-02-01", pagaEm: null }, hoje), "vence_logo");
  assert.equal(situacaoParcela({ vencimento: "2027-02-08", pagaEm: null }, hoje), "vence_logo");
  assert.equal(situacaoParcela({ vencimento: "2027-02-09", pagaEm: null }, hoje), "a_vencer");
  assert.deepEqual(
    resumirParcelas(
      [
        { valor: 100, vencimento: "2027-01-10", pagaEm: "2027-01-10" },
        { valor: 200, vencimento: "2027-01-20", pagaEm: null },
        { valor: 300, vencimento: "2027-03-20", pagaEm: null },
      ],
      hoje,
    ),
    { total: 600, pago: 100, aPagar: 500, atrasado: 200, quantidade: 3, pagas: 1 },
  );
  assert.equal(rotuloParcela(0, 3), "Entrada");
  assert.equal(rotuloParcela(2, 3), "2/3");
});

test("somar dias atravessa mês e ano", async () => {
  const { somarDiasISO } = await import("./datas");
  assert.equal(somarDiasISO("2027-12-25", 10), "2028-01-04");
  assert.equal(somarDiasISO("2028-03-01", -1), "2028-02-29");
});
