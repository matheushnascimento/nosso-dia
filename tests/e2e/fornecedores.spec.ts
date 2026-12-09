import { expect, outroCasal, sql, test, visivel } from "./apoio";

const PDF = {
  name: "Contrato Buffet São João.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj <<>> endobj\ntrailer <<>>\n%%EOF\n"),
};

test("fornecedor: cadastrar, contratar, anexar o contrato e revisar as cláusulas", async ({ page, casal, browser }) => {
  await page.goto("/fornecedores/novo?categoria=buffet");
  await expect(visivel(page, "[name=categoria]")).toHaveValue("buffet");
  await visivel(page, "[name=nome]").fill("Buffet Sabor");
  await visivel(page, "button:has-text('Cadastrar fornecedor')").click();
  await expect(page).toHaveURL(/\/fornecedores\/[0-9a-f-]{36}\?novo=1/);
  const id = page.url().match(/fornecedores\/([0-9a-f-]{36})/)![1];

  // contratado exige o valor
  await visivel(page, "[name=status]").selectOption("contratado");
  await visivel(page, "[name=valor_contratado]").fill("32.500,50");
  await visivel(page, "button:text-is('Salvar')").click();
  await expect.poll(async () => (await sql`select status, valor_contratado_centavos::int as valor_contratado_centavos from fornecedores where id = ${id}`)[0])
    .toMatchObject({ status: "contratado", valor_contratado_centavos: 3250050 });

  // anexar: tipo inválido recusado no navegador; PDF aceito
  await page.reload();
  await expect(visivel(page, "select[aria-label='Tipo do arquivo']")).toHaveValue("contrato");
  await visivel(page, "input[aria-label='Arquivo']").setInputFiles({ name: "pagina.html", mimeType: "text/html", buffer: Buffer.from("<html></html>") });
  await visivel(page, "button:has-text('Anexar')").click();
  await expect(visivel(page, "text=Só PDF ou imagem")).toBeVisible();

  await visivel(page, "input[aria-label='Arquivo']").setInputFiles(PDF);
  await visivel(page, "button:has-text('Anexar')").click();
  await expect(visivel(page, "text=“Contrato Buffet São João.pdf” anexado.")).toBeVisible();
  const [arquivo] = await sql`select id, tipo, mime from arquivos where fornecedor_id = ${id}`;
  expect(arquivo).toMatchObject({ tipo: "contrato", mime: "application/pdf" });

  // download: o casal baixa; outro casal e visitante não
  const meu = await page.request.get(`/api/arquivos/${arquivo.id}`);
  expect(meu.status()).toBe(200);
  expect(meu.headers()["content-type"]).toBe("application/pdf");
  expect(meu.headers()["cache-control"]).toBe("private, no-store");
  expect((await meu.body()).toString()).toContain("%PDF");

  const outro = await outroCasal(browser);
  expect((await outro.page.request.get(`/api/arquivos/${arquivo.id}`)).status()).toBe(404);
  await outro.fechar();
  const visitante = await browser.newContext();
  expect((await visitante.request.get(`http://localhost:3100/api/arquivos/${arquivo.id}`)).status()).toBe(401);
  await visitante.close();

  // revisão do contrato
  const item = (texto: string) => visivel(page, `button[role=checkbox]:has-text("${texto}")`);
  await item("Multa por cancelamento").click();
  await expect(item("Multa por cancelamento")).toHaveAttribute("aria-checked", "true");
  await item("Número mínimo de convidados").click();
  await expect(item("Número mínimo de convidados")).toHaveAttribute("aria-checked", "true");
  await expect.poll(async () => (await sql`select array_agg(item order by item) as i from contrato_revisao where fornecedor_id = ${id}`)[0].i)
    .toEqual(["buf_minimo", "multa"]);
  await item("Multa por cancelamento").click();
  await expect(item("Multa por cancelamento")).toHaveAttribute("aria-checked", "false");

  // excluir o arquivo
  await visivel(page, "button[aria-label^='Excluir Contrato']").click();
  await expect.poll(async () => (await sql`select count(*)::int as n from arquivos where fornecedor_id = ${id}`)[0].n).toBe(0);

  // excluir o fornecedor, com confirmação
  await visivel(page, "button:has-text('Excluir fornecedor')").click();
  await visivel(page, "button:has-text('Sim, excluir')").click();
  await expect(page).toHaveURL(/\/fornecedores$/);
  expect(await sql`select 1 from fornecedores where id = ${id} and evento_id = ${casal.eventoId}`).toHaveLength(0);
});
