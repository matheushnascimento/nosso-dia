import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cartao, Esqueleto, Selo, Titulo, cx } from "@/components/ui";
import { PAPEIS } from "@/lib/convidados";
import {
  PAPEIS_CORTEJO,
  SITUACOES_TRAJE,
  entradas,
  juntarNomes,
  papeisDaEntrada,
  resumoTrajes,
  type MembroCortejo,
  type SituacaoTraje,
} from "@/lib/cortejo";
import { carregarCortejo, type Orientacao } from "@/lib/cortejo-dados";
import { requireEvento } from "@/lib/dal";
import { alternarJunto, definirTraje, moverEntrada, salvarNota } from "./actions";
import { BotaoImprimir, FormOrientacao } from "./form-cortejo";

export const metadata: Metadata = { title: "Cortejo" };

export default function PaginaCortejo() {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/convidados" className="text-sm text-tinta-suave hover:text-tinta print:hidden">
        ← Convidados
      </Link>
      <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const ctx = await requireEvento();
  const { membros, orientacoes, musicasEntrada } = await carregarCortejo(ctx);
  const papeisComGente = PAPEIS_CORTEJO.filter((p) => membros.some((m) => m.papel === p));
  const grupos = entradas(membros);

  return (
    <>
      <div className="flex flex-col gap-6 print:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <Titulo>Cortejo</Titulo>
            <p className="mt-2 max-w-2xl text-tinta-suave">
              Traje de cada papel, quem já providenciou e a ordem de entrada para entregar à assessoria ou ao
              cerimonial.
            </p>
          </div>
          <BotaoImprimir desabilitado={membros.length === 0} />
        </div>

        {membros.length === 0 ? (
          <Cartao>
            <p className="font-serif text-xl">Ninguém no cortejo ainda</p>
            <p className="mt-2 text-tinta-suave">
              Marquem padrinhos, madrinhas, daminhas e pajens no cadastro de cada convidado (em{" "}
              <Link href="/convidados" className="underline underline-offset-4 hover:text-tinta">
                Convidados
              </Link>
              , abrindo o convite). Eles aparecem aqui.
            </p>
          </Cartao>
        ) : (
          <>
            <section className="flex flex-col gap-4">
              <h2 className="font-serif text-2xl">Trajes</h2>
              {papeisComGente.map((papel) => {
                const doPapel = membros.filter((m) => m.papel === papel);
                const resumo = resumoTrajes(doPapel);
                return (
                  <Cartao key={papel} className="grid gap-6 lg:grid-cols-[1fr_18rem]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-serif text-xl">{PAPEIS[papel].plural}</h3>
                        <span className="text-sm text-tinta-suave">
                          {resumo.provou} de {doPapel.length} já provaram
                        </span>
                      </div>
                      <form action={definirTraje}>
                        <ul className="mt-2 divide-y divide-linha">
                          {doPapel.map((m) => (
                            <LinhaTraje key={m.pessoaId} m={m} />
                          ))}
                        </ul>
                      </form>
                    </div>
                    <div>
                      <p className="mb-3 text-sm font-medium">Orientação para {PAPEIS[papel].plural.toLowerCase()}</p>
                      <FormOrientacao papel={papel} orientacao={orientacoes[papel]} />
                    </div>
                  </Cartao>
                );
              })}
            </section>

            <section className="flex flex-col gap-4">
              <h2 className="font-serif text-2xl">Ordem de entrada</h2>
              <Cartao>
                <p className="text-sm text-tinta-suave">
                  Música da entrada dos padrinhos:{" "}
                  {musicasEntrada.length ? (
                    <span className="text-tinta">{musicasEntrada.map((mu) => mu.titulo + (mu.artista ? ` (${mu.artista})` : "")).join(" · ")}</span>
                  ) : (
                    <>
                      ainda não escolhida ·{" "}
                      <Link href="/musica" className="underline underline-offset-4 hover:text-tinta">
                        escolher em Música
                      </Link>
                    </>
                  )}
                </p>
                <ol className="mt-3 divide-y divide-linha">
                  {membros.map((m, i) => (
                    <LinhaEntrada
                      key={`${m.pessoaId}:${m.papel}`}
                      m={m}
                      numero={m.juntoAnterior && i > 0 ? null : grupos.findIndex((g) => g.includes(m)) + 1}
                      primeira={i === 0}
                      ultima={i === membros.length - 1}
                    />
                  ))}
                </ol>
                <p className="mt-3 text-xs text-tinta-suave">
                  Use “entra junto” para quem entra ao lado da pessoa de cima, como o casal de padrinhos.
                </p>
              </Cartao>
            </section>
          </>
        )}
      </div>

      <Impresso
        nome={ctx.evento.nome_exibicao}
        grupos={grupos}
        musicas={musicasEntrada}
        orientacoes={papeisComGente.map((p) => [PAPEIS[p].plural, orientacoes[p]] as const)}
      />
    </>
  );
}

