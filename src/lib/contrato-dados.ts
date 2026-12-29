import "server-only";
import type { TipoArquivo } from "@/lib/contrato";
import { consultar, type ContextoComEvento } from "@/lib/dal";

export type Arquivo = { id: string; tipo: TipoArquivo; nome: string; tamanho: number; mime: string; criadoEm: string };

/** Arquivos e itens marcados da revisão do contrato de um fornecedor. */
export async function carregarContrato(ctx: ContextoComEvento, fornecedorId: string): Promise<{ arquivos: Arquivo[]; marcados: string[] }> {
  const { arquivos, marcados } = await consultar(ctx, async (trx) => ({
    arquivos: await trx
      .selectFrom("arquivos")
      .select(["id", "tipo", "nome", "tamanho", "mime", "criado_em"])
      .where("fornecedor_id", "=", fornecedorId)
      .where("evento_id", "=", ctx.evento.id)
      .orderBy("criado_em", "desc")
      .execute(),
    marcados: await trx
      .selectFrom("contrato_revisao")
      .select("item")
      .where("fornecedor_id", "=", fornecedorId)
      .where("evento_id", "=", ctx.evento.id)
      .execute(),
  }));
  return {
    arquivos: arquivos.map((a) => ({ id: a.id, tipo: a.tipo, nome: a.nome, tamanho: a.tamanho, mime: a.mime, criadoEm: a.criado_em })),
    marcados: marcados.map((m) => m.item),
  };
}

export type Proposta = Pick<Arquivo, "id" | "nome">;

/** Propostas anexadas de vários fornecedores (para o comparador), da mais recente para a mais antiga. */
export async function propostasDe(ctx: ContextoComEvento, fornecedores: string[]): Promise<Map<string, Proposta[]>> {
  if (!fornecedores.length) return new Map();
  const linhas = await consultar(ctx, (trx) =>
    trx
      .selectFrom("arquivos")
      .select(["id", "nome", "fornecedor_id"])
      .where("evento_id", "=", ctx.evento.id)
      .where("fornecedor_id", "in", fornecedores)
      .where("tipo", "=", "proposta")
      .orderBy("criado_em", "desc")
      .execute(),
  );
  const mapa = new Map<string, Proposta[]>();
  for (const l of linhas) mapa.set(l.fornecedor_id, [...(mapa.get(l.fornecedor_id) ?? []), { id: l.id, nome: l.nome }]);
  return mapa;
}
