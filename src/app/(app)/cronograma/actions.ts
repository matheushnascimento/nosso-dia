"use server";

import { refresh } from "next/cache";
import { lerItem, montarModelo } from "@/lib/cronograma";
import { consultar, requireEvento } from "@/lib/dal";
import { camposDe, falha, mensagemDeErro, type EstadoForm, type ResultadoAcao } from "@/lib/erros";
import { texto } from "@/lib/formato";
import { listarFornecedores } from "@/lib/fornecedores";
import { ehUuid } from "@/lib/validacao";

const CAMPOS = ["horario", "titulo", "local", "responsavel", "fornecedor", "notas"];

/** Cria (sem id) ou edita (com id) um item. O banco confere que o fornecedor é do casamento. */
export async function salvarItem(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const campos = camposDe(fd, CAMPOS);
  const id = texto(fd, "id");
  if (id && !ehUuid(id)) return { erro: "Item não encontrado.", campos };
  const item = lerItem(campos as Parameters<typeof lerItem>[0]);
  if ("erro" in item) return { erro: item.erro, campos };
  if (item.fornecedorId && !ehUuid(item.fornecedorId)) return { erro: "Fornecedor inválido.", campos };

  const valores = {
    horario: item.horario,
    titulo: item.titulo,
    local: item.local,
    responsavel: item.responsavel,
    fornecedor_id: item.fornecedorId,
    notas: item.notas,
  };
  try {
    if (id) {
      const r = await consultar(ctx, (trx) =>
        trx.updateTable("cronograma_itens").set(valores).where("id", "=", id).where("evento_id", "=", ctx.evento.id).executeTakeFirst(),
      );
      if (!r.numUpdatedRows) return { erro: "Item não encontrado.", campos };
    } else {
      await consultar(ctx, (trx) => trx.insertInto("cronograma_itens").values({ evento_id: ctx.evento.id, ...valores }).execute());
    }
  } catch (e) {
    return { erro: mensagemDeErro(e, "Não foi possível salvar o item."), campos };
  }
  refresh();
  return { ok: id ? "Item salvo." : "Item adicionado." };
}

export async function excluirItem(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const id = texto(fd, "id");
  if (!ehUuid(id)) return {};
  try {
    await consultar(ctx, (trx) => trx.deleteFrom("cronograma_itens").where("id", "=", id).where("evento_id", "=", ctx.evento.id).execute());
  } catch (e) {
    return falha("excluirItemCronograma", e);
  }
  refresh();
  return {};
}

/**
 * Monta o cronograma a partir do modelo e dos horários da cerimônia e da festa, ligando cada item ao
 * fornecedor contratado da categoria. Itens do modelo que já existem ficam como estão.
 */
export async function usarModelo(): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const contratados = (await listarFornecedores(ctx))
    .filter((f) => f.status === "contratado")
    .map((f) => ({ id: f.id, nome: f.nome, categoria: f.categoria }));
  const itens = montarModelo(
    { cerimonia: ctx.evento.horario_cerimonia?.slice(0, 5) ?? null, festa: ctx.evento.horario_festa?.slice(0, 5) ?? null },
    contratados,
  );
  if (!itens) return { erro: "Informem antes o horário da cerimônia ou da festa, em Configurações." };
  try {
    await consultar(ctx, (trx) =>
      trx
        .insertInto("cronograma_itens")
        .values(
          itens.map((i) => ({
            evento_id: ctx.evento.id,
            horario: i.horario,
            titulo: i.titulo,
            local: i.local,
            responsavel: i.responsavel,
            fornecedor_id: i.fornecedorId,
            modelo: i.modelo,
          })),
        )
        .onConflict((oc) => oc.columns(["evento_id", "modelo"]).doNothing())
        .execute(),
    );
  } catch (e) {
    return falha("usarModeloCronograma", e);
  }
  refresh();
  return {};
}
