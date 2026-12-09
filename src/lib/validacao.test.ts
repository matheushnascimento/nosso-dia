import assert from "node:assert/strict";
import { test } from "node:test";
import { ERRO_LINK, ehUuid, lerLink } from "./validacao";

test("ehUuid", () => {
  assert.equal(ehUuid("6f1c2b0a-1d2e-4f3a-9b8c-7d6e5f4a3b2c"), true);
  assert.equal(ehUuid("6F1C2B0A-1D2E-4F3A-9B8C-7D6E5F4A3B2C"), true);
  assert.equal(ehUuid("------------------------------------"), false); // passava no padrão antigo
  assert.equal(ehUuid(""), false);
  assert.equal(ehUuid(undefined), false);
});

test("lerLink: vazio, válido, esquemas perigosos, sem domínio e longo demais", () => {
  assert.equal(lerLink("  "), null);
  assert.equal(lerLink(" https://open.spotify.com/track/abc "), "https://open.spotify.com/track/abc");
  assert.deepEqual(lerLink("javascript:alert(1)"), { erro: ERRO_LINK });
  assert.deepEqual(lerLink("http://localhost/x"), { erro: ERRO_LINK });
  assert.deepEqual(lerLink("exemplo.com"), { erro: ERRO_LINK });
  assert.deepEqual(lerLink("https://a.com/" + "x".repeat(2000)), { erro: ERRO_LINK });
});
