"use client";

import { useActionState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { AreaTexto, Aviso, Botao, Campo, Entrada } from "@/components/ui";
import type { PapelCortejo } from "@/lib/cortejo";
import type { Orientacao } from "@/lib/cortejo-dados";
import { ESTADO_INICIAL } from "@/lib/erros";
import { salvarOrientacao } from "./actions";

export function FormOrientacao({ papel, orientacao }: { papel: PapelCortejo; orientacao: Orientacao | undefined }) {
  const [estado, acao] = useActionState(salvarOrientacao, ESTADO_INICIAL);
  // no erro, mantém o que foi digitado; senão, o que está salvo
  const v = estado.erro && estado.campos ? estado.campos : {
    cor: orientacao?.cor ?? "", tecido: orientacao?.tecido ?? "",
    referencia: orientacao?.referencia ?? "", observacao: orientacao?.observacao ?? "",
  };
  return (
    <form action={acao} key={JSON.stringify(v)} className="flex flex-col gap-3">
      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {estado.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      <input type="hidden" name="papel" value={papel} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Cor">
          <Entrada name="cor" maxLength={80} defaultValue={v.cor} placeholder="Ex.: verde-oliva" />
        </Campo>
        <Campo rotulo="Tecido ou modelo">
          <Entrada name="tecido" maxLength={80} defaultValue={v.tecido} placeholder="Ex.: cetim, longo" />
        </Campo>
      </div>
      <Campo rotulo="Link de referência (opcional)">
        <Entrada name="referencia" type="url" maxLength={2000} defaultValue={v.referencia} placeholder="https://…" />
      </Campo>
      <Campo rotulo="Observação (opcional)">
        <AreaTexto name="observacao" maxLength={1000} rows={2} defaultValue={v.observacao} placeholder="Ex.: sapato nude, sem estampa" />
      </Campo>
      <div>
        <BotaoEnviar variante="secundario">Salvar orientação</BotaoEnviar>
      </div>
    </form>
  );
}

export function BotaoImprimir({ desabilitado }: { desabilitado: boolean }) {
  return (
    <Botao type="button" variante="secundario" onClick={() => window.print()} disabled={desabilitado}>
      Imprimir
    </Botao>
  );
}
