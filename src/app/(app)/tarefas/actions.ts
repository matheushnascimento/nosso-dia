"use server";

import { refresh } from "next/cache";
import { consultar, requireEvento } from "@/lib/dal";
import { mensagemDeErro, type EstadoForm, tentar, type ResultadoAcao, camposDe } from "@/lib/erros";
import { parseInteiro, texto } from "@/lib/formato";
import { CATEGORIAS } from "@/lib/rotulos";

/**
 * Toda action reautentica pela DAL, roda como o usuário (RLS valendo) e filtra por evento_id.
 * O RLS no banco é a garantia final; o filtro aqui é defesa em profundidade.
 */

function lerResponsavel(fd: FormData): string | null {
  const r = texto(fd, "responsavel");
  return r && r !== "ambos" ? r : null;
}

function lerCategoria(fd: FormData): string {
  const c = texto(fd, "categoria");
  return c in CATEGORIAS ? c : "outros";
}

/** Prazo da tarefa: "relativo" (X dias antes), "fixo" (data) ou "nenhum". */
function lerPrazo(fd: FormData): { offset_dias: number | null; prazo_fixo: string | null } | { erro: string } {
  const modo = texto(fd, "modo_prazo");
  if (modo === "fixo") {
    const data = texto(fd, "prazo_fixo");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Escolha a data do prazo." };
    return { offset_dias: null, prazo_fixo: data };
  }
  if (modo === "relativo") {
    const dias = parseInteiro(fd.get("dias_antes"));
    if (dias === null || Number.isNaN(dias) || dias < 0 || dias > 730) {
      return { erro: "Informe quantos dias antes do casamento (0 a 730)." };
    }
    return { offset_dias: -dias, prazo_fixo: null };
  }
  return { offset_dias: null, prazo_fixo: null };
}

export async function criarTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const campos = camposDe(fd, ["titulo", "categoria", "responsavel", "modo_prazo", "dias_antes", "prazo_fixo", "descricao"]);
  const titulo = texto(fd, "titulo");
  if (!titulo) return { erro: "Dê um nome para a tarefa.", campos };
  const prazo = lerPrazo(fd);
  if ("erro" in prazo) return { erro: prazo.erro, campos };

  try {
    await consultar(ctx, (trx) =>
      trx
        .insertInto("tarefas")
        .values({
          evento_id: ctx.evento.id,
          titulo,
          descricao: texto(fd, "descricao") || null,
          categoria: lerCategoria(fd),
          responsavel: lerResponsavel(fd),
          ordem: 1000,
          ...prazo,
        })
        .execute(),
    );
  } catch (e) {
    return { erro: mensagemDeErro(e, "Não foi possível criar a tarefa."), campos };
  }

  refresh();
  return { ok: `“${titulo}” adicionada.` };
}

export async function alternarTarefa(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const id = texto(fd, "id");
  const concluir = texto(fd, "concluir") === "1";
  const r = await tentar("alternarTarefa", () =>
    consultar(ctx, (trx) =>
      trx
        .updateTable("tarefas")
        .set({ status: concluir ? "concluida" : "pendente" })
        .where("id", "=", id)
        .where("evento_id", "=", ctx.evento.id)
        .execute(),
    ),
  );
  refresh();
  return r;
}


export async function editarTarefa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const campos = camposDe(fd, ["titulo", "categoria", "responsavel", "prazo_fixo", "descricao"]);
  const id = texto(fd, "id");
  const titulo = texto(fd, "titulo");
  if (!titulo) return { erro: "A tarefa precisa de um nome.", campos };

  // Prazo fixo vazio = volta a acompanhar a data do casamento.
  const prazoFixo = texto(fd, "prazo_fixo");
  if (prazoFixo && !/^\d{4}-\d{2}-\d{2}$/.test(prazoFixo)) return { erro: "Data de prazo inválida.", campos };

  try {
    await consultar(ctx, (trx) =>
      trx
        .updateTable("tarefas")
        .set({
          titulo,
          descricao: texto(fd, "descricao") || null,
          categoria: lerCategoria(fd),
          responsavel: lerResponsavel(fd),
          prazo_fixo: prazoFixo || null,
        })
        .where("id", "=", id)
        .where("evento_id", "=", ctx.evento.id)
        .execute(),
    );
  } catch (e) {
    return { erro: mensagemDeErro(e, "Não foi possível salvar."), campos };
  }

  refresh();
  return { ok: "Salvo." };
}

export async function excluirTarefa(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const r = await tentar("excluirTarefa", () =>
    consultar(ctx, (trx) =>
      trx.deleteFrom("tarefas").where("id", "=", texto(fd, "id")).where("evento_id", "=", ctx.evento.id).execute(),
    ),
  );
  refresh();
  return r;
}


// ---------------------------------------------------------------------------
// Subitens. O RLS (eh_membro_tarefa) garante o acesso; a action confere de novo
// que a tarefa é do casamento antes de inserir.
// ---------------------------------------------------------------------------

export async function alternarSubitem(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const r = await tentar("alternarSubitem", () =>
    consultar(ctx, (trx) =>
      trx.updateTable("tarefa_subitens").set({ feito: texto(fd, "feito") === "1" }).where("id", "=", texto(fd, "id")).execute(),
    ),
  );
  refresh();
  return r;
}


export async function adicionarSubitem(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const tarefaId = texto(fd, "tarefa_id");
  const novo = texto(fd, "texto").slice(0, 200);
  if (!novo) return {};

  const r = await tentar("adicionarSubitem", () =>
    consultar(ctx, async (trx) => {
      const tarefa = await trx
        .selectFrom("tarefas")
        .select("id")
        .where("id", "=", tarefaId)
        .where("evento_id", "=", ctx.evento.id)
        .executeTakeFirst();
      if (!tarefa) return;
      await trx.insertInto("tarefa_subitens").values({ tarefa_id: tarefaId, texto: novo, ordem: 1000 }).execute();
    }),
  );
  refresh();
  return r;
}


export async function excluirSubitem(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const r = await tentar("excluirSubitem", () =>
    consultar(ctx, (trx) => trx.deleteFrom("tarefa_subitens").where("id", "=", texto(fd, "id")).execute()),
  );
  refresh();
  return r;
}