function LinhaTraje({ m }: { m: MembroCortejo }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
      <span className={cx("font-medium", m.recusou && "text-tinta-suave line-through")} title={m.recusou ? "Marcado como “não vai”" : undefined}>
        {m.nome}
      </span>
      <span className="flex shrink-0 flex-wrap overflow-hidden rounded-full border border-linha text-xs" role="group" aria-label={`Traje de ${m.nome}`}>
        {(Object.keys(SITUACOES_TRAJE) as SituacaoTraje[]).map((s) => {
          const ativo = m.traje === s;
          return (
            <button
              key={s}
              name="linha"
              value={`${m.pessoaId}:${m.papel}:${s}`}
              aria-pressed={ativo}
              className={cx(
                "px-2.5 py-1.5 transition",
                ativo ? (s === "provou" ? "bg-salvia-claro text-salvia" : s === "pendente" ? "bg-linha/60 text-tinta" : "bg-rose-claro text-rose") : "text-tinta-suave hover:bg-linha/40",
              )}
            >
              {SITUACOES_TRAJE[s].rotulo}
            </button>
          );
        })}
      </span>
    </li>
  );
}

function LinhaEntrada({ m, numero, primeira, ultima }: { m: MembroCortejo; numero: number | null; primeira: boolean; ultima: boolean }) {
  const botao = "rounded-full px-2 py-1 text-tinta-suave hover:bg-linha/50 hover:text-tinta disabled:opacity-30";
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="w-6 shrink-0 text-right font-serif text-xl tabular-nums text-tinta-suave">{numero ?? "+"}</span>
        <div className="min-w-0">
          <p className="font-medium">
            {m.nome} <Selo>{PAPEIS[m.papel].rotulo.toLowerCase()}</Selo>
          </p>
          <form action={salvarNota} className="mt-1 flex items-center gap-2">
            <input type="hidden" name="pessoa" value={m.pessoaId} />
            <input type="hidden" name="papel" value={m.papel} />
            <input
              name="nota"
              maxLength={120}
              defaultValue={m.nota ?? ""}
              placeholder="O que leva ou um lembrete"
              aria-label={`Nota da entrada de ${m.nome}`}
              className="w-48 rounded-lg border border-linha bg-cartao px-2 py-1 text-xs sm:w-64"
            />
            <button className="text-xs text-tinta-suave hover:text-tinta">Salvar</button>
          </form>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1 text-sm">
        {!primeira && (
          <form action={alternarJunto}>
            <input type="hidden" name="pessoa" value={m.pessoaId} />
            <input type="hidden" name="papel" value={m.papel} />
            <button aria-pressed={m.juntoAnterior} className={cx("rounded-full border px-2.5 py-1 text-xs", m.juntoAnterior ? "border-tinta/40 bg-linha/60" : "border-linha text-tinta-suave hover:text-tinta")}>
              Entra junto
            </button>
          </form>
        )}
        {(["cima", "baixo"] as const).map((d) => (
          <form key={d} action={moverEntrada}>
            <input type="hidden" name="pessoa" value={m.pessoaId} />
            <input type="hidden" name="papel" value={m.papel} />
            <input type="hidden" name="direcao" value={d} />
            <button disabled={d === "cima" ? primeira : ultima} aria-label={`${d === "cima" ? "Subir" : "Descer"} ${m.nome}`} className={botao}>
              {d === "cima" ? "↑" : "↓"}
            </button>
          </form>
        ))}
      </div>
    </li>
  );
}

/** Folha para imprimir: ordem de entrada com a música e as orientações de traje. */
function Impresso({
  nome,
  grupos,
  musicas,
  orientacoes,
}: {
  nome: string;
  grupos: MembroCortejo[][];
  musicas: { titulo: string; artista: string | null }[];
  orientacoes: (readonly [string, Orientacao | undefined])[];
}) {
  return (
    <article className="hidden print:block">
      <p className="mb-1 text-sm uppercase tracking-[0.2em]">Cortejo</p>
      <h1 className="mb-6 font-serif text-3xl">{nome}</h1>
      <h2 className="mb-2 font-serif text-xl">Ordem de entrada</h2>
      {musicas.length > 0 && (
        <p className="mb-3 text-sm">Música: {musicas.map((mu) => mu.titulo + (mu.artista ? ` (${mu.artista})` : "")).join(" · ")}</p>
      )}
      <ol className="mb-8 list-inside list-decimal space-y-1">
        {grupos.map((g) => (
          <li key={g.map((m) => m.pessoaId + m.papel).join()}>
            {juntarNomes(g.map((m) => m.nome))} <span className="text-sm">({papeisDaEntrada(g)})</span>
            {g.some((m) => m.nota) && <span className="text-sm"> · {g.flatMap((m) => (m.nota ? [m.nota] : [])).join(" · ")}</span>}
          </li>
        ))}
      </ol>
      {orientacoes.some(([, o]) => o) && <h2 className="mb-2 font-serif text-xl">Trajes</h2>}
      {orientacoes.map(([rotulo, o]) =>
        o ? (
          <section key={rotulo} className="mb-3 break-inside-avoid text-sm">
            <p className="font-medium">{rotulo}</p>
            <p>{[o.cor, o.tecido].filter(Boolean).join(" · ")}</p>
            {o.observacao && <p>{o.observacao}</p>}
            {o.referencia && <p className="text-xs break-all">{o.referencia}</p>}
          </section>
        ) : null,
      )}
    </article>
  );
}
