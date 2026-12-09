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
  // folga para máquinas mais modestas
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  // um por par de núcleos, no máximo 2: o servidor do app também precisa da máquina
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
    {
      name: "computador",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } },
      testIgnore: /celular\.spec\.ts/,
    },
    { name: "celular", use: { ...devices["Pixel 7"] }, testMatch: /celular\.spec\.ts/ },
  ],
  webServer: {
    // o build já foi gerado pelo scripts/e2e.mjs, que também define o ambiente (banco de teste, modo de teste)
    command: `npx next start --port ${PORTA}`,
    url: `${URL_APP}/entrar`,
    timeout: 120_000,
    // sempre um servidor novo, apontando para o banco recém-criado
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
