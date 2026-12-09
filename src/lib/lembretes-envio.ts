import "server-only";
import { sql } from "kysely";
import { noBancoSistema } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { SITE_URL, emTesteE2E } from "@/lib/env";
import { DIAS_LEMBRETE, agruparLembretes, processarLembretes, type LinhaLembrete, type Resultado } from "@/lib/lembretes";

/**
 * Lembretes do dia para todo mundo, pelo cron. Usa só as funções do banco feitas para isso.
 * Em desenvolvimento (ou nos testes) sem Resend, os e-mails só aparecem no terminal: em vez de "falhas", a
 * resposta conta "soNoTerminal". Em produção, e-mail que não sai é falha mesmo.
 */
export async function enviarLembretesDoDia(hoje: string): Promise<Resultado & { soNoTerminal?: number }> {
  const r = await processar(hoje);
  const semResend = !process.env.RESEND_API_KEY || !process.env.EMAIL_REMETENTE;
  if (semResend && (process.env.NODE_ENV !== "production" || emTesteE2E())) {
    return { ...r, falhas: 0, soNoTerminal: r.falhas };
  }
  return r;
}

async function processar(hoje: string): Promise<Resultado> {
  const linhas = await noBancoSistema(async (trx) =>
    (await sql<LinhaLembrete>`select * from lembretes_do_dia(${hoje}::date, ${DIAS_LEMBRETE})`.execute(trx)).rows,
  );
  return processarLembretes(agruparLembretes(linhas, hoje), hoje, SITE_URL, {
    marcar: (usuario, dia) =>
      noBancoSistema(async (trx) => (await sql<{ ok: boolean }>`select marcar_lembrete(${usuario}::uuid, ${dia}::date) as ok`.execute(trx)).rows[0].ok),
    desmarcar: (usuario, dia) =>
      noBancoSistema(async (trx) => void (await sql`select desmarcar_lembrete(${usuario}::uuid, ${dia}::date)`.execute(trx))),
    enviar: enviarEmail,
  });
}
