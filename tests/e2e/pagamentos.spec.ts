import { expect, sql, test, visivel } from "./apoio";

const hojeSP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

test("parcelas: gerar o plano, marcar pagamentos e ver no orçamento e no painel", async ({ page, casal }) => {
  await sql`update eventos set orcamento_total_centavos = 5000000 where id = ${casal.eventoId}`;
  const [{ id }] = await sql`
    insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
    values (${casal.eventoId}, 'buffet', 'Buffet Parcelado', 'contratado', 1000000) returning id`;

  await page.goto(`/fornecedores/${id}`);
  const secao = visivel(page, "#pagamentos");
  await expect(secao).toContainText("Dividam os R$ 10.000,00 contratados");

  // prévia enquanto digita
  await secao.locator("[name=entrada]").fill("3.000,00");
  await secao.locator("[name=vezes]").fill("3");
  await expect(secao).toContainText("Fica: entrada de R$ 3.000,00 + 2 × R$ 2.333,33 e a última de R$ 2.333,34.");
  await secao.getByRole("button", { name: "Gerar parcelas" }).click();
  // o formulário dá lugar à lista de parcelas
  await expect(visivel(page, "button[aria-label='Marcar como paga: 3/3']")).toBeVisible();

  const parcelas = await sql`select numero, valor_centavos::int as v from parcelas where fornecedor_id = ${id} order by numero`;
  expect(parcelas.map((p) => p.v)).toEqual([300000, 233333, 233333, 233334]);

  // pagar a entrada
  await visivel(page, "button[aria-label='Marcar como paga: Entrada']").click();
  await expect(visivel(page, "button[aria-label='Desmarcar pagamento: Entrada']")).toBeVisible();
  await expect(visivel(page, "text=R$ 3.000,00 pago de R$ 10.000,00")).toBeVisible();
  const [entrada] = await sql`select paga_em::text from parcelas where fornecedor_id = ${id} and numero = 0`;
  expect(entrada.paga_em).toBe(hojeSP());
  // com parcela paga, não dá para refazer nem apagar o plano
  await expect(visivel(page, "text=Refazer o plano de parcelas")).toHaveCount(0);

  // orçamento: pago no total e na categoria
  await page.goto("/orcamento");
  await expect(visivel(page, "dl div:has(> dt:text-is('Pago')) dd")).toHaveText("R$ 3.000");
  await expect(visivel(page, "text=(R$ 3.000,00 pago)")).toBeVisible();

  // painel: uma parcela atrasada aparece em destaque
  await sql`update parcelas set vencimento = current_date - 3 where fornecedor_id = ${id} and numero = 1`;
  await page.goto("/painel");
  const pagamentos = visivel(page, "#pagamentos");
  await expect(pagamentos).toContainText("1 atrasado");
  await expect(pagamentos).toContainText("Buffet Parcelado");
  await expect(pagamentos.getByText("atrasada")).toBeVisible();

  // desfazer o pagamento e apagar o plano
  await page.goto(`/fornecedores/${id}`);
  await visivel(page, "button[aria-label='Desmarcar pagamento: Entrada']").click();
  await expect(visivel(page, "button[aria-label='Marcar como paga: Entrada']")).toBeVisible();
  await visivel(page, "button:has-text('Apagar parcelas')").click();
  await visivel(page, "button:has-text('Sim, excluir')").click();
  await expect(visivel(page, "button:has-text('Gerar parcelas')")).toBeVisible();
  expect(await sql`select 1 from parcelas where fornecedor_id = ${id}`).toHaveLength(0);
});

test("parcelas: plano que não fecha mostra o erro e mantém o que foi digitado", async ({ page, casal }) => {
  const [{ id }] = await sql`
    insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
    values (${casal.eventoId}, 'musica', 'Banda', 'contratado', 100000) returning id`;
  await page.goto(`/fornecedores/${id}`);
  await visivel(page, "[name=entrada]").fill("2.000,00");
  await expect(visivel(page, "text=A entrada não pode passar do valor contratado.")).toBeVisible();
  await visivel(page, "button:has-text('Gerar parcelas')").click();
  await expect(visivel(page, "[role=alert]:has-text('A entrada não pode passar do valor contratado.')")).toBeVisible();
  await expect(visivel(page, "[name=entrada]")).toHaveValue("2.000,00");
  expect(await sql`select 1 from parcelas where fornecedor_id = ${id}`).toHaveLength(0);

});
