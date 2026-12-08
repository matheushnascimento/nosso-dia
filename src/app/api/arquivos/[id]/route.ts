import { NextResponse } from "next/server";
import { contextoDaRota } from "@/lib/arquivos-acesso";
import { lerArquivo } from "@/lib/armazenamento";
import { consultar } from "@/lib/dal";
import { ehUuid } from "@/lib/validacao";

/**
 * Download de um arquivo do casal. O registro é lido como o usuário (RLS): de outro casamento, nem existe.
 * Sem cache compartilhado: a resposta é privada.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const ctx = await contextoDaRota();
  if (!ctx) return new NextResponse("Não autorizado", { status: 401 });
  const { id } = await params;
  if (!ehUuid(id)) return new NextResponse("Não encontrado", { status: 404 });
  const registro = await consultar(ctx, (trx) =>
    trx
      .selectFrom("arquivos")
      .select(["caminho", "nome", "mime"])
      .where("id", "=", id)
      .where("evento_id", "=", ctx.evento.id)
      .executeTakeFirst(),
  );
  if (!registro) return new NextResponse("Não encontrado", { status: 404 });
  const arquivo = await lerArquivo(registro.caminho);
  if (!arquivo) return new NextResponse("Não encontrado", { status: 404 });
  const nome = encodeURIComponent(registro.nome);
  return new Response(arquivo.corpo as BodyInit, {
    headers: {
      // o tipo vem do registro (conferido no envio), não do armazenamento
      "Content-Type": registro.mime,
      "Content-Disposition": `inline; filename*=UTF-8''${nome}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
