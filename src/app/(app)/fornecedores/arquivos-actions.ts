"use server";

import { refresh } from "next/cache";
import { apagarArquivos, conferirArquivo } from "@/lib/armazenamento";
import { caminhoPermitido } from "@/lib/arquivos-acesso";
import { LIMITE_ARQUIVO, MIMES_ACEITOS, ehItemDoContrato, ehTipoArquivo } from "@/lib/contrato";
import { consultar, requireEvento } from "@/lib/dal";
import { mensagemDeErro, type EstadoForm, falha, type ResultadoAcao } from "@/lib/erros";
import { obterFornecedor } from "@/lib/fornecedores";
import { texto } from "@/lib/formato";
import { ehUuid } from "@/lib/validacao";

/**
 * Depois que o navegador enviou o arquivo (direto para a Blob, ou para a pasta local em desenvolvimento), registra
 * no banco. Não confia no que o navegador diz: confere pasta, tamanho e tipo no próprio armazenamento. Se algo não
 * bate, apaga o arquivo enviado.
 */
export async function registrarArquivo(dados: { fornecedorId: string; caminho: string; nome: string; tipo: string }): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const { fornecedorId, caminho } = dados;
  const nome = String(dados.nome ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || "arquivo";
  if (!ehTipoArquivo(dados.tipo)) return { erro: "Escolha o tipo do arquivo." };
  if (!(await caminhoPermitido(ctx, fornecedorId, caminho))) return { erro: "Fornecedor não encontrado." };

  const enviado = await conferirArquivo(caminho);
  if (!enviado) return { erro: "O arquivo não chegou. Tente de novo." };
  if (enviado.tamanho > LIMITE_ARQUIVO || !(MIMES_ACEITOS as readonly string[]).includes(enviado.mime)) {
    await apagarArquivos([caminho]);
    return { erro: "Só PDF ou imagem, até 20 MB." };
  }
  try {
    await consultar(ctx, (trx) =>
      trx
        .insertInto("arquivos")
        .values({
          evento_id: ctx.evento.id,
          fornecedor_id: fornecedorId,
          tipo: dados.tipo as "contrato" | "proposta" | "outro",
          nome,
          caminho,
          tamanho: enviado.tamanho,
          mime: enviado.mime,
          criado_por: ctx.userId,
        })
        .execute(),
    );
  } catch (e) {
    await apagarArquivos([caminho]);
    return { erro: mensagemDeErro(e, "Não foi possível guardar o arquivo.") };
  }
  refresh();
  return { ok: `“${nome}” anexado.` };
}

export async function excluirArquivo(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const id = texto(fd, "id");
  if (!ehUuid(id)) return {};
  try {
    const apagado = await consultar(ctx, (trx) =>
      trx.deleteFrom("arquivos").where("id", "=", id).where("evento_id", "=", ctx.evento.id).returning("caminho").executeTakeFirst(),
    );
    if (apagado) await apagarArquivos([apagado.caminho]);
  } catch (e) {
    return falha("excluirArquivo", e);
  }
  refresh();
  return {};
}


/** Marca ou desmarca um item do checklist de cláusulas. */
export async function alternarItemContrato(fd: FormData): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  const fornecedorId = texto(fd, "fornecedor");
  const item = texto(fd, "item");
  const f = await obterFornecedor(ctx, fornecedorId);
  if (!f || !ehItemDoContrato(f.categoria, item)) return {};
  try {
    await consultar(ctx, async (trx) => {
      const apagado = await trx
        .deleteFrom("contrato_revisao")
        .where("fornecedor_id", "=", f.id)
        .where("evento_id", "=", ctx.evento.id)
        .where("item", "=", item)
        .executeTakeFirst();
      if (!apagado.numDeletedRows) {
        await trx.insertInto("contrato_revisao").values({ fornecedor_id: f.id, evento_id: ctx.evento.id, item }).execute();
      }
    });
  } catch (e) {
    return falha("alternarItemContrato", e);
  }
  refresh();
  return {};
}

