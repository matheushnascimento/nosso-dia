import { expect, sql, test, visivel } from "./apoio";

test("cronograma: montar pelo modelo, editar, adicionar e imprimir por fornecedor", async ({ page, casal }) => {
  await sql`update eventos set horario_cerimonia = '17:00', horario_festa = '19:00' where id = ${casal.eventoId}`;
  const [{ id: foto }] = await sql`
    insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
    values (${casal.eventoId}, 'foto_video', 'Clique Bonito', 'contratado', 500000) returning id`;
  await sql`insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
    values (${casal.eventoId}, 'local', 'Villa Jardim', 'contratado', 900000)`;

  await page.goto("/painel");
  await visivel(page, "nav a:has-text('Dia D')").click();
  await expect(page).toHaveURL(/\/cronograma$/);
  await expect(visivel(page, "main")).toContainText("cerimônia às 17h · festa às 19h");
  await visivel(page, "button:has-text('Montar a partir do modelo')").click();

  const lista = visivel(page, "ol[aria-label='Cronograma']");
  await expect(lista.locator("> li").first()).toContainText("15h30");
  await expect(lista.locator("> li").first()).toContainText("Foto e vídeo chegam ao local da cerimônia");
  await expect(lista.locator("> li").first()).toContainText("Clique Bonito");
  // o encerramento é à 1h: madrugada, no fim
  await expect(lista.locator("> li").last()).toContainText("Encerramento da festa");
  await expect(lista.locator("> li").last()).toContainText("madrugada");
  await expect(lista.locator("li:has-text('Jantar servido')")).toContainText("Villa Jardim");
  const [{ n }] = await sql`select count(*)::int as n from cronograma_itens where evento_id = ${casal.eventoId}`;
  expect(n).toBe(15);

  // editar o início da cerimônia
  const item = lista.locator("> li:has-text('Início da cerimônia')");
  await item.locator("summary").click();
  const form = item.locator("form[aria-label='Editar Início da cerimônia']");
  await form.locator("[name=local]").fill("Capela São José");
  await form.locator("[name=responsavel]").fill("Padre Antônio");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form).toContainText("Item salvo.");
  await expect(lista.locator("> li:has-text('Início da cerimônia')")).toContainText("Capela São José · Padre Antônio");

  // novo item, ligado ao fotógrafo
  const novo = visivel(page, "form[aria-label='Novo item']");
  await novo.locator("[name=horario]").fill("10:00");
  await novo.locator("[name=titulo]").fill("Making of da noiva");
  await novo.locator("[name=fornecedor]").selectOption({ label: "Clique Bonito" });
  await novo.getByRole("button", { name: "Adicionar" }).click();
  await expect(novo).toContainText("Item adicionado.");
  await expect(novo.locator("[name=titulo]")).toHaveValue("");
  await expect(lista.locator("> li").first()).toContainText("Making of da noiva");

  // impressão só do fotógrafo
  await visivel(page, `a[href='/cronograma/imprimir?fornecedor=${foto}']`).click();
  const folha = visivel(page, "article");
  await expect(folha).toContainText("Cronograma de Clique Bonito");
  await expect(folha.locator("tbody tr")).toHaveCount(3);
  await expect(folha).not.toContainText("Jantar servido");

  // geral
  await page.goto("/cronograma/imprimir");
  await expect(visivel(page, "article tbody tr")).toHaveCount(16);

  // excluir
  await page.goto("/cronograma");
  const making = visivel(page, "ol[aria-label='Cronograma'] > li:has-text('Making of da noiva')");
  await making.locator("summary").click();
  await making.getByRole("button", { name: "Excluir item" }).click();
  await making.getByRole("button", { name: "Sim, excluir" }).click();
  await expect(visivel(page, "ol[aria-label='Cronograma']")).not.toContainText("Making of da noiva");
});

test("cronograma: sem horários, o modelo pede o horário e dá para adicionar à mão", async ({ page, casal }) => {
  await sql`update eventos set horario_cerimonia = null, horario_festa = null where id = ${casal.eventoId}`;
  await page.goto("/cronograma");
  await expect(visivel(page, "main")).toContainText("Para usar o modelo, informem o horário da cerimônia ou da festa");
  await expect(visivel(page, "button:has-text('Montar a partir do modelo')")).toHaveCount(0);
  const novo = visivel(page, "form[aria-label='Novo item']");
  await novo.locator("[name=horario]").fill("09:00");
  await novo.locator("[name=titulo]").fill("Café da manhã");
  await novo.getByRole("button", { name: "Adicionar" }).click();
  await expect(visivel(page, "ol[aria-label='Cronograma']")).toContainText("Café da manhã");
});

test("cronograma: fornecedor que não é do casamento não abre a impressão", async ({ page, casal }) => {
  const outro = await sql`select id from fornecedores where evento_id <> ${casal.eventoId} limit 1`;
  const id = outro[0]?.id ?? "00000000-0000-4000-8000-000000000000";
  await page.goto(`/cronograma/imprimir?fornecedor=${id}`);
  await expect(visivel(page, "text=Página não encontrada")).toBeVisible();
  await expect(visivel(page, "article")).toHaveCount(0);
});
