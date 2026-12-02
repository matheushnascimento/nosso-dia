import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Quantidades } from "@/components/quantidades";
import { Cartao, Esqueleto, Titulo } from "@/components/ui";
import { CRIANCAS_POR_RECREADOR, LEMBRANCINHA_POR, PERFIS_BEBIDA, type Extras } from "@/lib/calculadora";
import { carregarCalculo } from "@/lib/calculadora-dados";
import { requireEvento } from "@/lib/dal";
import { pluralizar } from "@/lib/formato";
import { FormParametros } from "./form-parametros";

export const metadata: Metadata = { title: "Calculadora" };

export default function PaginaCalculadora() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/convidados" className="text-sm text-tinta-suave hover:text-tinta">
        ← Convidados
      </Link>
      <div>
        <Titulo>Calculadora</Titulo>
        <p className="mt-2 max-w-2xl text-tinta-suave">
          Quantidades estimadas a partir da lista de convidados, para comparar orçamentos. São médias de mercado:
          confirmem com cada fornecedor antes de fechar.
        </p>
      </div>
      <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const ctx = await requireEvento();
  const { base, parametros, personalizados, resultado, extras } = await carregarCalculo(ctx);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="flex min-w-0 flex-col gap-4">
        <Cartao className="py-4 sm:py-5">
          <p className="font-serif text-3xl">{pluralizar(base.pessoas, "convidado", "convidados")} na conta</p>
          <p className="mt-1 text-sm text-tinta-suave">
            {base.confirmados} confirmados
            {base.pendentesConsiderados > 0 && ` + ${base.pendentesConsiderados} dos pendentes (${parametros.pendentesPct}%)`} ·{" "}
            {pluralizar(base.adultos, "adulto", "adultos")}, {pluralizar(base.criancas, "criança", "crianças")}
            {base.bebes > 0 && ` e ${pluralizar(base.bebes, "bebê", "bebês")} (não entram em comida nem cadeira)`}.
          </p>
          {base.pessoas === 0 && (
            <p className="mt-3 text-sm">
              A lista ainda está vazia.{" "}
              <Link href="/convidados" className="underline underline-offset-4">
                Cadastrem os convidados
              </Link>{" "}
              para ver as quantidades.
            </p>
          )}
        </Cartao>
        <Cartao>
          <h2 className="font-serif text-xl">Espaço e mobiliário</h2>
          <Quantidades grupo="espaco" resultado={resultado} />
        </Cartao>
        <Cartao>
          <h2 className="font-serif text-xl">Bebidas</h2>
          <Quantidades grupo="bebidas" resultado={resultado} />
          <p className="mt-2 text-xs text-tinta-suave">
            Para {pluralizar(parametros.horasFesta, "hora", "horas")} de festa, perfil {PERFIS_BEBIDA[parametros.perfilBebida].rotulo.toLowerCase()}. Drinks e
            destilados dependem do bar contratado.
          </p>
        </Cartao>
        <Cartao>
          <h2 className="font-serif text-xl">Buffet, bolo e doces</h2>
          <Quantidades grupo="buffet" resultado={resultado} />
        </Cartao>
        <Cartao>
          <h2 className="font-serif text-xl">Lembrancinhas</h2>
          <Quantidades grupo="lembrancinhas" resultado={resultado} />
          <p className="mt-2 text-xs text-tinta-suave">
            {LEMBRANCINHA_POR[parametros.lembrancinhaPor].rotulo}
            {parametros.lembrancinhaPor === "convite" && ` · ${pluralizar(base.convites, "convite", "convites")} na conta`}, com{" "}
            {parametros.lembrancinhaMargemPct}% de margem.
          </p>
        </Cartao>
        <Cartao id="extras">
          <h2 className="font-serif text-xl">Serviços extras</h2>
          <ServicosExtras extras={extras} />
        </Cartao>
      </div>
      <aside>
        <Cartao className="lg:sticky lg:top-6">
          <p className="mb-4 font-serif text-xl">Ajustes</p>
          <FormParametros parametros={parametros} personalizados={personalizados} />
        </Cartao>
      </aside>
    </div>
  );
}

const jaConfirmados = (n: number) => `${n} ${n === 1 ? "já confirmado" : "já confirmados"}`;

/** Espaço kids pela lista; transporte e hospedagem pelo que foi marcado em cada convidado. */
function ServicosExtras({ extras: e }: { extras: Extras }) {
  const linhas = [
    {
      rotulo: "Espaço kids: crianças e bebês",
      dica: e.kids ? `Sugestão: ${pluralizar(e.recreadores, "recreador", "recreadores")} (um para cada ${CRIANCAS_POR_RECREADOR}).` : null,
      valor: e.kids,
    },
    {
      rotulo: "Precisam de transporte",
      dica: e.transporte ? `${jaConfirmados(e.transporteConfirmados)}.` : "Marquem no cadastro de cada convidado.",
      valor: e.transporte,
    },
    {
      rotulo: "Precisam de hospedagem",
      dica: e.hospedagem
        ? `${jaConfirmados(e.hospedagemConfirmados)} · ${pluralizar(e.hospedagemConvites, "convite", "convites")} (uma ideia de quantos quartos).`
        : "Marquem no cadastro de cada convidado.",
      valor: e.hospedagem,
    },
  ];
  return (
    <dl className="divide-y divide-linha">
      {linhas.map((l) => (
        <div key={l.rotulo} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-sm">
            {l.rotulo}
            {l.dica && <span className="block text-xs text-tinta-suave">{l.dica}</span>}
          </dt>
          <dd className="shrink-0 font-serif text-xl tabular-nums">{l.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
