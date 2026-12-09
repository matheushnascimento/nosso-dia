import { confirmarEmail, emailNovo, entrar, expect, fazerOnboarding, SENHA, sql, test, umAnoDepois } from "./apoio";

test("cadastro, confirmação do e-mail e onboarding criam o casamento com as tarefas", async ({ page }) => {
  const email = emailNovo("Ana");
  await page.goto("/cadastrar");
  await page.getByLabel("Seu nome").fill("Ana Souza");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(SENHA);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Confira seu e-mail" })).toBeVisible();
  await expect(page.getByText(`Enviamos um link de confirmação para ${email}`)).toBeVisible();

  // sem confirmar o e-mail, não entra
  await entrar(page, email);
  await expect(page.getByRole("alert").filter({ hasText: /confirm/i })).toBeVisible();
  await expect(page).toHaveURL(/\/entrar/);

  await confirmarEmail(email);
  await entrar(page, email);
  const data = umAnoDepois();
  await fazerOnboarding(page, { parceiro: "Bruno", data, cidade: "Holambra" });
  await expect(page.getByText("Ana Souza & Bruno").or(page.getByText("Ana & Bruno")).first()).toBeVisible();

  const [evento] = await sql`
    select e.data::text as data, e.data_status, e.cidade, e.convidados_estimados,
           (select count(*)::int from tarefas t where t.evento_id = e.id) as tarefas
      from eventos e join membros m on m.evento_id = e.id join ba_user u on u.id = m.usuario_id
     where u.email = ${email}`;
  expect(evento).toMatchObject({ data, data_status: "definida", cidade: "Holambra", convidados_estimados: 120 });
  expect(evento.tarefas).toBeGreaterThan(20);

  // sair e entrar de novo vai direto ao painel
  await page.context().clearCookies();
  await entrar(page, email);
  await expect(page).toHaveURL(/\/painel/);
});

test("senha errada mostra o erro e mantém o e-mail", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("ninguem@e2e.teste");
  await page.getByLabel("Senha").fill("senha-errada-1");
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /incorret|inválid/i })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue("ninguem@e2e.teste");
});
