import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { Esqueleto } from "@/components/ui";
import { descreverFiltro, filtrar, filtroParaQuery, lerFiltro, rotulosLado } from "@/lib/convidados";
import { listarConvites } from "@/lib/convidados-dados";
import { getMembros, requireEvento } from "@/lib/dal";
import { ListaImpressa } from "../lista-impressa";

export const metadata: Metadata = { title: "Imprimir lista de convidados" };

/** A lista para conferir à mão, com os mesmos filtros da tela de Convidados (?confirmacao=pendente…). */
export default function PaginaImprimir({ searchParams }: PageProps<"/convidados/imprimir">) {
  return (
    <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/convidados/imprimir">["searchParams"] }) {
  const ctx = await requireEvento();
  const [convites, membros, sp] = await Promise.all([listarConvites(ctx), getMembros(ctx), searchParams]);
  const filtro = lerFiltro(sp);
  const lados = rotulosLado(membros);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/convidados${filtroParaQuery(filtro)}`} className="text-sm text-tinta-suave hover:text-tinta">
          ← Convidados
        </Link>
        <BotaoImprimir>Imprimir</BotaoImprimir>
      </div>
      <ListaImpressa nome={ctx.evento.nome_exibicao} convites={filtrar(convites, filtro)} lados={lados} filtro={descreverFiltro(filtro, lados)} />
    </div>
  );
}
