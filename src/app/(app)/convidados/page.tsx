import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cartao, Esqueleto, Titulo } from "@/components/ui";
import {
  CONFIRMACOES,
  contar,
  lerFiltro,
  filtrar,
  gruposEmUso,
  gruposParaSugerir,
  rotulosLado,
  temFiltro,
  type Confirmacao,
} from "@/lib/convidados";
import { listarConvites } from "@/lib/convidados-dados";
import { getMembros, requireEvento } from "@/lib/dal";
import { pluralizar } from "@/lib/formato";
import { FormAcao } from "@/components/form-acao";
import { CartaoAdicionar } from "@/components/cartao-adicionar";
import { definirConfirmacao } from "./actions";
import { CartaoConvite } from "./cartao-convite";
import { Contadores } from "./contadores";
import { Filtros } from "./filtros";
import { FormNovoConvite } from "./form-convidados";

export const metadata: Metadata = { title: "Convidados" };

export default function PaginaConvidados({ searchParams }: PageProps<"/convidados">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <Titulo>Convidados</Titulo>
        <p className="mt-2 max-w-2xl text-tinta-suave">
          A lista de vocês dois, por convite: quem vem junto fica no mesmo convite. Por enquanto, as confirmações são
          marcadas aqui, à mão.
        </p>
      </div>
      <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}


async function Conteudo({ searchParams }: { searchParams: PageProps<"/convidados">["searchParams"] }) {
  const ctx = await requireEvento();
  const [convites, membros, sp] = await Promise.all([listarConvites(ctx), getMembros(ctx), searchParams]);
  const filtro = lerFiltro(sp);
  const lados = rotulosLado(membros);
  const total = contar(convites);
  const visiveis = filtrar(convites, filtro);
  const nVisiveis = contar(visiveis).pessoas;

  return (
    <>
      <div className="grid gap-6 print:hidden lg:grid-cols-[1fr_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <Contadores total={total} estimados={ctx.evento.convidados_estimados} />

          {convites.length > 0 && <Filtros filtro={filtro} lados={lados} grupos={gruposEmUso(convites)} />}

          {convites.length === 0 ? (
            <Cartao>
              <p className="font-serif text-xl">Nenhum convidado ainda</p>
              <p className="mt-2 text-tinta-suave">
                Comecem pelo cadastro rápido: um nome por linha, e quem vem junto fica no mesmo convite. Se a lista já
                está numa planilha,{" "}
                <Link href="/convidados/importar" className="underline underline-offset-4 hover:text-tinta">
                  importem de uma vez
                </Link>
                .
              </p>
            </Cartao>
          ) : visiveis.length === 0 ? (
            <Cartao>
              <p className="py-6 text-center text-tinta-suave">Ninguém com esses filtros.</p>
            </Cartao>
          ) : (
            <FormAcao acao={definirConfirmacao} className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-tinta-suave">
                  {temFiltro(filtro) ? `${pluralizar(nVisiveis, "pessoa", "pessoas")} com esses filtros · ` : ""}
                  Marcar as selecionadas como:
                </span>
                {(Object.keys(CONFIRMACOES) as Confirmacao[]).map((s) => (
                  <button
                    key={s}
                    name="status"
                    value={s}
                    className="rounded-full border border-linha bg-cartao px-3 py-1.5 hover:border-tinta/40"
                  >
                    {CONFIRMACOES[s].rotulo}
                  </button>
                ))}
              </div>
              {visiveis.map((c) => (
                <CartaoConvite key={c.id} convite={c} lados={lados} />
              ))}
            </FormAcao>
          )}
        </div>

        <aside className="order-first flex flex-col gap-4 lg:order-none">
          <CartaoAdicionar titulo="Adicionar convite">
            <FormNovoConvite rotulosLado={lados} grupos={gruposParaSugerir(convites)} />
          </CartaoAdicionar>
        </aside>
      </div>
    </>
  );
}
