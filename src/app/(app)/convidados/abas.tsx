"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const ABAS = [
  { href: "/convidados", rotulo: "Lista" },
  { href: "/convidados/cortejo", rotulo: "Cortejo" },
  { href: "/convidados/calculadora", rotulo: "Calculadora" },
  { href: "/convidados/importar", rotulo: "Importar planilha" },
] as const;

/** Abas da seção Convidados (lê a URL: precisa estar dentro de <Suspense>). O convite e a impressão contam como Lista. */
export function AbasConvidados() {
  return <Abas path={usePathname()} />;
}

export function AbasConvidadosSemDestaque() {
  return <Abas path={null} />;
}

function Abas({ path }: { path: string | null }) {
  const ativa = path === null ? null : (ABAS.slice(1).find((a) => path.startsWith(a.href))?.href ?? "/convidados");
  return (
    <nav aria-label="Convidados" className="-mx-4 flex gap-1 overflow-x-auto border-b border-linha px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 print:hidden [&::-webkit-scrollbar]:hidden">
      {ABAS.map((a) => (
        <Link
          key={a.href}
          href={a.href}
          aria-current={ativa === a.href ? "page" : undefined}
          className={cx(
            "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm transition",
            ativa === a.href ? "border-tinta text-tinta" : "border-transparent text-tinta-suave hover:text-tinta",
          )}
        >
          {a.rotulo}
        </Link>
      ))}
    </nav>
  );
}
