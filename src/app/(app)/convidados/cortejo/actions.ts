"use server";

import { sql } from "kysely";
import { refresh } from "next/cache";
import { ehPapelCortejo, ehSituacaoTraje, ordenar, type SituacaoTraje } from "@/lib/cortejo";
import { carregarCortejo } from "@/lib/cortejo-dados";
import { consultar, requireEvento } from "@/lib/dal";
import { mensagemDeErro, type EstadoForm, falha, type ResultadoAcao } from "@/lib/erros";
import { texto } from "@/lib/formato";

/** Toda action reautentica pela DAL, roda como o usuário (RLS valendo) e filtra por evento_id. */

const UUID = /^[0-9a-f-]{36}$/i;

function lerLink(bruto: string): string | null | { erro: string } {
  if (!bruto) return null;
  try {
    const url = new URL(bruto);
    if ((url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && bruto.length <= 2000) {
      return url.toString();
    }
  } catch {
    // cai no erro abaixo
  }
  return { erro: "O link precisa começar com http:// ou https://" };
}

export async function salvarOrientacao(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const papel = texto(fd, "papel");
  if (!ehPapelCortejo(papel)) return { erro: "Papel inválido." };
  const cor = texto(fd, "cor");
  const tecido = texto(fd, "tecido");
  const observacao = texto(fd, "observacao");
  // devolvidos no erro: o React limpa o formulário depois da action
  const campos = { cor, tecido, observacao, referencia: texto(fd, "referencia") };
  if (cor.length > 80 || tecido.length > 80) return { erro: "Cor e tecido: até 80 caracteres.", campos };
  if (observacao.length > 1000) return { erro: "Observação: até 1.000 caracteres.", campos };
  const referencia = lerLink(campos.referencia);
  if (referencia && typeof referencia === "object") return { erro: referencia.erro, campos };

  const valores = { cor: cor || null, tecido: tecido || null, referencia, observacao: observacao || null };
  try {
    await consultar(ctx, async (trx) => {
      if (!valores.cor && !valores.tecido && !valores.referencia && !valores.observacao) {
        await trx.deleteFrom("cortejo_orientacoes").where("evento_id", "=", ctx.evento.id).where("papel", "=", papel).execute();
        return;
      }
      await trx
        .insertInto("cortejo_orientacoes")
        .values({ evento_id: ctx.evento.id, papel, ...valores })
        .onConflict((oc) => oc.columns(["evento_id", "papel"]).doUpdateSet(valores))
        .execute();
    });
  } catch (e) {
    return { erro: mensagemDeErro(e, "Não foi possível salvar a orientação."), campos };
  }
  refresh();
  return { ok: "Orientação salva." };
}

/** `linha` = "<pessoa>:<papel>:<situação>" (vários botões no mesmo formulário). */
export async function definirTraje(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const [pessoaId, papel, situacao] = texto(fd, "linha").split(":");
  if (!UUID.test(pessoaId ?? "") || !ehPapelCortejo(papel ?? "") || !ehSituacaoTraje(situacao ?? "")) return {};
  try {
    await consultar(ctx, (trx) =>
      trx
        .updateTable("pessoa_papeis")
        .set({ traje: situacao as SituacaoTraje })
        .where("evento_id", "=", ctx.evento.id)
        .where("pessoa_id", "=", pessoaId)
        .where("papel", "=", papel)
        .execute(),
    );
  } catch (e) {
    return falha("definirTraje", e);
  }
  refresh();
  return {};
}


/** Sobe ou desce uma pessoa na entrada e renumera o cortejo inteiro (1..n, corrige empates e quem não tinha posição). */
export async function moverEntrada(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const pessoaId = texto(fd, "pessoa");
  const papel = texto(fd, "papel");
  const paraCima = texto(fd, "direcao") === "cima";
  try {
    const { membros } = await carregarCortejo(ctx);
    const lista = ordenar(membros);
    const i = lista.findIndex((m) => m.pessoaId === pessoaId && m.papel === papel);
    const j = paraCima ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= lista.length) return {};
    [lista[i], lista[j]] = [lista[j], lista[i]];
    // uma atualização só: posição = ordem no array (1..n)
    await consultar(ctx, (trx) =>
      sql`update public.pessoa_papeis pp set ordem = v.pos
            from unnest(${lista.map((m) => m.pessoaId)}::uuid[], ${lista.map((m) => m.papel)}::text[])
                 with ordinality as v(pessoa_id, papel, pos)
           where pp.pessoa_id = v.pessoa_id and pp.papel = v.papel and pp.evento_id = ${ctx.evento.id}`.execute(trx),
    );
  } catch (e) {
    return falha("moverEntrada", e);
  }
  refresh();
  return {};
}


export async function alternarJunto(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const pessoaId = texto(fd, "pessoa");
  const papel = texto(fd, "papel");
  if (!UUID.test(pessoaId) || !ehPapelCortejo(papel)) return {};
  try {
    await consultar(ctx, (trx) =>
      trx
        .updateTable("pessoa_papeis")
        .set((eb) => ({ junto_anterior: eb.not(eb.ref("junto_anterior")) }))
        .where("evento_id", "=", ctx.evento.id)
        .where("pessoa_id", "=", pessoaId)
        .where("papel", "=", papel)
        .execute(),
    );
  } catch (e) {
    return falha("alternarJunto", e);
  }
  refresh();
  return {};
}


export async function salvarNota(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const pessoaId = texto(fd, "pessoa");
  const papel = texto(fd, "papel");
  const nota = texto(fd, "nota").replace(/\s+/g, " ").slice(0, 120);
  if (!UUID.test(pessoaId) || !ehPapelCortejo(papel)) return {};
  try {
    await consultar(ctx, (trx) =>
      trx
        .updateTable("pessoa_papeis")
        .set({ nota_entrada: nota || null })
        .where("evento_id", "=", ctx.evento.id)
        .where("pessoa_id", "=", pessoaId)
        .where("papel", "=", papel)
        .execute(),
    );
  } catch (e) {
    return falha("salvarNota", e);
  }
  refresh();
  return {};
}

