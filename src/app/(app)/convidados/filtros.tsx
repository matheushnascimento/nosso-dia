import Link from "next/link";
import { Entrada, Selecao } from "@/components/ui";
import { CONFIRMACOES, FAIXAS, LADOS, PAPEIS, PRECISA, filtroParaQuery, temFiltro, type Filtro, type Lado } from "@/lib/convidados";

/** Filtros da lista (GET: ficam na URL) e o link para imprimir o que está filtrado. */
export function Filtros({ filtro, lados, grupos }: { filtro: Filtro; lados: Record<Lado, string>; grupos: string[] }) {
  return (
    <form className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Filtros">
      <Entrada name="q" type="search" defaultValue={filtro.busca} placeholder="Buscar nome" aria-label="Buscar nome" className="col-span-2 sm:col-span-1" />
      <Selecao name="lado" defaultValue={filtro.lado ?? ""} aria-label="De quem">
        <option value="">De quem</option>
        {LADOS.map((l) => (
          <option key={l} value={l}>
            {lados[l]}
          </option>
        ))}
      </Selecao>
      {grupos.length > 0 && (
        <Selecao name="grupo" defaultValue={filtro.grupo ?? ""} aria-label="Grupo">
          <option value="">Grupo</option>
          {grupos.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Selecao>
      )}
      <Selecao name="faixa" defaultValue={filtro.faixa ?? ""} aria-label="Faixa">
        <option value="">Faixa</option>
        {Object.entries(FAIXAS).map(([v, { rotulo }]) => (
          <option key={v} value={v}>
            {rotulo}
          </option>
        ))}
      </Selecao>
      <Selecao name="confirmacao" defaultValue={filtro.confirmacao ?? ""} aria-label="Confirmação">
        <option value="">Confirmação</option>
        {Object.entries(CONFIRMACOES).map(([v, { rotulo }]) => (
          <option key={v} value={v}>
            {rotulo}
          </option>
        ))}
      </Selecao>
      <Selecao name="papel" defaultValue={filtro.papel ?? ""} aria-label="Papel">
        <option value="">Papel</option>
        {Object.entries(PAPEIS).map(([v, { plural }]) => (
          <option key={v} value={v}>
            {plural}
          </option>
        ))}
      </Selecao>
      <Selecao name="precisa" defaultValue={filtro.precisa ?? ""} aria-label="Precisa de">
        <option value="">Precisa de</option>
        {Object.entries(PRECISA).map(([v, rotulo]) => (
          <option key={v} value={v}>
            {rotulo}
          </option>
        ))}
      </Selecao>
      <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
        <button className="rounded-full border border-linha bg-cartao px-4 py-2.5 text-sm hover:border-tinta/40">Filtrar</button>
        {temFiltro(filtro) && (
          <Link href="/convidados" className="px-2 py-2.5 text-sm text-tinta-suave hover:text-tinta">
            Limpar
          </Link>
        )}
        <Link
          href={`/convidados/imprimir${filtroParaQuery(filtro)}`}
          className="ml-auto px-2 py-2.5 text-sm text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
        >
          Imprimir
        </Link>
      </div>
    </form>
  );
}
