"use client";

import { useState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { FormAcao } from "@/components/form-acao";
import { Botao, Campo, ValorEmReais } from "@/components/ui";
import { fecharComFornecedor } from "../actions";

/** Lista "A, B e C". */
function juntar(nomes: string[]): string {
  return nomes.length < 2 ? (nomes[0] ?? "") : `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

/**
 * "Fechar com este" em dois passos: o primeiro clique abre a confirmação com o valor (já com o orçado)
 * e diz quem vai para descartado; "Sim, fechar" grava tudo de uma vez.
 */
export function FecharCom({
  id,
  nome,
  valor,
  descartar,
  continuam,
}: {
  id: string;
  nome: string;
  valor: string;
  descartar: string[];
  continuam: string[];
}) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <Botao
        type="button"
        variante="secundario"
        onClick={() => setConfirmando(true)}
        aria-label={`Fechar com ${nome}`}
        className="whitespace-nowrap"
      >
        Fechar com este
      </Botao>
    );
  }
  return (
    <FormAcao acao={fecharComFornecedor} className="flex flex-col gap-3" aria-label={`Fechar com ${nome}`}>
      <input type="hidden" name="id" value={id} />
      <Campo rotulo="Valor contratado">
        <ValorEmReais name="valor_contratado" defaultValue={valor} required />
      </Campo>
      <p className="text-sm">
        {nome} fica como contratado.
        {descartar.length > 0 && <> {juntar(descartar)} {descartar.length === 1 ? "vai" : "vão"} para descartado.</>}
        {continuam.length > 0 && <> {juntar(continuam)} {continuam.length === 1 ? "continua" : "continuam"} contratado.</>}
      </p>
      <div className="flex flex-wrap gap-2">
        <BotaoEnviar pendente="Fechando…">Sim, fechar</BotaoEnviar>
        <Botao type="button" variante="fantasma" onClick={() => setConfirmando(false)}>
          Cancelar
        </Botao>
      </div>
    </FormAcao>
  );
}
