import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { Esqueleto } from "@/components/ui";
import { posicaoNoDia, rotuloHora } from "@/lib/cronograma";
import { listarItens } from "@/lib/cronograma-dados";
import { requireEvento } from "@/lib/dal";
import { dataPorExtenso } from "@/lib/datas";
import { listarFornecedores } from "@/lib/fornecedores";
import { CATEGORIAS_FORNECEDOR } from "@/lib/rotulos";

export const metadata: Metadata = { title: "Imprimir cronograma" };

/** O cronograma inteiro, ou só a parte de um fornecedor (?fornecedor=…), pronto para o papel. */
export default function PaginaImprimir({ searchParams }: PageProps<"/cronograma/imprimir">) {
  return (
    <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/cronograma/imprimir">["searchParams"] }) {
  const ctx = await requireEvento();
  const [todos, fornecedores, sp] = await Promise.all([listarItens(ctx), listarFornecedores(ctx), searchParams]);
  const id = Array.isArray(sp.fornecedor) ? sp.fornecedor[0] : sp.fornecedor;
  const fornecedor = id ? fornecedores.find((f) => f.id === id) : undefined;
  if (id && !fornecedor) notFound();
  const itens = fornecedor ? todos.filter((i) => i.fornecedorId === fornecedor.id) : todos;
  const nomes = new Map(fornecedores.map((f) => [f.id, f.nome]));
  const ev = ctx.evento;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/cronograma" className="text-sm text-tinta-suave hover:text-tinta">
          ← Cronograma
        </Link>
        <BotaoImprimir desabilitado={itens.length === 0}>Imprimir</BotaoImprimir>
      </div>
      <article className="rounded-2xl bg-cartao p-6 text-sm leading-snug text-tinta print:rounded-none print:p-0">
        <p className="text-xs text-tinta-suave">
          {fornecedor ? `Cronograma de ${fornecedor.nome} · ${CATEGORIAS_FORNECEDOR[fornecedor.categoria]}` : "Cronograma do dia D"}
        </p>
        <h1 className="font-serif text-3xl">{ev.nome_exibicao}</h1>
        {ev.data_status === "definida" && ev.data && <p className="mt-1">{dataPorExtenso(ev.data)}</p>}
        {itens.length === 0 ? (
          <p className="mt-6">Nenhum item {fornecedor ? "deste fornecedor " : ""}no cronograma.</p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-tinta">
                  <th className="py-1.5 pr-3 font-medium">Horário</th>
                  <th className="py-1.5 pr-3 font-medium">O que acontece</th>
                  <th className="py-1.5 pr-3 font-medium">Local</th>
                  <th className="py-1.5 font-medium">Quem cuida</th>
                </tr>
              </thead>
              <tbody>
                {itens.map((i) => (
                  <tr key={i.id} className="break-inside-avoid border-b border-linha align-top">
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums">
                      {rotuloHora(i.horario)}
                      {posicaoNoDia(i.horario) >= 24 * 60 && <span className="block text-xs text-tinta-suave">madrugada</span>}
                    </td>
                    <td className="py-2 pr-3">
                      <span className="font-medium">{i.titulo}</span>
                      {i.notas && <span className="mt-0.5 block whitespace-pre-line text-tinta-suave">{i.notas}</span>}
                    </td>
                    <td className="py-2 pr-3">{i.local}</td>
                    <td className="py-2">{[i.responsavel, i.fornecedorId && !fornecedor ? nomes.get(i.fornecedorId) : null]
                        .filter((x) => x && x !== i.local)
                        .join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
