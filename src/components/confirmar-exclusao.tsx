"use client";

import { useState, type ReactNode } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { FormAcao } from "@/components/form-acao";
import { Botao } from "@/components/ui";
import type { ResultadoAcao } from "@/lib/erros";

/**
 * Botão de excluir em dois passos: o primeiro clique troca o botão pela pergunta, com "Sim, excluir" e "Cancelar".
 * `campos` vão como campos escondidos para a action (ex.: { id }).
 */
export function ConfirmarExclusao({
  acao,
  campos,
  rotulo,
  pergunta,
  className,
}: {
  acao: (fd: FormData) => Promise<ResultadoAcao | void>;
  campos: Record<string, string>;
  rotulo: string;
  pergunta: ReactNode;
  className?: string;
}) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <Botao type="button" variante="perigo" onClick={() => setConfirmando(true)} className={className}>
        {rotulo}
      </Botao>
    );
  }
  return (
    <FormAcao acao={acao} className="flex flex-wrap items-center gap-2" role="alert">
      {Object.entries(campos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <span className="text-sm">{pergunta}</span>
      <BotaoEnviar variante="perigo" pendente="Excluindo…">
        Sim, excluir
      </BotaoEnviar>
      <Botao type="button" variante="fantasma" onClick={() => setConfirmando(false)}>
        Cancelar
      </Botao>
    </FormAcao>
  );
}
