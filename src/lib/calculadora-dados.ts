import "server-only";
import { PADRAO, base, calcular, extras, ehLembrancinhaPor, ehPerfilBebida, type Base, type Extras, type Parametros, type Resultado } from "@/lib/calculadora";
import { listarConvites } from "@/lib/convidados-dados";
import { consultar, type ContextoComEvento } from "@/lib/dal";

export async function carregarParametros(ctx: ContextoComEvento): Promise<{ parametros: Parametros; personalizados: boolean }> {
  const linha = await consultar(ctx, (trx) =>
    trx.selectFrom("calculadora_parametros").selectAll().where("evento_id", "=", ctx.evento.id).executeTakeFirst(),
  );
  if (!linha) return { parametros: PADRAO, personalizados: false };
  return {
    personalizados: true,
    parametros: {
      pendentesPct: linha.pendentes_pct,
      pessoasPorMesa: linha.pessoas_por_mesa,
      horasFesta: linha.horas_festa,
      bebemAlcoolPct: linha.bebem_alcool_pct,
      perfilBebida: ehPerfilBebida(linha.perfil_bebida) ? linha.perfil_bebida : PADRAO.perfilBebida,
      docesPorPessoa: linha.doces_por_pessoa,
      convidadosPorGarcom: linha.convidados_por_garcom,
      lembrancinhaPor: ehLembrancinhaPor(linha.lembrancinha_por) ? linha.lembrancinha_por : PADRAO.lembrancinhaPor,
      lembrancinhaMargemPct: linha.lembrancinha_margem_pct,
    },
  };
}

export type Calculo = { base: Base; parametros: Parametros; personalizados: boolean; resultado: Resultado; extras: Extras };

/** Lista atual + parâmetros do casal → quantidades. */
export async function carregarCalculo(ctx: ContextoComEvento): Promise<Calculo> {
  const [convites, { parametros, personalizados }] = await Promise.all([listarConvites(ctx), carregarParametros(ctx)]);
  const b = base(convites, parametros.pendentesPct);
  return { base: b, parametros, personalizados, resultado: calcular(b, parametros), extras: extras(convites, b) };
}
