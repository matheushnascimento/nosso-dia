import { expect, sql, test, visivel } from "./apoio";

test("adicionar convite, confirmar presença, editar pessoa e excluir com confirmação", async ({ page, casal }) => {
  await page.goto("/convidados");
  await expect(visivel(page, "text=Nenhum convidado ainda")).toBeVisible();

  const novo = visivel(page, "form:has(textarea[name=nomes])");
  await novo.locator("[name=nomes]").fill("Maria Lima\nPedro Lima\nLia Lima");
  await novo.locator("[name=nome_convite]").fill("Família Lima");
  await novo.getByRole("button", { name: "Adicionar" }).click();
  await expect(novo.getByRole("status")).toHaveText("“Família Lima” adicionado (3 pessoas).");

  const [convite] = await sql`select id from convites_familia where evento_id = ${casal.eventoId} and nome = 'Família Lima'`;
  expect(convite).toBeTruthy();

  // confirmação pela lista
  const maria = visivel(page, "[role=group][aria-label='Confirmação de Maria Lima']");
  await maria.getByRole("button", { name: "Confirmado" }).click();
  await expect(maria.getByRole("button", { name: "Confirmado" })).toHaveAttribute("aria-pressed", "true");
  expect((await sql`select confirmacao from pessoas where nome = 'Maria Lima' and evento_id = ${casal.eventoId}`)[0].confirmacao).toBe("confirmado");

  // filtro
  await page.goto("/convidados?confirmacao=confirmado");
  await expect(visivel(page, "text=Maria Lima")).toBeVisible();
  await expect(visivel(page, "text=Pedro Lima")).toHaveCount(0);

  // página do convite: editar a pessoa (faixa, idade, papel)
  await page.goto(`/convidados/${convite.id}`);
  const pedro = visivel(page, "form:has(input[name=nome][value='Pedro Lima'])");
  await pedro.locator("[name=faixa]").selectOption("crianca");
  await pedro.locator("[name=idade]").fill("8");
  await pedro.locator("input[name=papeis][value=pajem]").check();
  await pedro.getByRole("button", { name: "Salvar" }).click();
  await expect(visivel(page, "text=Pedro Lima: salvo.")).toBeVisible();
  const [p] = await sql`
    select p.faixa, p.idade, array_agg(pp.papel) as papeis
      from pessoas p left join pessoa_papeis pp on pp.pessoa_id = p.id
     where p.nome = 'Pedro Lima' and p.evento_id = ${casal.eventoId} group by p.id`;
  expect(p).toMatchObject({ faixa: "crianca", idade: 8, papeis: ["pajem"] });

  // adicionar mais alguém ao convite
  const mais = visivel(page, "form:has(input[name=convite_id])");
  await mais.locator("[name=nome]").fill("Téo Lima");
  await mais.getByRole("button", { name: "Adicionar ao convite" }).click();
  await expect(visivel(page, "text=Téo Lima adicionado ao convite.")).toBeVisible();

  // excluir: cancelar não apaga; confirmar apaga
  await visivel(page, "button:has-text('Excluir Lia Lima')").click();
  await expect(visivel(page, "text=Excluir Lia Lima?")).toBeVisible();
  await visivel(page, "button:has-text('Cancelar')").click();
  await expect(visivel(page, "button:has-text('Excluir Lia Lima')")).toBeVisible();
  await visivel(page, "button:has-text('Excluir Lia Lima')").click();
  await visivel(page, "button:has-text('Sim, excluir')").click();
  await expect(visivel(page, "form:has(input[name=nome][value='Lia Lima'])")).toHaveCount(0);

  const nomes = await sql`select nome from pessoas where evento_id = ${casal.eventoId} order by nome`;
  expect(nomes.map((n) => n.nome)).toEqual(["Maria Lima", "Pedro Lima", "Téo Lima"]);
});
