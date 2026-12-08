import "server-only";
import { consultar, type ContextoComEvento } from "@/lib/dal";
import { ehPapel, PAPEIS, type ConviteFamilia, type Papel, type Pessoa } from "@/lib/convidados";

const COLUNAS_PESSOA = [
  "id", "convite_id", "nome", "faixa", "idade", "confirmacao",
  "telefone", "email", "restricao_alimentar", "observacao", "precisa_transporte", "precisa_hospedagem",
] as const;

type LinhaPessoa = {
  id: string;
  convite_id: string;
  nome: string;
  faixa: Pessoa["faixa"];
  idade: number | null;
  confirmacao: Pessoa["confirmacao"];
  telefone: string | null;
  email: string | null;
  restricao_alimentar: string | null;
  precisa_transporte: boolean;
  precisa_hospedagem: boolean;
  observacao: string | null;
};

const ORDEM_PAPEL = Object.keys(PAPEIS);

/** Papéis por pessoa, na ordem de PAPEIS. */
function agruparPapeis(linhas: { pessoa_id: string; papel: string }[]): Map<string, Papel[]> {
  const mapa = new Map<string, Papel[]>();
  for (const l of linhas) if (ehPapel(l.papel)) mapa.set(l.pessoa_id, [...(mapa.get(l.pessoa_id) ?? []), l.papel]);
  for (const lista of mapa.values()) lista.sort((a, b) => ORDEM_PAPEL.indexOf(a) - ORDEM_PAPEL.indexOf(b));
  return mapa;
}

function paraPessoa(l: LinhaPessoa, papeis: Map<string, Papel[]>): Pessoa {
  return {
    id: l.id,
    conviteId: l.convite_id,
    nome: l.nome,
    faixa: l.faixa,
    idade: l.idade,
    confirmacao: l.confirmacao,
    telefone: l.telefone,
    email: l.email,
    restricaoAlimentar: l.restricao_alimentar,
    precisaTransporte: l.precisa_transporte,
    precisaHospedagem: l.precisa_hospedagem,
    observacao: l.observacao,
    papeis: papeis.get(l.id) ?? [],
  };
}

/** Convites em ordem alfabética, cada um com as pessoas na ordem de cadastro. */
export async function listarConvites(ctx: ContextoComEvento): Promise<ConviteFamilia[]> {
  const { convites, pessoas, papeis } = await consultar(ctx, async (trx) => ({
    convites: await trx
      .selectFrom("convites_familia")
      .select(["id", "nome", "lado", "grupo"])
      .where("evento_id", "=", ctx.evento.id)
      .execute(),
    pessoas: await trx
      .selectFrom("pessoas")
      .select(COLUNAS_PESSOA)
      .where("evento_id", "=", ctx.evento.id)
      .orderBy("ordem")
      .orderBy("criado_em")
      .execute(),
    papeis: await trx.selectFrom("pessoa_papeis").select(["pessoa_id", "papel"]).where("evento_id", "=", ctx.evento.id).execute(),
  }));
  const mapaPapeis = agruparPapeis(papeis);
  const porConvite = new Map<string, Pessoa[]>();
  for (const p of pessoas) porConvite.set(p.convite_id, [...(porConvite.get(p.convite_id) ?? []), paraPessoa(p, mapaPapeis)]);
  return convites
    .map((c) => ({ ...c, pessoas: porConvite.get(c.id) ?? [] }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** null se não existe ou não é do casamento (o RLS também esconde). */
export async function obterConvite(ctx: ContextoComEvento, id: string): Promise<ConviteFamilia | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { convite, pessoas, papeis } = await consultar(ctx, async (trx) => ({
    convite: await trx
      .selectFrom("convites_familia")
      .select(["id", "nome", "lado", "grupo"])
      .where("id", "=", id)
      .where("evento_id", "=", ctx.evento.id)
      .executeTakeFirst(),
    pessoas: await trx
      .selectFrom("pessoas")
      .select(COLUNAS_PESSOA)
      .where("convite_id", "=", id)
      .where("evento_id", "=", ctx.evento.id)
      .orderBy("ordem")
      .orderBy("criado_em")
      .execute(),
    papeis: await trx
      .selectFrom("pessoa_papeis")
      .innerJoin("pessoas", "pessoas.id", "pessoa_papeis.pessoa_id")
      .select(["pessoa_papeis.pessoa_id", "pessoa_papeis.papel"])
      .where("pessoas.convite_id", "=", id)
      .where("pessoa_papeis.evento_id", "=", ctx.evento.id)
      .execute(),
  }));
  const mapaPapeis = agruparPapeis(papeis);
  return convite ? { ...convite, pessoas: pessoas.map((p) => paraPessoa(p, mapaPapeis)) } : null;
}

/** Só os totais (Painel, Estilo): contados no banco, sem trazer a lista inteira. */
export async function contarConvidados(ctx: ContextoComEvento): Promise<{ pessoas: number; confirmados: number; pendentes: number }> {
  const r = await consultar(ctx, (trx) =>
    trx
      .selectFrom("pessoas")
      .select((eb) => [
        eb.fn.countAll<string>().as("pessoas"),
        eb.fn.countAll<string>().filterWhere("confirmacao", "=", "confirmado").as("confirmados"),
        eb.fn.countAll<string>().filterWhere("confirmacao", "=", "pendente").as("pendentes"),
      ])
      .where("evento_id", "=", ctx.evento.id)
      .executeTakeFirstOrThrow(),
  );
  return { pessoas: Number(r.pessoas), confirmados: Number(r.confirmados), pendentes: Number(r.pendentes) };
}
