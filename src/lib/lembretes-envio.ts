import "server-only";
import { sql } from "kysely";
import { noBancoSistema } from "@/lib/db";
import { enviarEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { DIAS_LEMBRETE, agruparLembretes, processarLembretes, type LinhaLembrete, type Resultado } from "@/lib/lembretes";

/** Lembretes do dia para todo mundo, pelo cron. Usa só as funções do banco feitas para isso. */
export async function enviarLembretesDoDia(hoje: string): Promise<Resultado> {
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
