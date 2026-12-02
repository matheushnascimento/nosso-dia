import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Quantidades } from "@/components/quantidades";
import { Cartao, Esqueleto, Titulo } from "@/components/ui";
import { LEMBRANCINHA_POR, PERFIS_BEBIDA } from "@/lib/calculadora";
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
  const { base, parametros, personalizados, resultado } = await carregarCalculo(ctx);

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
