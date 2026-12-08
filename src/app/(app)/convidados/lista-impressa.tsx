import { CONFIRMACOES, FAIXAS, PAPEIS, contar, type ConviteFamilia, type Lado } from "@/lib/convidados";
import { dataPorExtenso, hojeSP } from "@/lib/datas";
import { pluralizar } from "@/lib/formato";

/**
 * Versão impressa para conferência à mão: o que os filtros mostram, por convite, com um quadradinho para marcar,
 * contato e observações. Página própria (/convidados/imprimir): não pesa na lista do dia a dia.
 */
export function ListaImpressa({
  nome,
  convites,
  lados,
  filtro,
}: {
  nome: string;
  convites: ConviteFamilia[];
  lados: Record<Lado, string>;
  filtro: string;
}) {
  const c = contar(convites);
  let n = 0;
  return (
    <article className="rounded-2xl bg-cartao p-6 text-[11px] leading-snug text-tinta print:rounded-none print:p-0">
      <p className="text-[10px] uppercase tracking-[0.2em]">Lista de convidados</p>
      <h1 className="font-serif text-2xl">{nome}</h1>
      <p className="mt-1">
        Impressa em {dataPorExtenso(hojeSP())}
        {filtro && ` · Filtros: ${filtro}`}
      </p>
      <p className="mt-1">
        {pluralizar(c.pessoas, "pessoa", "pessoas")} em {pluralizar(c.convites, "convite", "convites")} ·{" "}
        {c.confirmados} confirmados · {c.pendentes} pendentes · {c.recusados} {c.recusados === 1 ? "não vai" : "não vão"} · {c.criancas + c.bebes} crianças e
        bebês
      </p>
      {convites.length === 0 ? (
        <p className="mt-4">Ninguém nesta lista.</p>
      ) : (
        <table className="mt-4 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-black">
              <th className="w-5 py-1" aria-label="Conferido" />
              <th className="w-6 py-1 pr-2 text-right font-normal">#</th>
              <th className="py-1 pr-2 font-normal">Nome</th>
              <th className="py-1 pr-2 font-normal">Faixa</th>
              <th className="py-1 pr-2 font-normal">Confirmação</th>
              <th className="py-1 pr-2 font-normal">Telefone</th>
              <th className="py-1 font-normal">Observações</th>
            </tr>
          </thead>
          {convites.map((cv) => (
            <tbody key={cv.id} className="break-inside-avoid">
              <tr>
                <td colSpan={7} className="pt-2.5 pb-0.5 font-semibold">
                  {cv.nome}
                  <span className="font-normal">
                    {" "}
                    · {lados[cv.lado]}
                    {cv.grupo && ` · ${cv.grupo}`}
                  </span>
                </td>
              </tr>
              {cv.pessoas.map((p) => {
                n++;
                const obs = [
                  ...p.papeis.map((papel) => PAPEIS[papel].rotulo.toLowerCase()),
                  p.restricaoAlimentar && `restrição: ${p.restricaoAlimentar}`,
                  p.precisaTransporte && "transporte",
                  p.precisaHospedagem && "hospedagem",
                  p.observacao,
                ].filter(Boolean);
                return (
                  <tr key={p.id} className="border-b border-black/20 align-top">
                    <td className="py-1">
                      <span className="inline-block size-3 border border-black" />
                    </td>
                    <td className="py-1 pr-2 text-right tabular-nums">{n}</td>
                    <td className="py-1 pr-2">{p.nome}</td>
                    <td className="py-1 pr-2">{FAIXAS[p.faixa].curto}</td>
                    <td className="py-1 pr-2">{CONFIRMACOES[p.confirmacao].rotulo}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">{p.telefone}</td>
                    <td className="py-1">{obs.join(" · ")}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      )}
      <p className="mt-6">Conferida por: ______________________________ em ____/____/______</p>
    </article>
  );
}
