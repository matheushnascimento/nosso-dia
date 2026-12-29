import "server-only";
import { ordenarItens, type ItemCronograma } from "@/lib/cronograma";
import { consultar, type ContextoComEvento } from "@/lib/dal";

/** Itens do cronograma do casamento, na ordem do dia (madrugada no fim). */
export async function listarItens(ctx: ContextoComEvento): Promise<ItemCronograma[]> {
  const linhas = await consultar(ctx, (trx) =>
    trx
      .selectFrom("cronograma_itens")
      .select(["id", "horario", "titulo", "local", "responsavel", "fornecedor_id", "notas", "modelo"])
      .where("evento_id", "=", ctx.evento.id)
      .execute(),
  );
  return ordenarItens(
    linhas.map((l) => ({
      id: l.id,
      horario: l.horario.slice(0, 5),
      titulo: l.titulo,
      local: l.local,
      responsavel: l.responsavel,
      fornecedorId: l.fornecedor_id,
      notas: l.notas,
      modelo: l.modelo,
    })),
  );
}
