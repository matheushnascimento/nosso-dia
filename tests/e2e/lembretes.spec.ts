import { expect, sql, test, URL_APP, visivel } from "./apoio";

const ROTA = `${URL_APP}/api/cron/lembretes`;

test("rota do cron recusa chamada sem o segredo", async ({ request }) => {
  expect((await request.get(ROTA)).status()).toBe(401);
  expect((await request.get(ROTA, { headers: { Authorization: "Bearer errado" } })).status()).toBe(401);
  expect((await request.get(ROTA, { headers: { Authorization: "e2e-cron-de-teste" } })).status()).toBe(401);
});

test("lembretes: a rota processa quem tem algo vencendo; cada um pode desligar os seus", async ({ page, casal, request }) => {
  const [{ id: fornecedor }] = await sql`
    insert into fornecedores (evento_id, categoria, nome, status, valor_contratado_centavos)
    values (${casal.eventoId}, 'musica', 'Banda Lembrete', 'contratado', 100000) returning id`;
  await sql`insert into parcelas (evento_id, fornecedor_id, numero, valor_centavos, vencimento)
            values (${casal.eventoId}, ${fornecedor}, 1, 100000, current_date + 2)`;
  const [{ id: usuario }] = await sql`select id from ba_user where email = ${casal.email}`;
  const doCasal = async () =>
    (await sql`select titulo from lembretes_do_dia(current_date) where usuario_id = ${usuario}`).map((l) => l.titulo);
  expect(await doCasal()).toContain("Banda Lembrete · parcela 1/1");

  const r = await request.get(ROTA, { headers: { Authorization: "Bearer e2e-cron-de-teste" } });
  expect(r.status()).toBe(200);
  const resultado = await r.json();
  expect(resultado.pessoas).toBeGreaterThanOrEqual(1);
  // sem Resend nos testes o e-mail só vai para o terminal; o dia fica livre para tentar de novo
  expect(resultado.soNoTerminal).toBeGreaterThanOrEqual(1);
  expect(resultado.falhas).toBe(0);
  expect(await sql`select 1 from lembretes_enviados where usuario_id = ${usuario}`).toHaveLength(0);

  // desligar em Configurações
  await page.goto("/configuracoes#lembretes");
  const chave = visivel(page, "button[role=switch][aria-label='Lembretes por e-mail']");
  await expect(chave).toHaveAttribute("aria-checked", "true");
  await chave.click();
  await expect(chave).toHaveAttribute("aria-checked", "false");
  expect(await doCasal()).toEqual([]);
  await chave.click();
  await expect(chave).toHaveAttribute("aria-checked", "true");
  expect(await doCasal()).toContain("Banda Lembrete · parcela 1/1");
});
