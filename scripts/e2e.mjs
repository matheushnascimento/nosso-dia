#!/usr/bin/env node
/**
 * Testes de ponta a ponta (Playwright), com banco limpo a cada execução.
 *
 *   npm run test:e2e                  todos os testes
 *   npm run test:e2e -- convidados    só os arquivos que casam com "convidados"
 *   npm run test:e2e -- --headed      vendo o navegador (outras opções do `playwright test` também valem)
 *
 * 1. Recria o banco de teste e aplica as migrations. O banco é o mesmo servidor do DATABASE_URL (.env.local),
 *    com o nome trocado para `nosso_dia_e2e`; ou E2E_DATABASE_URL, se definida. Só roda em banco local:
 *    o `db.mjs resetar` recusa qualquer outro host.
 * 2. Roda o Playwright, que sobe um `next dev` próprio na porta 3100 (playwright.config.ts) apontando para esse banco.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(path.join(RAIZ, ".env.local"));
} catch {
  // sem .env.local: usa só o ambiente
}

let url = process.env.E2E_DATABASE_URL;
if (!url) {
  if (!process.env.DATABASE_URL) {
    console.error("Defina DATABASE_URL (veja .env.example) ou E2E_DATABASE_URL.");
    process.exit(1);
  }
  const u = new URL(process.env.DATABASE_URL);
  u.pathname = "/nosso_dia_e2e";
  url = u.toString();
}

const env = { ...process.env, E2E_DATABASE_URL: url };
const rodar = (cmd, args, extra = {}) =>
  spawnSync(cmd, args, { cwd: RAIZ, stdio: "inherit", env: { ...env, ...extra } }).status ?? 1;

console.log(`[e2e] banco de teste: ${new URL(url).pathname.slice(1)} em ${new URL(url).host}`);
// MIGRATIONS_DATABASE_URL tem prioridade sobre DATABASE_URL no db.mjs
const reset = rodar(process.execPath, ["scripts/db.mjs", "resetar"], { MIGRATIONS_DATABASE_URL: url });
if (reset !== 0) process.exit(reset);

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
process.exit(rodar(npx, ["playwright", "test", ...process.argv.slice(2)]));
