import { expect, sql, test, visivel } from "./apoio";

// Roda só no projeto "celular" (playwright.config.ts).

test("cartões de adicionar ficam fechados no topo e abrem no toque", async ({ page, casal: _ }) => {
  for (const [url, titulo] of [
    ["/tarefas", "Nova tarefa"],
    ["/convidados", "Adicionar convite"],
    ["/musica", "Adicionar música"],
    ["/estilo", "Adicionar referência"],
  ]) {
    await page.goto(url);
    const botao = visivel(page, `button:has-text("+ ${titulo}")`);
    await expect(botao, url).toBeVisible();
    expect((await botao.boundingBox())!.y, `${url}: botão perto do topo`).toBeLessThan(450);
    await botao.click();
    await expect(visivel(page, `p.font-serif:text-is("${titulo}")`), url).toBeVisible();
    await visivel(page, "button:has-text('Fechar')").last().click();
    await expect(botao, url).toBeVisible();
  }
});

test("adicionar convite pelo celular", async ({ page, casal }) => {
  await page.goto("/convidados");
  await visivel(page, "button:has-text('+ Adicionar convite')").click();
  await visivel(page, "[name=nomes]").fill("Convidado Celular");
  await visivel(page, "form:has([name=nomes]) button:has-text('Adicionar')").click();
  await expect(visivel(page, "text=“Convidado Celular” adicionado.")).toBeVisible();
  expect(await sql`select 1 from pessoas where evento_id = ${casal.eventoId} and nome = 'Convidado Celular'`).toHaveLength(1);
});

test("páginas principais sem rolagem lateral", async ({ page, casal: _ }) => {
  for (const url of ["/painel", "/tarefas", "/convidados", "/convidados/calculadora", "/convidados/cortejo", "/convidados/importar", "/fornecedores", "/orcamento", "/estilo", "/musica", "/votos", "/configuracoes"]) {
    await page.goto(url);
    await expect(visivel(page, "main").first(), url).toBeVisible();
    const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(largura, `${url} rola para o lado`).toBeLessThanOrEqual(0);
  }
});
