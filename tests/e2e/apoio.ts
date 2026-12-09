import { test as base, expect, type Browser, type Page } from "@playwright/test";
import postgres from "postgres";

/**
 * Apoio dos testes de ponta a ponta.
 *
 * O banco é o de teste (E2E_DATABASE_URL, recriado pelo `npm run test:e2e`). As consultas diretas servem
 * para conferir o que foi gravado e para o que a tela não faz sozinha (confirmar o e-mail do cadastro).
 * Cada teste cria o próprio casal, então os testes não dependem uns dos outros e podem rodar em paralelo.
 */
export const sql = postgres(process.env.E2E_DATABASE_URL!, { max: 2, idle_timeout: 1, onnotice: () => {} });

export const SENHA = "senha-de-teste-123";
/** Mesmo endereço do webServer em playwright.config.ts. */
export const URL_APP = "http://localhost:3100";

/** Só o que está visível: com o Activity do Next, a página anterior continua montada (escondida). */
export const visivel = (page: Page, seletor: string) => page.locator(seletor).filter({ visible: true });

let contador = 0;
export function emailNovo(nome: string) {
  const base = nome.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  return `${base}-${Date.now().toString(36)}${(contador++).toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.teste`;
}

/** O que o link do e-mail faria (em desenvolvimento, sem Resend, o link só aparece no terminal). */
export async function confirmarEmail(email: string) {
  const r = await sql`update ba_user set "emailVerified" = true where email = ${email}`;
  expect(r.count, `conta ${email} existe`).toBe(1);
}

export async function entrar(page: Page, email: string, senha = SENHA) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** Os quatro passos do onboarding, com data definida. Termina no painel. */
export async function fazerOnboarding(page: Page, { parceiro = "Bruno", data = umAnoDepois(), convidados = "120", cidade = "" } = {}) {
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 60_000 });
  await page.getByLabel("Nome do seu amor").fill(parceiro);
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("input[name=data]").fill(data);
  await page.getByRole("button", { name: "Continuar" }).click();
  if (cidade) {
    await page.getByLabel("Cidade").fill(cidade);
    await page.getByRole("button", { name: "Continuar" }).click();
  } else {
    await page.getByRole("button", { name: "Pular" }).click();
  }
  await page.getByLabel("Convidados (estimativa)").fill(convidados);
  await page.getByRole("button", { name: "Criar nosso casamento" }).click();
  await expect(page).toHaveURL(/\/painel/, { timeout: 60_000 });
}

export function umAnoDepois() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

export type Casal = { nome: string; email: string; eventoId: string };

/**
 * Conta nova, com o e-mail confirmado, logada na página e com o casamento criado.
 * O cadastro vai pela API do Better Auth (o fluxo pela tela está em cadastro.spec.ts).
 */
export async function criarCasal(page: Page, nome = "Ana", parceiro = "Bruno"): Promise<Casal> {
  const email = emailNovo(nome);
  const resposta = await page.request.post("/api/auth/sign-up/email", {
    data: { name: nome, email, password: SENHA },
    headers: { Origin: URL_APP },
  });
  expect(resposta.ok(), `cadastro de ${email}: ${resposta.status()}`).toBeTruthy();
  await confirmarEmail(email);
  await entrar(page, email);
  await fazerOnboarding(page, { parceiro });
  const [{ evento_id }] = await sql<{ evento_id: string }[]>`
    select m.evento_id from membros m join ba_user u on u.id = m.usuario_id where u.email = ${email}`;
  return { nome, email, eventoId: evento_id };
}

/** Um segundo casal, em outro contexto do navegador (outra sessão). */
export async function outroCasal(browser: Browser, nome = "Carla", parceiro = "Davi") {
  const contexto = await browser.newContext({ baseURL: URL_APP });
  const page = await contexto.newPage();
  const casal = await criarCasal(page, nome, parceiro);
  return { page, casal, fechar: () => contexto.close() };
}

/** Teste com um casal pronto (`casal`) e a página já logada. Falha se a página lançar erro de JavaScript. */
export const test = base.extend<{ casal: Casal; errosDaPagina: string[] }>({
  errosDaPagina: [
    async ({ page }, use) => {
      const erros: string[] = [];
      page.on("pageerror", (e) => erros.push(e.message));
      await use(erros);
      expect(erros, "erros de JavaScript na página").toEqual([]);
    },
    { auto: true },
  ],
  casal: async ({ page }, use) => {
    await use(await criarCasal(page));
  },
});

export { expect };
