import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotaoImprimir } from "@/components/botao-imprimir";
import { BotaoLink, Cartao, Entrada, Esqueleto, Selecao, Selo, Titulo, cx } from "@/components/ui";
import {
  CONFIRMACOES,
  FAIXAS,
  LADOS,
  PAPEIS,
  PRECISA,
  contar,
  descreverFiltro,
  ehConfirmacao,
  ehFaixa,
  ehLado,
  ehPapel,
  ehPrecisa,
  filtrar,
  gruposEmUso,
  gruposParaSugerir,
  rotulosLado,
  temFiltro,
  type Confirmacao,
  type ConviteFamilia,
  type Filtro,
  type Lado,
  type Pessoa,
} from "@/lib/convidados";
import { listarConvites } from "@/lib/convidados-dados";
import { getMembros, requireEvento } from "@/lib/dal";
import { dataPorExtenso, hojeSP } from "@/lib/datas";
import { pluralizar } from "@/lib/formato";
import { definirConfirmacao } from "./actions";
import { FormNovoConvite } from "./form-convidados";

export const metadata: Metadata = { title: "Convidados" };

export default function PaginaConvidados({ searchParams }: PageProps<"/convidados">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <Titulo>Convidados</Titulo>
          <div className="flex flex-wrap gap-2">
            <BotaoImprimir>Imprimir lista</BotaoImprimir>
            <BotaoLink href="/convidados/cortejo" variante="secundario">
              Cortejo
            </BotaoLink>
            <BotaoLink href="/convidados/calculadora" variante="secundario">
              Calculadora
            </BotaoLink>
            <BotaoLink href="/convidados/importar" variante="secundario">
              Importar planilha
            </BotaoLink>
          </div>
        </div>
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

function primeiro(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

function lerFiltro(sp: Record<string, string | string[] | undefined>): Filtro {
  const lado = primeiro(sp.lado);
  const faixa = primeiro(sp.faixa);
  const confirmacao = primeiro(sp.confirmacao);
  const papel = primeiro(sp.papel);
  const precisa = primeiro(sp.precisa);
  return {
    precisa: ehPrecisa(precisa) ? precisa : undefined,
    papel: ehPapel(papel) ? papel : undefined,
    lado: ehLado(lado) ? lado : undefined,
    faixa: ehFaixa(faixa) ? faixa : undefined,
    confirmacao: ehConfirmacao(confirmacao) ? confirmacao : undefined,
    grupo: primeiro(sp.grupo).slice(0, 60) || undefined,
    busca: primeiro(sp.q).slice(0, 120) || undefined,
  };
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
      <ListaImpressa nome={ctx.evento.nome_exibicao} convites={visiveis} lados={lados} filtro={descreverFiltro(filtro, lados)} />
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
            <form action={definirConfirmacao} className="flex flex-col gap-4">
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
            </form>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <Cartao className="lg:sticky lg:top-6">
            <p className="mb-4 font-serif text-xl">Adicionar convite</p>
            <FormNovoConvite rotulosLado={lados} grupos={gruposParaSugerir(convites)} />
          </Cartao>
        </aside>
      </div>
    </>
  );
}

/**
 * Versão impressa para conferência à mão: o que os filtros mostram, por convite, com um quadradinho para marcar,
 * contato e observações. Só aparece no papel (o resto da página é print:hidden).
 */
function ListaImpressa({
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
    <article className="hidden text-[11px] leading-snug print:block">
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

function Contadores({ total, estimados }: { total: ReturnType<typeof contar>; estimados: number | null }) {
  const itens = [
    { rotulo: "convidados", valor: total.pessoas },
    { rotulo: "confirmados", valor: total.confirmados, tom: "text-salvia" },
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

function Filtros({ filtro, lados, grupos }: { filtro: Filtro; lados: Record<Lado, string>; grupos: string[] }) {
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
      </div>
    </form>
  );
}

function CartaoConvite({ convite, lados }: { convite: ConviteFamilia; lados: Record<Lado, string> }) {
  return (
    <Cartao className="py-4 sm:py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-serif text-xl">
          <Link href={`/convidados/${convite.id}`} className="hover:text-rose">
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
      <span className="flex shrink-0 overflow-hidden rounded-full border border-linha text-xs" role="group" aria-label={`Confirmação de ${p.nome}`}>
        {(Object.keys(CONFIRMACOES) as Confirmacao[]).map((s) => {
          const ativo = p.confirmacao === s;
          return (
            <button
              key={s}
              name="linha"
              value={`${p.id}:${s}`}
              aria-pressed={ativo}
              className={cx(
                "px-3 py-1.5 transition",
                ativo
                  ? s === "confirmado"
                    ? "bg-salvia-claro text-salvia"
                    : s === "recusado"
                      ? "bg-alerta-claro text-alerta"
                      : "bg-linha/60 text-tinta"
                  : "text-tinta-suave hover:bg-linha/40",
              )}
            >
              {CONFIRMACOES[s].rotulo}
            </button>
          );
        })}
      </span>
    </li>
  );
}
