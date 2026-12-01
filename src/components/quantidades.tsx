import { ITENS, formatarQuantidade, type GrupoItens, type Resultado } from "@/lib/calculadora";

/** Lista de quantidades da calculadora para um grupo (espaço, bebidas, buffet). */
export function Quantidades({ grupo, resultado }: { grupo: GrupoItens; resultado: Resultado }) {
  return (
    <dl className="divide-y divide-linha">
      {ITENS[grupo].map((item) => (
        <div key={item.chave} className="flex items-baseline justify-between gap-4 py-2">
          <dt className="text-sm">
            {item.rotulo}
            {item.dica && <span className="block text-xs text-tinta-suave">{item.dica}</span>}
          </dt>
          <dd className="shrink-0 font-serif text-xl tabular-nums">{formatarQuantidade(resultado[item.chave], item.unidade)}</dd>
        </div>
      ))}
    </dl>
  );
}
