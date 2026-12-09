import { expect, sql, test, visivel } from "./apoio";

const CSV = [
  "Nome completo;Família;Lado;Celular;Idade;Confirmado",
  "Maria Souza;Família Souza;noiva;(11) 99999-0000;;sim",
  "Pedro Souza;Família Souza;noiva;;8;sim",
  "Rui;;;;;",
  "Rui;;;;;",
  ";Sem nome;;;;",
  "Carla;;;;abc;",
].join("\r\n");

test("importar planilha CSV: colunas reconhecidas, prévia com problemas e gravação", async ({ page, casal }) => {
  await page.goto("/convidados/importar");
  await visivel(page, "input[type=file]").setInputFiles({ name: "lista.csv", mimeType: "text/csv", buffer: Buffer.from(CSV, "utf8") });
  await expect(visivel(page, "text=2. Confiram as colunas")).toBeVisible();

  const campo = (coluna: string) => visivel(page, `select[aria-label="Campo da coluna ${coluna}"]`);
  await expect(campo("Nome completo")).toHaveValue("nome");
  await expect(campo("Família")).toHaveValue("convite");
  await expect(campo("Celular")).toHaveValue("telefone");
  await expect(campo("Idade")).toHaveValue("idade");

  const resumo = visivel(page, "p:has-text('prontas para entrar')");
  await expect(resumo).toContainText("3 prontas para entrar");
  await expect(resumo).toContainText("1 parece");
  await expect(resumo).toContainText("2 com erro");
  await expect(visivel(page, "text=Sem nome.")).toBeVisible();
  await expect(visivel(page, "text=Idade inválida (abc).")).toBeVisible();

  // a repetida entra se marcar "importar mesmo assim"
  await visivel(page, "tr:has-text('linha anterior') input[type=checkbox]").check();
  await visivel(page, "button:has-text('Importar 4 pessoas')").click();
  await expect(visivel(page, "text=4 pessoas importadas")).toBeVisible();

  const pessoas = await sql`
    select p.nome, p.faixa, p.idade, p.confirmacao, c.nome as convite
      from pessoas p join convites_familia c on c.id = p.convite_id
     where p.evento_id = ${casal.eventoId} order by p.nome, p.criado_em`;
  expect(pessoas.map((p) => p.nome)).toEqual(["Maria Souza", "Pedro Souza", "Rui", "Rui"]);
  expect(pessoas[1]).toMatchObject({ faixa: "crianca", idade: 8, confirmacao: "confirmado", convite: "Família Souza" });
  expect(pessoas[0].convite).toBe("Família Souza");

  // a mesma planilha de novo: nada novo
  await visivel(page, "input[type=file]").setInputFiles({ name: "lista.csv", mimeType: "text/csv", buffer: Buffer.from(CSV, "utf8") });
  await expect(visivel(page, "p:has-text('prontas para entrar')")).toContainText("0 prontas");
  await expect(visivel(page, "button:has-text('Importar 0 pessoas')")).toBeDisabled();
});

test("colar do Google Planilhas (separado por tabulação) entra no convite que já existe", async ({ page, casal }) => {
  await page.goto("/convidados");
  const novo = visivel(page, "form:has(textarea[name=nomes])");
  await novo.locator("[name=nomes]").fill("Ana Lima");
  await novo.locator("[name=nome_convite]").fill("Família Lima");
  await novo.getByRole("button", { name: "Adicionar" }).click();
  await expect(novo.getByRole("status")).toBeVisible();

  await page.goto("/convidados/importar");
  await visivel(page, "#colar").fill("nome\tconvite\nJoão Lima\tfamília lima\nGil\t");
  await visivel(page, "button:has-text('Usar o texto colado')").click();
  await visivel(page, "button:has-text('Importar 2 pessoas')").click();
  await expect(visivel(page, "text=2 pessoas importadas")).toBeVisible();

  const [{ n }] = await sql`
    select count(*)::int as n from pessoas p join convites_familia c on c.id = p.convite_id
     where c.evento_id = ${casal.eventoId} and c.nome = 'Família Lima'`;
  expect(n).toBe(2);
});
