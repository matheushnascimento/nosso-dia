import { timingSafeEqual } from "node:crypto";
import { hojeSP } from "@/lib/datas";
import { enviarLembretesDoDia } from "@/lib/lembretes-envio";

/**
 * Lembretes por e-mail (#64), chamada todo dia pelo Cron da Vercel (vercel.json).
 * A Vercel manda `Authorization: Bearer <CRON_SECRET>`; sem o segredo configurado, a rota recusa tudo.
 * Rodar de novo no mesmo dia não reenvia (marcar_lembrete no banco).
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || !igual(req.headers.get("authorization") ?? "", `Bearer ${segredo}`)) {
    return new Response("Não autorizado.", { status: 401 });
  }
  try {
    const resultado = await enviarLembretesDoDia(hojeSP());
    console.info("[nosso-dia] lembretes:", JSON.stringify(resultado));
    return Response.json(resultado);
  } catch (e) {
    console.error("[nosso-dia] lembretes:", e);
    return new Response("Erro ao enviar os lembretes.", { status: 500 });
  }
}

/** Comparação em tempo constante (não revela o segredo pelo tempo de resposta). */
function igual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
