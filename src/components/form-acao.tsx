"use client";

import { useActionState, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import type { ResultadoAcao } from "@/lib/erros";

/**
 * Formulário para ações de um clique (concluir, mover, excluir, marcar…), que antes falhavam em silêncio:
 * - enquanto a action roda, os botões ficam desabilitados (sem clique duplo) e o formulário marca aria-busy;
 * - se a action devolve { erro }, mostra um aviso no canto da tela.
 * Funciona com os botões de dentro do formulário (name/value) do mesmo jeito que um <form> comum.
 */
export function FormAcao({
  acao,
  children,
  ...props
}: Omit<ComponentProps<"form">, "action" | "children"> & {
  acao: (fd: FormData) => Promise<ResultadoAcao | void>;
  children: ReactNode;
}) {
  // `vez` muda a cada resposta: o mesmo erro duas vezes seguidas mostra o aviso de novo
  const [estado, executar, pendente] = useActionState(
    async (anterior: ResultadoAcao & { vez: number }, fd: FormData) => ({ ...((await acao(fd)) ?? {}), vez: anterior.vez + 1 }),
    { vez: 0 },
  );
  return (
    <form action={executar} aria-busy={pendente || undefined} {...props}>
      <fieldset disabled={pendente} className="contents">
        {children}
      </fieldset>
      {estado.erro && <AvisoFlutuante key={estado.vez} mensagem={estado.erro} />}
    </form>
  );
}

function AvisoFlutuante({ mensagem }: { mensagem: string }) {
  const [aberto, setAberto] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setAberto(false), 7000);
    return () => clearTimeout(t);
  }, []);
  if (!aberto) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl bg-alerta px-4 py-3 text-sm text-white shadow-lg print:hidden"
    >
      <span className="flex-1">{mensagem}</span>
      <button type="button" onClick={() => setAberto(false)} aria-label="Fechar aviso" className="opacity-80 hover:opacity-100">
        ×
      </button>
    </div>
  );
}
