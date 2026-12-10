import { expect, sql, test, visivel } from "./apoio";

test("comparador: propostas lado a lado e fechar com uma delas", async ({ page, casal }) => {
  const ins = (nome: string, status: string, orcado: number | null, detalhes: Record<string, string | number>, contratado: number | null = null) => sql`
    insert into fornecedores (evento_id, categoria, nome, status, valor_orcado_centavos, valor_contratado_centavos, detalhes)
    values (${casal.eventoId}, 'buffet', ${nome}, ${status}, ${orcado}, ${contratado}, ${sql.json(detalhes)}) returning id`;
  const [{ id: sabor }] = await ins("Sabor & Arte", "orcamento_recebido", 4500000, { preco_por_pessoa: 15000, tipo_servico: "volante" });
  const [{ id: mesa }] = await ins("Mesa Farta", "visita", 3800000, { preco_por_pessoa: 13000 });
  const [{ id: velho }] = await ins("Buffet Antigo", "descartado", 9900000, {});
  const [{ id: doces }] = await ins("Doces da Vó", "contratado", null, {}, 300000);
  await sql`insert into arquivos (evento_id, fornecedor_id, tipo, nome, caminho, tamanho, mime)
    values (${casal.eventoId}, ${sabor}, 'proposta', 'proposta-sabor.pdf',
            ${`eventos/${casal.eventoId}/fornecedores/${sabor}/proposta-sabor.pdf`}, 1000, 'application/pdf')`;

  // da lista de fornecedores
  await page.goto("/fornecedores");
  await visivel(page, "a:has-text('Comparar propostas')").click();
  await expect(page).toHaveURL(/\/fornecedores\/comparar\?categoria=buffet/);

  const tabela = visivel(page, "table");
  // descartado fica de fora até pedir
  await expect(tabela.locator("thead th")).toHaveText(["Item", "Sabor & Arte", "Mesa Farta", "Doces da Vó"].map((t) => new RegExp(t)));
  await expect(tabela.locator("tr:has(th:text-is('Valor orçado'))")).toContainText("menor valor");
  await expect(tabela.locator("tr:has(th:text-is('Valor orçado')) td").nth(1)).toContainText("menor valor");
  await expect(tabela.locator("tr:has(th:text-is('Tipo de serviço'))")).toContainText("Volante");
  await expect(tabela.locator("tr:has(th:text-is('Proposta')) a[href^='/api/arquivos/']")).toHaveText("proposta-sabor.pdf");
  await visivel(page, "a:has-text('Mostrar descartados (1)')").click();
  await expect(visivel(page, "table thead")).toContainText("Buffet Antigo");
  await visivel(page, "a:has-text('Esconder descartados')").click();
  await expect(visivel(page, "table thead")).not.toContainText("Buffet Antigo");

  // fechar com o Mesa Farta: confirmação com o valor orçado, que dá para ajustar
  await visivel(page, "button[aria-label='Fechar com Mesa Farta']").click();
  const form = visivel(page, "form[aria-label='Fechar com Mesa Farta']");
  await expect(form.locator("[name=valor_contratado]")).toHaveValue("38.000,00");
  await expect(form).toContainText("Sabor & Arte vai para descartado. Doces da Vó continua contratado.");
  await form.locator("[name=valor_contratado]").fill("37.500,00");
  await form.getByRole("button", { name: "Sim, fechar" }).click();

  await expect(page).toHaveURL(new RegExp(`/fornecedores/${mesa}\\?fechado=1`));
  await expect(visivel(page, "text=Fechado com Mesa Farta. O outro fornecedor da categoria foi marcado como descartado.")).toBeVisible();
  await expect(visivel(page, "#pagamentos")).toContainText("R$ 37.500,00");

  const status = Object.fromEntries(
    (await sql`select id, status::text, valor_contratado_centavos::int as v from fornecedores where evento_id = ${casal.eventoId}`).map((r) => [
      r.id,
      [r.status, r.v],
    ]),
  );
  expect(status).toEqual({
    [mesa]: ["contratado", 3750000],
    [sabor]: ["descartado", null],
    [velho]: ["descartado", null],
    [doces]: ["contratado", 300000],
  });
});

test("comparador: fechar sem valor pede o valor e não muda nada", async ({ page, casal }) => {
  const ids = await sql`
    insert into fornecedores (evento_id, categoria, nome, status)
    values (${casal.eventoId}, 'musica', 'Banda A', 'pesquisando'), (${casal.eventoId}, 'musica', 'Banda B', 'pesquisando')
    returning id`;
  await page.goto("/fornecedores/comparar?categoria=musica");
  await visivel(page, "button[aria-label='Fechar com Banda A']").click();
  const form = visivel(page, "form[aria-label='Fechar com Banda A']");
  await expect(form.locator("[name=valor_contratado]")).toHaveValue("");
  await form.locator("[name=valor_contratado]").evaluate((el) => el.removeAttribute("required"));
  await form.getByRole("button", { name: "Sim, fechar" }).click();
  await expect(visivel(page, "[role=alert]:has-text('Informe o valor contratado.')")).toBeVisible();
  const linhas = await sql`select status::text from fornecedores where id in ${sql(ids.map((i) => i.id))}`;
  expect(linhas.map((l) => l.status)).toEqual(["pesquisando", "pesquisando"]);
});

test("comparador: sem categoria, lista as que têm o que comparar", async ({ page, casal }) => {
  await sql`insert into fornecedores (evento_id, categoria, nome) values
    (${casal.eventoId}, 'local', 'Espaço 1'), (${casal.eventoId}, 'local', 'Espaço 2'), (${casal.eventoId}, 'trajes', 'Ateliê')`;
  await page.goto("/fornecedores/comparar");
  await expect(visivel(page, "a[href='/fornecedores/comparar?categoria=local']")).toContainText("2 em negociação");
  await expect(page.locator("a[href='/fornecedores/comparar?categoria=trajes']")).toHaveCount(0);
});
