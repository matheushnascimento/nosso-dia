"use client";

import { useActionState, useState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { Aviso, Campo, Entrada, ValorEmReais } from "@/components/ui";
import { ESTADO_INICIAL, type EstadoForm } from "@/lib/erros";
import { formatarBRL, parseBRL } from "@/lib/formato";
import { MAX_VEZES, dividirParcelas, somarMeses } from "@/lib/parcelas";
import { gerarParcelas } from "./parcelas-actions";

type Props = { fornecedorId: string; total: number; hoje: string; refazer: boolean };

/** Entrada + N vezes a partir do valor contratado, com a prévia da divisão enquanto digita. */
export function FormParcelas(props: Props) {
  const [estado, acao] = useActionState(gerarParcelas, ESTADO_INICIAL);
  return (
    <form action={acao} className="flex flex-col gap-3">
      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {estado.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      <input type="hidden" name="fornecedor" value={props.fornecedorId} />
      {/* depois de gerar, volta aos padrões; depois de um erro, remonta com o que foi digitado */}
      <Campos key={estado.ok ?? JSON.stringify(estado.campos ?? {})} estado={estado} {...props} />
    </form>
  );
}

function Campos({ total, hoje, refazer, estado }: Props & { estado: EstadoForm }) {
  const inicial = (estado.erro && estado.campos) || {
    entrada: "",
    vencimento_entrada: hoje,
    vezes: "1",
    primeiro_vencimento: somarMeses(hoje, 1),
  };
  // só para a prévia: os campos não são controlados; o onInput acompanha o que é digitado
  const [v, setV] = useState(inicial);
  const entrada = parseBRL(v.entrada) ?? 0;
  const prevista = Number.isNaN(entrada)
    ? { erro: "Entrada inválida. Use um valor como 2.500,00." }
    : dividirParcelas({
        total,
        entrada,
        vencimentoEntrada: v.vencimento_entrada,
        vezes: Number(v.vezes) || 0,
        primeiroVencimento: v.primeiro_vencimento,
      });

  return (
    <div
      className="flex flex-col gap-3"
      onInput={(e) => {
        const { name, value } = e.target as HTMLInputElement;
        if (name in inicial) setV((x) => ({ ...x, [name]: value }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Entrada" dica="Opcional.">
          <ValorEmReais name="entrada" defaultValue={inicial.entrada} />
        </Campo>
        <Campo rotulo="Vencimento da entrada">
          <Entrada type="date" name="vencimento_entrada" defaultValue={inicial.vencimento_entrada} />
        </Campo>
        <Campo rotulo="Restante em quantas vezes">
          <Entrada type="number" name="vezes" min={0} max={MAX_VEZES} defaultValue={inicial.vezes} />
        </Campo>
        <Campo rotulo="Primeiro vencimento" dica="As outras no mesmo dia dos meses seguintes.">
          <Entrada type="date" name="primeiro_vencimento" defaultValue={inicial.primeiro_vencimento} />
        </Campo>
      </div>
      <p className="text-sm text-tinta-suave" aria-live="polite">
        {"erro" in prevista ? prevista.erro : resumo(prevista)}
      </p>
      <BotaoEnviar className="self-start" pendente="Gerando…">
        {refazer ? "Refazer as parcelas" : "Gerar parcelas"}
      </BotaoEnviar>
    </div>
  );
}

function resumo(ps: { numero: number; valor: number }[]): string {
  const entrada = ps.find((p) => p.numero === 0);
  const vezes = ps.filter((p) => p.numero > 0);
  const partes: string[] = [];
  if (entrada) partes.push(`entrada de ${formatarBRL(entrada.valor)}`);
  if (vezes.length) {
    const base = vezes[0].valor;
    const ultima = vezes.at(-1)!.valor;
    partes.push(
      ultima === base
        ? `${vezes.length} × ${formatarBRL(base)}`
        : `${vezes.length - 1} × ${formatarBRL(base)} e a última de ${formatarBRL(ultima)}`,
    );
  }
  return `Fica: ${partes.join(" + ")}.`;
}
