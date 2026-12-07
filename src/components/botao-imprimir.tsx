"use client";

import { Botao } from "@/components/ui";

/** Abre a impressão do navegador; a página define o que sai no papel com `print:` do Tailwind. */
export function BotaoImprimir({ children = "Imprimir", desabilitado = false }: { children?: string; desabilitado?: boolean }) {
  return (
    <Botao type="button" variante="secundario" onClick={() => window.print()} disabled={desabilitado}>
      {children}
    </Botao>
  );
}
