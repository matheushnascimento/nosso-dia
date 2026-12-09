import { expect, sql, test, visivel } from "./apoio";

/**
 * Roda antes dos outros testes (projeto "aquecimento" em playwright.config.ts).
 *
 * O `next dev` compila cada página, Server Action e rota de API no primeiro acesso. Numa máquina mais lenta
 * isso leva dezenas de segundos e estourava os tempos de espera dos testes, que ainda disputavam a máquina
 * em paralelo. Aqui, um casal abre cada página uma vez, em série, e os testes depois já encontram tudo pronto.
 */
const PAGINAS = [
  "/painel",
  "/tarefas",
  "/convidados",
  "/convidados/importar",
  "/convidados/calculadora",
  "/convidados/cortejo",
  "/convidados/imprimir",
  "/fornecedores",
  "/fornecedores/novo",
  "/orcamento",
  "/estilo",
  "/musica",
  "/votos",
  "/configuracoes",
];

test("compilar as páginas", async ({ page, casal }) => {
  test.setTimeout(600_000);
  const [{ id: fornecedor }] = await sql`
    insert into fornecedores (evento_id, categoria, nome) values (${casal.eventoId}, 'buffet', 'Aquecimento') returning id`;
  const [{ id: convite }] = await sql`
    insert into convites_familia (evento_id, nome) values (${casal.eventoId}, 'Aquecimento') returning id`;

  for (const url of [...PAGINAS, `/fornecedores/${fornecedor}`, `/convidados/${convite}`]) {
    await page.goto(url, { timeout: 180_000 });
    await expect(visivel(page, "main").first(), url).toBeVisible({ timeout: 180_000 });
  }
  // rotas de API e a página de cadastro (as de entrar e onboarding já passaram pelo casal)
  await page.request.get(`/api/arquivos/00000000-0000-0000-0000-000000000000`, { timeout: 180_000 });
  await page.request.post(`/api/arquivos/local`, { multipart: { x: "1" }, timeout: 180_000 });
  await page.context().clearCookies();
  await page.goto("/cadastrar", { timeout: 180_000 });
});
