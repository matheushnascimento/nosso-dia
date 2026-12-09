import "server-only";
import { consultar, type ContextoComEvento } from "@/lib/dal";
import { somarDiasISO } from "@/lib/datas";
import type { Parcela } from "@/lib/parcelas";

const COLUNAS = ["id", "fornecedor_id", "numero", "valor_centavos", "vencimento", "paga_em"] as const;

function normalizar(l: { id: string; fornecedor_id: string; numero: number; valor_centavos: number; vencimento: string; paga_em: string | null }): Parcela {
  return { id: l.id, fornecedorId: l.fornecedor_id, numero: l.numero, valor: l.valor_centavos, vencimento: l.vencimento, pagaEm: l.paga_em };
}

/** Parcelas de um fornecedor, na ordem (entrada primeiro). */
export async function listarParcelas(ctx: ContextoComEvento, fornecedorId: string): Promise<Parcela[]> {
  const linhas = await consultar(ctx, (trx) =>
    trx
      .selectFrom("parcelas")
      .select(COLUNAS)
      .where("evento_id", "=", ctx.evento.id)
      .where("fornecedor_id", "=", fornecedorId)
      .orderBy("numero")
      .execute(),
  );
  return linhas.map(normalizar);
}

export type ParcelaComFornecedor = Parcela & { fornecedor: string; vezes: number };

/**
 * Para o painel: parcelas em aberto atrasadas (todas) e as que vencem até `dias` dias depois de hoje.
 * `vezes` é quantas parcelas (fora a entrada) o fornecedor tem, para o rótulo "2/10".
 */
export async function parcelasEmAberto(ctx: ContextoComEvento, hoje: string, dias = 30): Promise<ParcelaComFornecedor[]> {
  const ate = somarDiasISO(hoje, dias);
  const linhas = await consultar(ctx, (trx) =>
    trx
      .selectFrom("parcelas as p")
      .innerJoin("fornecedores as f", "f.id", "p.fornecedor_id")
      .select(["p.id", "p.fornecedor_id", "p.numero", "p.valor_centavos", "p.vencimento", "p.paga_em", "f.nome as fornecedor"])
      .select((eb) =>
        eb
          .selectFrom("parcelas as q")
          .select((e) => e.fn.countAll<number>().as("n"))
          .whereRef("q.fornecedor_id", "=", "p.fornecedor_id")
          .where("q.numero", ">", 0)
          .as("vezes"),
      )
      .where("p.evento_id", "=", ctx.evento.id)
      .where("p.paga_em", "is", null)
      .where("p.vencimento", "<=", ate)
      .orderBy("p.vencimento")
      .orderBy("f.nome")
      .execute(),
  );
  return linhas.map((l) => ({ ...normalizar(l), fornecedor: l.fornecedor, vezes: Number(l.vezes ?? 0) }));
}

/** Quanto já foi pago, por categoria de fornecedor (para o orçamento). */
export async function pagoPorCategoria(ctx: ContextoComEvento): Promise<Map<string, number>> {
  const linhas = await consultar(ctx, (trx) =>
    trx
      .selectFrom("parcelas as p")
      .innerJoin("fornecedores as f", "f.id", "p.fornecedor_id")
      .select("f.categoria")
      .select((eb) => eb.fn.sum<number>("p.valor_centavos").as("pago"))
      .where("p.evento_id", "=", ctx.evento.id)
      .where("p.paga_em", "is not", null)
      .groupBy("f.categoria")
      .execute(),
  );
  return new Map(linhas.map((l) => [l.categoria, Number(l.pago)]));
}
