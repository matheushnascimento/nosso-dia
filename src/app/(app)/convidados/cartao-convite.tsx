import Link from "next/link";
import { Cartao, Selo, cx } from "@/components/ui";
import { CONFIRMACOES, FAIXAS, PAPEIS, type Confirmacao, type ConviteFamilia, type Lado, type Pessoa } from "@/lib/convidados";

/**
 * Um convite com as pessoas dele. Os botões de confirmação de cada pessoa ficam dentro do formulário da lista
 * (definirConfirmacao), que a página monta em volta de todos os convites.
 */
export function CartaoConvite({ convite, lados }: { convite: ConviteFamilia; lados: Record<Lado, string> }) {
  return (
    <Cartao className="py-4 sm:py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-serif text-xl">
          <Link href={`/convidados/${convite.id}`} className="hover:text-rose-texto">
            {convite.nome}
          </Link>
        </h2>
        <span className="flex items-center gap-3 text-sm text-tinta-suave">
          <span>
            {lados[convite.lado]}
            {convite.grupo && ` · ${convite.grupo}`}
          </span>
          <Link href={`/convidados/${convite.id}`} className="underline-offset-4 hover:text-tinta hover:underline">
            Editar
          </Link>
        </span>
      </div>
      <ul className="mt-2 divide-y divide-linha">
        {convite.pessoas.map((p) => (
          <LinhaPessoa key={p.id} p={p} />
        ))}
      </ul>
    </Cartao>
  );
}

function LinhaPessoa({ p }: { p: Pessoa }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
      <label className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <input type="checkbox" name="ids" value={p.id} className="size-4 shrink-0 accent-tinta" />
        <span className={cx("min-w-0 font-medium", p.confirmacao === "recusado" && "text-tinta-suave line-through")}>
          {p.nome}
        </span>
        {p.faixa !== "adulto" && <Selo>{FAIXAS[p.faixa].curto}</Selo>}
        {p.papeis.map((papel) => (
          <Selo key={papel} tom="salvia">
            {PAPEIS[papel].rotulo.toLowerCase()}
          </Selo>
        ))}
        {p.precisaTransporte && <Selo>transporte</Selo>}
        {p.precisaHospedagem && <Selo>hospedagem</Selo>}
        {p.restricaoAlimentar && (
          <Selo tom="rose" title={p.restricaoAlimentar}>
            restrição
          </Selo>
        )}
      </label>
      <span className="seg-grupo" role="group" aria-label={`Confirmação de ${p.nome}`}>
        {(Object.keys(CONFIRMACOES) as Confirmacao[]).map((s) => {
          const ativo = p.confirmacao === s;
          return (
            <button
              key={s}
              name="linha"
              value={`${p.id}:${s}`}
              aria-pressed={ativo}
              className={s === "confirmado" ? "seg seg-ok" : s === "recusado" ? "seg seg-nao" : "seg"}
            >
              {CONFIRMACOES[s].rotulo}
            </button>
          );
        })}
      </span>
    </li>
  );
}
