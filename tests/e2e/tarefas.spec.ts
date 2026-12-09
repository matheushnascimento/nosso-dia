import { expect, sql, test, visivel } from "./apoio";

test("criar, concluir, editar, filtrar e excluir uma tarefa", async ({ page, casal }) => {
  await page.goto("/tarefas");
  const nova = visivel(page, "form:has(button:has-text('Adicionar tarefa'))");
  await nova.getByLabel("Tarefa").fill("Provar o bolo");
  await nova.getByLabel("Categoria").selectOption("buffet");
  await nova.getByText("Data fixa").click();
  await nova.getByLabel("Data do prazo").fill("2030-03-10");
  await nova.getByLabel("Notas").fill("levar a mãe");
  await nova.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(nova.getByRole("status")).toBeVisible();
  // depois de criar, o formulário volta limpo
  await expect(nova.getByLabel("Tarefa")).toHaveValue("");

  const [t] = await sql`select id, categoria, prazo_fixo::text, descricao, status from tarefas where evento_id = ${casal.eventoId} and titulo = 'Provar o bolo'`;
  expect(t).toMatchObject({ categoria: "buffet", prazo_fixo: "2030-03-10", descricao: "levar a mãe", status: "pendente" });

  const item = visivel(page, `li#tarefa-${t.id}`);
  await expect(item).toContainText("levar a mãe");

  // concluir: vai para o grupo "Concluídas", que fica recolhido
  await item.getByRole("button", { name: "Concluir “Provar o bolo”" }).click();
  await expect(item).toBeHidden();
  expect((await sql`select status from tarefas where id = ${t.id}`)[0].status).toBe("concluida");
  await visivel(page, "summary:has-text('Concluídas')").click();
  const concluida = visivel(page, `li#tarefa-${t.id}`);
  await expect(concluida.getByText("por você")).toBeVisible();
  // desfazer
  await concluida.getByRole("button", { name: "Desmarcar “Provar o bolo”" }).click();
  await expect(item.getByRole("button", { name: "Concluir “Provar o bolo”" })).toBeVisible();

  // editar
  await item.getByRole("link", { name: "Editar" }).click();
  const edicao = item.locator("form:has(button:has-text('Salvar'))");
  await edicao.getByLabel("Tarefa").fill("Provar o bolo e os doces");
  await edicao.getByRole("button", { name: "Salvar" }).click();
  await expect(item.getByText("Provar o bolo e os doces").first()).toBeVisible();
  expect((await sql`select titulo from tarefas where id = ${t.id}`)[0].titulo).toBe("Provar o bolo e os doces");

  // filtro por categoria
  await page.goto("/tarefas?categoria=buffet");
  await expect(visivel(page, `li#tarefa-${t.id}`)).toBeVisible();
  await page.goto("/tarefas?categoria=musica");
  await expect(page.locator(`li#tarefa-${t.id}`)).toHaveCount(0);

  // excluir
  await page.goto(`/tarefas?editar=${t.id}`);
  const item2 = visivel(page, `li#tarefa-${t.id}`);
  await item2.getByRole("button", { name: "Excluir tarefa" }).click();
  await expect(page.locator(`li#tarefa-${t.id}`)).toHaveCount(0);
  expect(await sql`select 1 from tarefas where id = ${t.id}`).toHaveLength(0);
});

test("prazo inválido mostra o erro e mantém o que foi digitado", async ({ page, casal: _ }) => {
  await page.goto("/tarefas");
  const nova = visivel(page, "form:has(button:has-text('Adicionar tarefa'))");
  await nova.getByLabel("Tarefa").fill("Tarefa com erro");
  await nova.getByLabel("Notas").fill("anotação");
  await nova.getByRole("spinbutton", { name: "Dias antes do casamento" }).evaluate((i: HTMLInputElement) => {
    i.removeAttribute("max");
    i.value = "5000";
  });
  await nova.getByRole("button", { name: "Adicionar tarefa" }).click();
  await expect(nova.getByRole("alert")).toBeVisible();
  await expect(nova.getByLabel("Tarefa")).toHaveValue("Tarefa com erro");
  await expect(nova.getByLabel("Notas")).toHaveValue("anotação");
});
