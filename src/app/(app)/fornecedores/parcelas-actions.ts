"use server";

import { refresh } from "next/cache";
import { consultar, requireEvento } from "@/lib/dal";
import { hojeSP } from "@/lib/datas";
import { camposDe, falha, mensagemDeErro, type EstadoForm, type ResultadoAcao } from "@/lib/erros";
import { obterFornecedor } from "@/lib/fornecedores";
import { parseBRL, parseInteiro, pluralizar, texto } from "@/lib/formato";
import { dividirParcelas } from "@/lib/parcelas";
import { ehUuid } from "@/lib/validacao";

const CAMPOS = ["entrada", "vencimento_entrada", "vezes", "primeiro_vencimento"];

/**
 * Gera (ou refaz) as parcelas do fornecedor a partir do valor contratado: entrada + N vezes.
 * Troca o plano inteiro; se alguma parcela já foi paga, não mexe (o casal desmarca antes, se quiser refazer).
 */
export async function gerarParcelas(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const campos = camposDe(fd, CAMPOS);
  const f = await obterFornecedor(ctx, texto(fd, "fornecedor"));
  if (!f) return { erro: "Fornecedor não encontrado.", campos };

  const entrada = parseBRL(campos.entrada) ?? 0;
  if (Number.isNaN(entrada)) return { erro: "Entrada inválida. Use um valor como 2.500,00.", campos };
  const vezes = parseInteiro(campos.vezes) ?? 0;
  const plano = dividirParcelas({
    total: f.valorContratado ?? 0,
    entrada,
    vencimentoEntrada: campos.vencimento_entrada,
    vezes,
    primeiroVencimento: campos.primeiro_vencimento,
  });
  if ("erro" in plano) return { erro: plano.erro, campos };

  try {
    const pagas = await consultar(ctx, async (trx) => {
      const pagas = await trx
        .selectFrom("parcelas")
        .select("id")
        .where("evento_id", "=", ctx.evento.id)
        .where("fornecedor_id", "=", f.id)
        .where("paga_em", "is not", null)
        .execute();
      if (pagas.length) return pagas.length;
      await trx.deleteFrom("parcelas").where("evento_id", "=", ctx.evento.id).where("fornecedor_id", "=", f.id).execute();
      await trx
        .insertInto("parcelas")
        .values(
          plano.map((p) => ({
            evento_id: ctx.evento.id,
            fornecedor_id: f.id,
            numero: p.numero,
            valor_centavos: p.valor,
            vencimento: p.vencimento,
          })),
        )
        .execute();
      return 0;
    });
    if (pagas) {
      return {
        erro: `Já há ${pluralizar(pagas, "parcela paga", "parcelas pagas")}. Para refazer o plano, desmarquem os pagamentos antes.`,
        campos,
      };
    }
  } catch (e) {
    console.error("[nosso-dia] gerarParcelas:", e);
    return { erro: mensagemDeErro(e, "Não foi possível gerar as parcelas."), campos };
  }
  refresh();
  return { ok: plano.length === 1 ? "Pagamento à vista registrado." : `${plano.length} parcelas geradas.` };
}

/** Marca a parcela como paga hoje, ou desmarca. */
export async function alternarParcela(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const id = texto(fd, "id");
  if (!ehUuid(id)) return {};
  const pagar = texto(fd, "pagar") === "1";
  try {
    await consultar(ctx, (trx) =>
      trx
        .updateTable("parcelas")
        .set(pagar ? { paga_em: hojeSP(), paga_por: ctx.userId } : { paga_em: null, paga_por: null })
        .where("id", "=", id)
        .where("evento_id", "=", ctx.evento.id)
        .execute(),
    );
  } catch (e) {
    return falha("alternarParcela", e);
  }
  refresh();
  return {};
}

/** Apaga o plano de parcelas do fornecedor (só se nenhuma foi paga). */
export async function excluirParcelas(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const fornecedorId = texto(fd, "fornecedor");
  if (!ehUuid(fornecedorId)) return {};
  try {
    const pagas = await consultar(ctx, async (trx) => {
      const pagas = await trx
        .selectFrom("parcelas")
        .select("id")
        .where("evento_id", "=", ctx.evento.id)
        .where("fornecedor_id", "=", fornecedorId)
        .where("paga_em", "is not", null)
        .execute();
      if (!pagas.length) {
        await trx.deleteFrom("parcelas").where("evento_id", "=", ctx.evento.id).where("fornecedor_id", "=", fornecedorId).execute();
      }
      return pagas.length;
    });
    if (pagas) return { erro: "Há parcelas pagas. Desmarquem os pagamentos antes de apagar o plano." };
  } catch (e) {
    return falha("excluirParcelas", e);
  }
  refresh();
  return {};
}
