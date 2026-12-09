import type { Page } from "@playwright/test";
import { expect, sql, test, visivel } from "./apoio";

async function adicionar(page: Page, nomes: string[], faixa = "adulto") {
  const form = visivel(page, "form:has(textarea[name=nomes])");
  await form.locator("[name=nomes]").fill(nomes.join("\n"));
  await form.locator("[name=faixa]").selectOption(faixa);
  await form.getByRole("button", { name: "Adicionar" }).click();
  // espera a mensagem deste envio (o formulário remonta depois de cada um)
  await expect(form.getByRole("status")).toHaveText(new RegExp(`^“${nomes[0]}[^”]*” adicionado`));
  await expect(form.locator("[name=nomes]")).toHaveValue("");
}

const valor = (page: Page, rotulo: string) => visivel(page, `dl div:has(> dt:text-is("${rotulo}")) dd`).first();

test("calculadora: quantidades a partir da lista e parâmetros ajustáveis", async ({ page, casal }) => {
  await page.goto("/convidados/calculadora");
  await expect(visivel(page, "text=0 convidados na conta")).toBeVisible();

  await page.goto("/convidados");
  await adicionar(page, Array.from({ length: 10 }, (_, i) => `Confirmado ${i + 1}`));
  await adicionar(page, Array.from({ length: 5 }, (_, i) => `Pendente ${i + 1}`));
  await adicionar(page, ["Lia", "Téo"], "crianca");
  await adicionar(page, ["Bebel"], "bebe");
  await adicionar(page, ["Não Vai"]);
  await sql`update pessoas set confirmacao = 'confirmado'
             where evento_id = ${casal.eventoId} and (nome like 'Confirmado%' or nome in ('Lia', 'Téo', 'Bebel'))`;
  await sql`update pessoas set confirmacao = 'recusado' where evento_id = ${casal.eventoId} and nome = 'Não Vai'`;

  await page.goto("/convidados/calculadora");
  await expect(visivel(page, "text=16 convidados na conta")).toBeVisible();
  await expect(visivel(page, "text=13 confirmados + 4 dos pendentes (80%)")).toBeVisible();
  const esperado: Record<string, string> = {
    "Mesas de convidados": "2",
    Cadeiras: "18",
    "Cadeirões de bebê": "1",
    Cerveja: "20 L",
    "Espumante para o brinde": "3 garrafas",
    Gelo: "16 kg",
    "Bem-casados": "16",
    Garçons: "2",
  };
  for (const [rotulo, v] of Object.entries(esperado)) await expect(valor(page, rotulo), rotulo).toHaveText(v);

  // ajustar parâmetros: fica gravado e recalcula
  await visivel(page, "[name=pessoasPorMesa]").fill("8");
  await visivel(page, "[name=pendentesPct]").fill("100");
  await visivel(page, "button:has-text('Recalcular')").click();
  await expect(visivel(page, "text=17 convidados na conta")).toBeVisible();
  await expect(valor(page, "Mesas de convidados")).toHaveText("3");
  const [parametros] = await sql`select pessoas_por_mesa, pendentes_pct from calculadora_parametros where evento_id = ${casal.eventoId}`;
  expect(parametros).toMatchObject({ pessoas_por_mesa: 8, pendentes_pct: 100 });

  // valor fora do limite é recusado no servidor
  await visivel(page, "[name=horasFesta]").evaluate((i: HTMLInputElement) => {
    i.removeAttribute("max");
    i.value = "30";
  });
  await visivel(page, "button:has-text('Recalcular')").click();
  await expect(visivel(page, "text=Horas de festa: use um número inteiro de 1 a 14.")).toBeVisible();

  await visivel(page, "button:has-text('Voltar aos padrões')").click();
  await expect(visivel(page, "text=16 convidados na conta")).toBeVisible();
  expect(await sql`select 1 from calculadora_parametros where evento_id = ${casal.eventoId}`).toHaveLength(0);
});
