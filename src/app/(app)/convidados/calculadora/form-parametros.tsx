"use client";

import { useActionState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { Aviso, Campo, Entrada, Selecao } from "@/components/ui";
import { LEMBRANCINHA_POR, LIMITES, PADRAO, PERFIS_BEBIDA, type Parametros } from "@/lib/calculadora";
import { ESTADO_INICIAL } from "@/lib/erros";
import { restaurarPadrao, salvarParametros } from "./actions";
import { FormAcao } from "@/components/form-acao";

const CAMPOS: { campo: Exclude<keyof Parametros, "perfilBebida" | "lembrancinhaPor">; rotulo: string; sufixo?: string; dica?: string }[] = [
  { campo: "pendentesPct", rotulo: "Pendentes que vão", sufixo: "%", dica: "Quanto dos que ainda não responderam entra na conta." },
  { campo: "pessoasPorMesa", rotulo: "Pessoas por mesa" },
  { campo: "horasFesta", rotulo: "Horas de festa" },
  { campo: "bebemAlcoolPct", rotulo: "Adultos que bebem álcool", sufixo: "%" },
  { campo: "docesPorPessoa", rotulo: "Doces por convidado" },
  { campo: "convidadosPorGarcom", rotulo: "Convidados por garçom" },
  { campo: "lembrancinhaMargemPct", rotulo: "Margem das lembrancinhas", sufixo: "%" },
];

export function FormParametros({ parametros, personalizados }: { parametros: Parametros; personalizados: boolean }) {
  const [estado, acao] = useActionState(salvarParametros, ESTADO_INICIAL);
  // no erro, o que foi digitado volta como padrão (o React limpa o formulário depois da action)
  const v: Record<string, string | number> = estado.erro && estado.campos ? { ...parametros, ...estado.campos } : parametros;
  return (
    <div className="flex flex-col gap-3">
      <form action={acao} key={JSON.stringify(v)} className="flex flex-col gap-3">
        {estado.erro && <Aviso>{estado.erro}</Aviso>}
        {estado.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
        <div className="grid grid-cols-2 gap-3">
          {CAMPOS.map(({ campo, rotulo, sufixo, dica }) => (
            <Campo key={campo} rotulo={sufixo ? `${rotulo} (${sufixo})` : rotulo} dica={dica} className={dica ? "col-span-2" : undefined}>
              <Entrada
                name={campo}
                type="number"
                inputMode="numeric"
                required
                min={LIMITES[campo][0]}
                max={LIMITES[campo][1]}
                defaultValue={v[campo]}
              />
            </Campo>
          ))}
          <Campo rotulo="Lembrancinhas" className="col-span-2">
            <Selecao name="lembrancinhaPor" defaultValue={v.lembrancinhaPor}>
              {Object.entries(LEMBRANCINHA_POR).map(([v, { rotulo }]) => (
                <option key={v} value={v}>
                  {rotulo}
                </option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Perfil de bebida" className="col-span-2" dica="Leve: almoço ou família. Animado: festa longa, pista cheia.">
            <Selecao name="perfilBebida" defaultValue={v.perfilBebida}>
              {Object.entries(PERFIS_BEBIDA).map(([v, { rotulo }]) => (
                <option key={v} value={v}>
                  {rotulo}
                </option>
              ))}
            </Selecao>
          </Campo>
        </div>
        <div>
          <BotaoEnviar variante="secundario">Recalcular</BotaoEnviar>
        </div>
      </form>
      {personalizados && (
        <FormAcao acao={restaurarPadrao}>
          <button className="text-sm text-tinta-suave underline-offset-4 hover:text-tinta hover:underline">
            Voltar aos padrões ({PADRAO.pessoasPorMesa} por mesa, {PADRAO.horasFesta} horas…)
          </button>
        </FormAcao>
      )}
    </div>
  );
}
