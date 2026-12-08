import { Suspense } from "react";
import { AbasConvidados, AbasConvidadosSemDestaque } from "./abas";

/** Seção Convidados: abas (Lista, Cortejo, Calculadora, Importar) no topo de todas as páginas dela. */
export default function LayoutConvidados({ children }: LayoutProps<"/convidados">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<AbasConvidadosSemDestaque />}>
        <AbasConvidados />
      </Suspense>
      {children}
    </div>
  );
}
