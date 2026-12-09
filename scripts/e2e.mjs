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
 * 2. Gera um build de produção na pasta .next-e2e (não mexe no .next do `npm run dev`). Com E2E_REUSAR_BUILD=1,
 *    reaproveita o build anterior (útil para repetir um teste sem ter mudado o código).
 * 3. Roda o Playwright, que sobe esse build com `next start` na porta 3100 (playwright.config.ts).
 *
 * Por que build e não `next dev`: o dev compila cada página no primeiro acesso e cresce em memória; numa máquina
 * mais modesta os testes estouravam o tempo e o servidor parava de responder no meio da execução.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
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

const PORTA = 3100;
const env = {
  ...process.env,
  E2E_DATABASE_URL: url,
  // o app (build e servidor) usa o banco de teste
  DATABASE_URL: url,
  NEXT_DIST_DIR: ".next-e2e",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${PORTA}`,
  // liga o modo de teste (src/lib/env.ts): só vale porque o endereço acima é localhost
  NOSSO_DIA_E2E: "1",
  // segredo fixo e público: só assina as sessões deste banco descartável
  BETTER_AUTH_SECRET: "e2e-segredo-de-teste-nao-usar-em-producao",
  // idem para a rota do cron (tests/e2e/lembretes.spec.ts)
  CRON_SECRET: "e2e-cron-de-teste",
  // vazias de propósito: valem mais que o .env.local (nenhum e-mail sai; arquivos em .dados/arquivos)
  RESEND_API_KEY: "",
  EMAIL_REMETENTE: "",
  BLOB_READ_WRITE_TOKEN: "",
  EM_CONSTRUCAO: "",
  DEV_ORIGINS: "",
};
const rodar = (cmd, args, extra = {}) =>
  spawnSync(cmd, args, { cwd: RAIZ, stdio: "inherit", env: { ...env, ...extra } }).status ?? 1;

console.log(`[e2e] banco de teste: ${new URL(url).pathname.slice(1)} em ${new URL(url).host}`);
// MIGRATIONS_DATABASE_URL tem prioridade sobre DATABASE_URL no db.mjs
const reset = rodar(process.execPath, ["scripts/db.mjs", "resetar"], { MIGRATIONS_DATABASE_URL: url });
if (reset !== 0) process.exit(reset);

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
if (process.env.E2E_REUSAR_BUILD === "1" && existsSync(path.join(RAIZ, ".next-e2e", "BUILD_ID"))) {
  console.log("[e2e] reaproveitando o build de .next-e2e (E2E_REUSAR_BUILD=1)");
} else {
  console.log("[e2e] gerando o build de produção em .next-e2e…");
  const build = rodar(npx, ["next", "build"]);
  if (build !== 0) process.exit(build);
}
process.exit(rodar(npx, ["playwright", "test", ...process.argv.slice(2)]));
