/** Validações de entrada usadas por várias actions (puro; testes em validacao.test.ts). */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Identificador vindo de formulário ou URL; o banco confere de novo (RLS), isto só evita consulta à toa. */
export function ehUuid(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}

export const ERRO_LINK = "O link precisa começar com http:// ou https://";

/**
 * Link de referência, música, traje…: só http(s) com domínio, até 2.000 caracteres (os mesmos checks do banco).
 * Vazio vira null (campo opcional); inválido vira { erro }.
 */
export function lerLink(bruto: string): string | null | { erro: string } {
  const texto = bruto.trim();
  if (!texto) return null;
  try {
    const url = new URL(texto);
    if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && texto.length <= 2000) {
      return url.toString();
    }
  } catch {
    // cai no erro abaixo
  }
  return { erro: ERRO_LINK };
}
