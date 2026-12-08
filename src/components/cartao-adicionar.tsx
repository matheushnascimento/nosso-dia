"use client";

import { useState, type ReactNode } from "react";
import { Botao, Cartao, cx } from "@/components/ui";

/**
 * Cartão de adicionar (nova tarefa, convite, música…).
 * - No computador: sempre aberto, na lateral (fixo ao rolar).
 * - No celular: vem antes da lista, fechado, como um botão "+ título" que abre o formulário ali mesmo, para não
 *   ser preciso rolar a lista inteira e sem empurrar a lista para baixo. Fica aberto para adicionar vários seguidos.
 * A página põe o <aside> com `order-first lg:order-none` para ele aparecer antes da lista no celular.
 */
export function CartaoAdicionar({ titulo, children, className }: { titulo: string; children: ReactNode; className?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      {!aberto && (
        <Botao type="button" variante="secundario" onClick={() => setAberto(true)} aria-expanded={false} className="w-full lg:hidden">
          + {titulo}
        </Botao>
      )}
      <Cartao className={cx(aberto ? "block" : "hidden lg:block", "lg:sticky lg:top-6", className)}>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <p className="font-serif text-xl">{titulo}</p>
          <button
            type="button"
            onClick={() => setAberto(false)}
            aria-expanded
            className="text-sm text-tinta-suave hover:text-tinta lg:hidden"
          >
            Fechar
          </button>
        </div>
        {children}
      </Cartao>
    </>
  );
}
