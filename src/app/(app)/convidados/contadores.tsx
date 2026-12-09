import Link from "next/link";
import { Cartao, cx } from "@/components/ui";
import type { contar } from "@/lib/convidados";
import { pluralizar } from "@/lib/formato";

/** Totais da lista (convidados, confirmados, pendentes…), estimativa e atalho para a calculadora. */
export function Contadores({ total, estimados }: { total: ReturnType<typeof contar>; estimados: number | null }) {
  const itens = [
    { rotulo: "convidados", valor: total.pessoas },
    { rotulo: "confirmados", valor: total.confirmados, tom: "text-salvia-texto" },
    { rotulo: "pendentes", valor: total.pendentes },
    { rotulo: "não vão", valor: total.recusados, tom: total.recusados ? "text-alerta" : undefined },
    { rotulo: "crianças e bebês", valor: total.criancas + total.bebes },
    { rotulo: "convites", valor: total.convites },
  ];
  return (
    <Cartao className="py-4 sm:py-5">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-3 sm:grid-cols-6">
        {itens.map((i) => (
          <div key={i.rotulo}>
            <dt className="sr-only">{i.rotulo}</dt>
            <dd className={cx("font-serif text-3xl leading-none", i.tom)}>{i.valor}</dd>
            <dd aria-hidden className="mt-1 text-xs text-tinta-suave">
              {i.rotulo}
            </dd>
          </div>
        ))}
      </dl>
      {estimados !== null && total.pessoas > 0 && (
        <p className="mt-3 border-t border-linha pt-3 text-sm text-tinta-suave">
          A estimativa era de cerca de {estimados}.{" "}
          {total.pessoas > estimados && <span className="text-alerta">A lista já passou da estimativa. </span>}
          <Link href="/configuracoes" className="underline underline-offset-4 hover:text-tinta">
            Mudar a estimativa
          </Link>
        </p>
      )}
      {total.pessoas > 0 && (
        <p className="mt-2 text-sm">
          <Link href="/convidados/calculadora" className="text-tinta-suave underline-offset-4 hover:text-tinta hover:underline">
            Calculadora: mesas, bebidas, bolo e doces para essa lista →
          </Link>
        </p>
      )}
      {(total.transporte > 0 || total.hospedagem > 0) && (
        <p className="mt-2 text-sm text-tinta-suave">
          {[
            total.transporte > 0 && `${total.transporte} ${total.transporte === 1 ? "precisa" : "precisam"} de transporte`,
            total.hospedagem > 0 && `${total.hospedagem} ${total.hospedagem === 1 ? "precisa" : "precisam"} de hospedagem`,
          ]
            .filter(Boolean)
            .join(" · ")}
          .
        </p>
      )}
      {total.comRestricao > 0 && (
        <p className="mt-2 text-sm text-tinta-suave">
          {pluralizar(total.comRestricao, "pessoa com restrição alimentar", "pessoas com restrição alimentar")}.
        </p>
      )}
    </Cartao>
  );
}
