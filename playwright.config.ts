import { availableParallelism } from "node:os";
import { defineConfig, devices } from "@playwright/test";

/**
 * Testes de ponta a ponta. Rode com `npm run test:e2e` (scripts/e2e.mjs), que recria o banco de teste
 * antes e define E2E_DATABASE_URL. Ver o README.
 */
const PORTA = 3100;
const URL_APP = `http://localhost:${PORTA}`;
const banco = process.env.E2E_DATABASE_URL;
if (!banco) throw new Error("Rode os testes com `npm run test:e2e` (define E2E_DATABASE_URL e recria o banco).");

export default defineConfig({
  testDir: "tests/e2e",
  // folga para máquinas mais lentas; a compilação do `next dev` fica no projeto "aquecimento"
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: true,
  // um por par de núcleos, no máximo 2: o `next dev` também precisa da máquina
  workers: process.env.CI ? 1 : Math.max(1, Math.min(2, Math.floor(availableParallelism() / 2))),
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: URL_APP,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // abre cada página uma vez antes dos testes, para o `next dev` compilar tudo (tests/e2e/aquecimento.setup.ts)
    { name: "aquecimento", testMatch: /aquecimento\.setup\.ts/ },
    {
      name: "computador",
      dependencies: ["aquecimento"],
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
      testIgnore: /celular\.spec\.ts/,
    },
    { name: "celular", use: { ...devices["Pixel 7"] }, testMatch: /celular\.spec\.ts/, dependencies: ["aquecimento"] },
  ],
  webServer: {
    command: `npx next dev --port ${PORTA}`,
    url: `${URL_APP}/entrar`,
    timeout: 180_000,
    // sempre um servidor novo, apontando para o banco recém-criado
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
    env: {
      DATABASE_URL: banco,
      NEXT_DIST_DIR: ".next-e2e",
      NEXT_PUBLIC_SITE_URL: URL_APP,
      // segredo fixo e público: só assina as sessões deste banco descartável
      BETTER_AUTH_SECRET: "e2e-segredo-de-teste-nao-usar-em-producao",
      // sem e-mail de verdade e com arquivos em .dados/arquivos, como no desenvolvimento
      RESEND_API_KEY: "",
      EMAIL_REMETENTE: "",
      BLOB_READ_WRITE_TOKEN: "",
      EM_CONSTRUCAO: "",
      DEV_ORIGINS: "",
    },
  },
});
