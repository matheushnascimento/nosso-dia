"use client";

import { useActionState } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { AreaTexto, Aviso, Campo, Entrada, Selecao } from "@/components/ui";
import type { ItemCronograma } from "@/lib/cronograma";
import { ESTADO_INICIAL, type EstadoForm } from "@/lib/erros";
import { salvarItem } from "./actions";

export type OpcaoFornecedor = { id: string; nome: string; contratado: boolean };

/** Novo item (sem `item`) ou edição. Depois de adicionar, os campos voltam a ficar vazios. */
export function FormItem({ item, fornecedores }: { item?: ItemCronograma; fornecedores: OpcaoFornecedor[] }) {
  const [estado, acao] = useActionState(salvarItem, ESTADO_INICIAL);
  return (
    <form action={acao} className="flex flex-col gap-3" aria-label={item ? `Editar ${item.titulo}` : "Novo item"}>
      {estado.erro && <Aviso>{estado.erro}</Aviso>}
      {estado.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      {item && <input type="hidden" name="id" value={item.id} />}
      <Campos key={item ? "editar" : (estado.ok ?? "") + JSON.stringify(estado.campos ?? {})} item={item} estado={estado} fornecedores={fornecedores} />
      <BotaoEnviar className="self-start">{item ? "Salvar" : "Adicionar"}</BotaoEnviar>
    </form>
  );
}

function Campos({ item, estado, fornecedores }: { item?: ItemCronograma; estado: EstadoForm; fornecedores: OpcaoFornecedor[] }) {
  const v = (estado.erro && estado.campos) || {
    horario: item?.horario ?? "",
    titulo: item?.titulo ?? "",
    local: item?.local ?? "",
    responsavel: item?.responsavel ?? "",
    fornecedor: item?.fornecedorId ?? "",
    notas: item?.notas ?? "",
  };
  const contratados = fornecedores.filter((f) => f.contratado);
  const outros = fornecedores.filter((f) => !f.contratado);
  return (
    <>
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3">
        <Campo rotulo="Horário">
          <Entrada type="time" name="horario" defaultValue={v.horario} required />
        </Campo>
        <Campo rotulo="O que acontece">
          <Entrada name="titulo" defaultValue={v.titulo} maxLength={140} required placeholder="Ex.: Entrada dos noivos" />
        </Campo>
      </div>
      <Campo rotulo="Local">
        <Entrada name="local" defaultValue={v.local} maxLength={120} placeholder="Ex.: Salão principal" />
      </Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Responsável">
          <Entrada name="responsavel" defaultValue={v.responsavel} maxLength={80} placeholder="Ex.: Madrinha Júlia" />
        </Campo>
        <Campo rotulo="Fornecedor">
          <Selecao name="fornecedor" defaultValue={v.fornecedor}>
            <option value="">Nenhum</option>
            {contratados.length > 0 && (
              <optgroup label="Contratados">
                {contratados.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </optgroup>
            )}
            {outros.length > 0 && (
              <optgroup label="Em negociação">
                {outros.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </optgroup>
            )}
          </Selecao>
        </Campo>
      </div>
      <Campo rotulo="Notas" dica="Opcional. Sai na impressão.">
        <AreaTexto name="notas" defaultValue={v.notas} maxLength={1000} className="min-h-16" />
      </Campo>
    </>
  );
}
