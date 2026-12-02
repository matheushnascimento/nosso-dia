import "server-only";
import { PAPEIS_CORTEJO, ehPapelCortejo, ordenar, type MembroCortejo, type PapelCortejo } from "@/lib/cortejo";
import { consultar, type ContextoComEvento } from "@/lib/dal";

export type Orientacao = { cor: string | null; tecido: string | null; referencia: string | null; observacao: string | null };

export type Cortejo = {
  /** já na ordem de entrada */
  membros: MembroCortejo[];
  orientacoes: Partial<Record<PapelCortejo, Orientacao>>;
  /** músicas do momento "entrada dos padrinhos" da setlist */
  musicasEntrada: { titulo: string; artista: string | null }[];
};

export async function carregarCortejo(ctx: ContextoComEvento): Promise<Cortejo> {
  const { linhas, orientacoes, musicas } = await consultar(ctx, async (trx) => ({
    linhas: await trx
      .selectFrom("pessoa_papeis as pp")
      .innerJoin("pessoas as p", "p.id", "pp.pessoa_id")
      .select([
        "pp.pessoa_id", "pp.papel", "pp.traje", "pp.ordem", "pp.junto_anterior", "pp.nota_entrada",
        "p.nome", "p.confirmacao",
      ])
      .where("pp.evento_id", "=", ctx.evento.id)
      .where("pp.papel", "in", [...PAPEIS_CORTEJO])
      .orderBy("pp.criado_em")
      .orderBy("p.nome")
      .execute(),
    orientacoes: await trx
      .selectFrom("cortejo_orientacoes")
      .select(["papel", "cor", "tecido", "referencia", "observacao"])
      .where("evento_id", "=", ctx.evento.id)
      .execute(),
    musicas: await trx
      .selectFrom("musicas")
      .select(["titulo", "artista"])
      .where("evento_id", "=", ctx.evento.id)
      .where("momento", "=", "entrada_padrinhos")
      .orderBy("ordem")
      .orderBy("criado_em")
      .execute(),
  }));

  const membros: MembroCortejo[] = linhas.flatMap((l) =>
    ehPapelCortejo(l.papel)
      ? [{
          pessoaId: l.pessoa_id,
          nome: l.nome,
          papel: l.papel,
          traje: l.traje,
          ordem: l.ordem,
          juntoAnterior: l.junto_anterior,
          nota: l.nota_entrada,
          recusou: l.confirmacao === "recusado",
        }]
      : [],
  );
  const porPapel: Partial<Record<PapelCortejo, Orientacao>> = {};
  for (const o of orientacoes) if (ehPapelCortejo(o.papel)) porPapel[o.papel] = o;
  return { membros: ordenar(membros), orientacoes: porPapel, musicasEntrada: musicas };
}
