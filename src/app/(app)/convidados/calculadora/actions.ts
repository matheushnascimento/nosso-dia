"use server";

import { refresh } from "next/cache";
import { LIMITES, ehLembrancinhaPor, ehPerfilBebida } from "@/lib/calculadora";
import { consultar, requireEvento } from "@/lib/dal";
import { mensagemDeErro, type EstadoForm, falha, type ResultadoAcao, camposDe } from "@/lib/erros";
import { parseInteiro, texto } from "@/lib/formato";

const COLUNA = {
  pendentesPct: "pendentes_pct",
  pessoasPorMesa: "pessoas_por_mesa",
  horasFesta: "horas_festa",
  bebemAlcoolPct: "bebem_alcool_pct",
  docesPorPessoa: "doces_por_pessoa",
  convidadosPorGarcom: "convidados_por_garcom",
  lembrancinhaMargemPct: "lembrancinha_margem_pct",
} as const;

const NOMES: Record<keyof typeof COLUNA, string> = {
  pendentesPct: "Pendentes considerados",
  pessoasPorMesa: "Pessoas por mesa",
  horasFesta: "Horas de festa",
  bebemAlcoolPct: "Adultos que bebem álcool",
  docesPorPessoa: "Doces por convidado",
  convidadosPorGarcom: "Convidados por garçom",
  lembrancinhaMargemPct: "Margem das lembrancinhas",
};

export async function salvarParametros(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const ctx = await requireEvento();
  const campos = camposDe(fd, ["pendentesPct", "pessoasPorMesa", "horasFesta", "bebemAlcoolPct", "docesPorPessoa", "convidadosPorGarcom", "lembrancinhaMargemPct", "lembrancinhaPor", "perfilBebida"]);
  const valores: Record<string, number | string> = {};
  for (const [campo, coluna] of Object.entries(COLUNA) as [keyof typeof COLUNA, string][]) {
    const n = parseInteiro(fd.get(campo));
    const [min, max] = LIMITES[campo];
    if (n === null || Number.isNaN(n) || n < min || n > max) {
      return { erro: `${NOMES[campo]}: use um número inteiro de ${min} a ${max}.`, campos };
    }
    valores[coluna] = n;
  }
  const perfil = texto(fd, "perfilBebida");
  if (!ehPerfilBebida(perfil)) return { erro: "Escolha o perfil de bebida.", campos };
  valores.perfil_bebida = perfil;
  const lembrancinhaPor = texto(fd, "lembrancinhaPor");
  if (!ehLembrancinhaPor(lembrancinhaPor)) return { erro: "Escolha como contar as lembrancinhas.", campos };
  valores.lembrancinha_por = lembrancinhaPor;

  try {
    await consultar(ctx, (trx) =>
      trx
        .insertInto("calculadora_parametros")
        .values({ evento_id: ctx.evento.id, ...valores })
        .onConflict((oc) => oc.column("evento_id").doUpdateSet(valores))
        .execute(),
    );
  } catch (e) {
    return { erro: mensagemDeErro(e, "Não foi possível salvar."), campos };
  }
  refresh();
  return { ok: "Parâmetros salvos. As quantidades já foram recalculadas." };
}

/** Volta para os padrões (apaga a linha do casal). */
export async function restaurarPadrao(): Promise<ResultadoAcao> {
  const ctx = await requireEvento();
  try {
    await consultar(ctx, (trx) => trx.deleteFrom("calculadora_parametros").where("evento_id", "=", ctx.evento.id).execute());
  } catch (e) {
    return falha("restaurarPadrao", e);
  }
  refresh();
  return {};
}

