import assert from "node:assert/strict";
import { test } from "node:test";

// Antes de importar: SITE_URL é lido no carregamento do módulo.
process.env.NOSSO_DIA_E2E = "1";
process.env.NEXT_PUBLIC_SITE_URL = "https://nossodia.mhdn.com.br";

test("NOSSO_DIA_E2E não desliga nada com o app no ar (fora de localhost)", async () => {
  const { emTesteE2E } = await import("./env");
  assert.equal(emTesteE2E(), false);
});
