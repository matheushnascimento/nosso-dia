import { expect, sql, test, visivel } from "./apoio";

test("cortejo: trajes, orientação, ordem de entrada e impressão", async ({ page, casal }) => {
  await page.goto("/convidados/cortejo");
  await expect(visivel(page, "text=Ninguém no cortejo ainda")).toBeVisible();
  await expect(visivel(page, "button:has-text('Imprimir')")).toBeDisabled();

  await page.goto("/convidados");
  const novo = visivel(page, "form:has(textarea[name=nomes])");
  await novo.locator("[name=nomes]").fill("Gil\nRita\nLia\nTéo\nZé");
  await novo.locator("[name=nome_convite]").fill("Cortejo");
  await novo.getByRole("button", { name: "Adicionar" }).click();
  await expect(novo.getByRole("status")).toHaveText("“Cortejo” adicionado (5 pessoas).");
  // os papéis pela tela já estão em convidados.spec.ts; aqui vão direto no banco
  for (const [nome, papel] of [["Gil", "padrinho"], ["Rita", "madrinha"], ["Lia", "daminha"], ["Téo", "pajem"], ["Zé", "testemunha"]]) {
    await sql`insert into pessoa_papeis (pessoa_id, evento_id, papel)
              select id, evento_id, ${papel} from pessoas where evento_id = ${casal.eventoId} and nome = ${nome}`;
  }

  await page.goto("/convidados/cortejo");
  await expect(visivel(page, "h3:has-text('Padrinhos')")).toBeVisible();
  await expect(visivel(page, "h3:has-text('Pajens')")).toBeVisible();
  // testemunha do civil não entra no cortejo
  await expect(visivel(page, "main >> text=Zé")).toHaveCount(0);

  // situação do traje
  await visivel(page, "button[value$=':madrinha:provou']").click();
  await expect(visivel(page, "text=1 de 1 já provaram").first()).toBeVisible();

  // orientação: link inválido recusado, válido salvo
  const orientacao = visivel(page, "form:has(input[name=papel][value=madrinha]):has(button:has-text('Salvar orientação'))");
  await orientacao.locator("[name=cor]").fill("verde-oliva");
  await orientacao.locator("[name=tecido]").fill("cetim, longo");
  await orientacao.locator("[name=referencia]").evaluate((i: HTMLInputElement) => {
    i.type = "text";
    i.value = "javascript:alert(1)";
  });
  await orientacao.getByRole("button").click();
  await expect(visivel(page, "text=O link precisa começar com http:// ou https://")).toBeVisible();
  await orientacao.locator("[name=referencia]").fill("https://exemplo.com/vestido");
  await orientacao.getByRole("button").click();
  await expect(visivel(page, "text=Orientação salva.")).toBeVisible();

  // ordem de entrada
  const ordem = async () =>
    (
      await sql`select string_agg(p.nome || case when pp.junto_anterior then '+' else '' end, ' > ' order by pp.ordem nulls last, pp.criado_em) as o
                  from pessoa_papeis pp join pessoas p on p.id = pp.pessoa_id
                 where pp.evento_id = ${casal.eventoId} and pp.papel <> 'testemunha'`
    )[0].o;
  await visivel(page, "button[aria-label='Descer Gil']").click();
  await expect.poll(ordem).toBe("Rita > Gil > Lia > Téo");
  await visivel(page, "li:has-text('Gil') button:has-text('Entra junto')").click();
  await expect.poll(ordem).toBe("Rita > Gil+ > Lia > Téo");

  // versão de impressão
  await page.emulateMedia({ media: "print" });
  const impresso = visivel(page, "article");
  await expect(impresso).toContainText("Rita e Gil (madrinha e padrinho)");
  await expect(impresso).toContainText("verde-oliva · cetim, longo");
  await expect(impresso).not.toContainText("Zé");
  await expect(visivel(page, "nav")).toHaveCount(0);
});
