import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Aviso, Cartao, Esqueleto, Selo, Titulo, cx } from "@/components/ui";
import { detalhesParaForm, resumoDetalhes } from "@/lib/campos-fornecedor";
import { Quantidades } from "@/components/quantidades";
import { GRUPO_POR_CATEGORIA, type GrupoItens } from "@/lib/calculadora";
import { carregarCalculo } from "@/lib/calculadora-dados";
import { requireEvento } from "@/lib/dal";
import { pluralizar } from "@/lib/formato";
import { dataCurta, hojeSP } from "@/lib/datas";
import { obterFornecedor, type Fornecedor } from "@/lib/fornecedores";
import { CATEGORIAS_FORNECEDOR, STATUS_FORNECEDOR } from "@/lib/rotulos";
import { listarTarefas } from "@/lib/tarefas";
import { modoArmazenamento } from "@/lib/armazenamento";
import { TIPOS_ARQUIVO, formatarTamanho, itensDoContrato, progressoRevisao } from "@/lib/contrato";
import { carregarContrato } from "@/lib/contrato-dados";
import { FormAcao } from "@/components/form-acao";
import { ConfirmarExclusao } from "@/components/confirmar-exclusao";
import { formatarBRL } from "@/lib/formato";
import { SITUACAO_PARCELA, resumirParcelas, rotuloParcela, situacaoParcela } from "@/lib/parcelas";
import { listarParcelas } from "@/lib/parcelas-dados";
import { FormParcelas } from "../form-parcelas";
import { alternarParcela, excluirParcelas } from "../parcelas-actions";
import { alternarItemContrato, excluirArquivo } from "../arquivos-actions";
import { EnviarArquivo } from "../arquivos";
import { ExcluirFornecedor, FormFornecedor } from "../form-fornecedor";

export const metadata: Metadata = { title: "Fornecedor" };

export default function PaginaFornecedor({ params, searchParams }: PageProps<"/fornecedores/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/fornecedores" className="text-sm text-tinta-suave hover:text-tinta">
        ← Fornecedores
      </Link>
      <Suspense fallback={<Esqueleto className="h-[36rem]" />}>
        <Conteudo params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Centavos → "3.500,00" (o formato que o campo aceita de volta). */
function paraCampo(centavos: number | null): string {
  if (centavos === null) return "";
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function Conteudo({
  params,
  searchParams,
}: {
  params: PageProps<"/fornecedores/[id]">["params"];
  searchParams: PageProps<"/fornecedores/[id]">["searchParams"];
}) {
  const ctx = await requireEvento();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const f = await obterFornecedor(ctx, id);
  if (!f) notFound();

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-tinta-suave">{CATEGORIAS_FORNECEDOR[f.categoria]}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Titulo>{f.nome}</Titulo>
          <Selo tom={STATUS_FORNECEDOR[f.status].tom}>{STATUS_FORNECEDOR[f.status].rotulo}</Selo>
        </div>
        <Contatos f={f} />
        <ResumoDetalhes f={f} />
      </div>

      {sp.novo === "1" && <Aviso tipo="ok">Fornecedor cadastrado.</Aviso>}
      {typeof sp.fechado === "string" && /^\d+$/.test(sp.fechado) && f.status === "contratado" && (
        <Aviso tipo="ok">
          Fechado com {f.nome}.
          {Number(sp.fechado) > 0 &&
            ` ${Number(sp.fechado) === 1 ? "O outro fornecedor da categoria foi marcado" : `Os outros ${sp.fechado} fornecedores da categoria foram marcados`} como descartado.`}{" "}
          Agora dá para dividir o valor em parcelas, logo abaixo.
        </Aviso>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Cartao>
          <FormFornecedor
            id={f.id}
            detalhes={detalhesParaForm(f.categoria, f.detalhes)}
            valores={{
              nome: f.nome,
              categoria: f.categoria,
              status: f.status,
              telefone: f.telefone ?? "",
              email: f.email ?? "",
              instagram: f.instagram ? `@${f.instagram}` : "",
              site: f.site ?? "",
              valor_orcado: paraCampo(f.valorOrcado),
              valor_contratado: paraCampo(f.valorContratado),
              notas: f.notas ?? "",
            }}
          />
        </Cartao>
        <aside className="flex flex-col gap-6">
          <Suspense fallback={<Esqueleto className="h-48" />}>
            <TarefasDaCategoria categoria={f.categoria} />
          </Suspense>
          {GRUPO_POR_CATEGORIA[f.categoria] && (
            <Suspense fallback={<Esqueleto className="h-48" />}>
              <QuantidadesDaCategoria grupo={GRUPO_POR_CATEGORIA[f.categoria]!} />
            </Suspense>
          )}
          <ExcluirFornecedor id={f.id} nome={f.nome} />
        </aside>
      </div>

      <Suspense fallback={<Esqueleto className="h-48" />}>
        <Pagamentos f={f} />
      </Suspense>

      <Suspense fallback={<Esqueleto className="h-64" />}>
        <Contrato f={f} eventoId={ctx.evento.id} />
      </Suspense>
    </>
  );
}

/** Parcelas do valor contratado: gerar o plano e marcar o que foi pago. Só para contratados (ou quem já tem parcelas). */
async function Pagamentos({ f }: { f: Fornecedor }) {
  const ctx = await requireEvento();
  const parcelas = await listarParcelas(ctx, f.id);
  if (f.status !== "contratado" && parcelas.length === 0) return null;
  const hoje = hojeSP();
  const r = resumirParcelas(parcelas, hoje);
  const vezes = parcelas.filter((p) => p.numero > 0).length;
  const total = f.valorContratado ?? 0;

  return (
    <Cartao id="pagamentos">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-serif text-xl">Pagamentos</p>
        {parcelas.length > 0 && (
          <span className="text-sm text-tinta-suave">
            {formatarBRL(r.pago)} pago de {formatarBRL(r.total)}
            {r.aPagar > 0 && <> · falta {formatarBRL(r.aPagar)}</>}
          </span>
        )}
      </div>

      {parcelas.length > 0 && (
        <>
          {total > 0 && r.total !== total && (
            <div className="mt-3">
              <Aviso tipo="info">
                As parcelas somam {formatarBRL(r.total)}, mas o valor contratado é {formatarBRL(total)}. Refaçam o plano para
                acertar.
              </Aviso>
            </div>
          )}
          <ul className="mt-3 divide-y divide-linha text-sm">
            {parcelas.map((p) => {
              const situacao = situacaoParcela(p, hoje);
              const rotulo = rotuloParcela(p.numero, vezes);
              return (
                <li
                  key={p.id}
                  // celular: rótulo, valor e botão em cima; data e situação embaixo. Do sm para cima: uma linha só.
                  className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 gap-y-0.5 py-2 sm:grid-cols-[4rem_7.5rem_1fr_auto_auto] sm:gap-x-4"
                >
                  <span className="font-medium">{rotulo}</span>
                  <span className={cx("tabular-nums", situacao === "paga" && "text-tinta-suave")}>{formatarBRL(p.valor)}</span>
                  <span className="col-start-2 row-start-2 text-xs text-tinta-suave sm:col-start-auto sm:row-start-auto sm:text-sm">
                    {p.pagaEm ? `paga em ${dataCurta(p.pagaEm, hoje)}` : `vence ${dataCurta(p.vencimento, hoje)}`}
                  </span>
                  <span className="col-start-3 row-start-2 justify-self-end sm:col-start-auto sm:row-start-auto">
                    <Selo tom={SITUACAO_PARCELA[situacao].tom}>{SITUACAO_PARCELA[situacao].rotulo}</Selo>
                  </span>
                  <FormAcao acao={alternarParcela} className="col-start-3 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="pagar" value={p.pagaEm ? "0" : "1"} />
                    <button
                      aria-label={p.pagaEm ? `Desmarcar pagamento: ${rotulo}` : `Marcar como paga: ${rotulo}`}
                      className="text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
                    >
                      {p.pagaEm ? "Desfazer" : "Paguei"}
                    </button>
                  </FormAcao>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {total === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Preencham o valor contratado acima para gerar as parcelas.</p>
      ) : parcelas.length === 0 ? (
        <div className="mt-3">
          <p className="mb-3 text-sm text-tinta-suave">
            Dividam os {formatarBRL(total)} contratados em entrada e parcelas para acompanhar os vencimentos.
          </p>
          <FormParcelas fornecedorId={f.id} total={total} hoje={hoje} refazer={false} />
        </div>
      ) : r.pagas === 0 ? (
        <div className="mt-3 flex flex-col gap-3 border-t border-linha pt-3">
          <details>
            <summary className="cursor-pointer text-sm text-tinta-suave hover:text-tinta">Refazer o plano de parcelas</summary>
            <div className="mt-3">
              <FormParcelas fornecedorId={f.id} total={total} hoje={hoje} refazer />
            </div>
          </details>
          <ConfirmarExclusao
            acao={excluirParcelas}
            campos={{ fornecedor: f.id }}
            rotulo="Apagar parcelas"
            pergunta="Apagar todas as parcelas deste fornecedor?"
            className="self-start"
          />
        </div>
      ) : null}
    </Cartao>
  );
}

/** Arquivos (contrato, proposta…) e o checklist de cláusulas. */
async function Contrato({ f, eventoId }: { f: Fornecedor; eventoId: string }) {
  const ctx = await requireEvento();
  const { arquivos, marcados } = await carregarContrato(ctx, f.id);
  const itens = itensDoContrato(f.categoria);
  const progresso = progressoRevisao(f.categoria, marcados);
  const hoje = hojeSP();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Cartao id="arquivos">
        <p className="font-serif text-xl">Contrato e arquivos</p>
        {arquivos.length === 0 ? (
          <p className="mt-2 text-sm text-tinta-suave">Nenhum arquivo ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-linha text-sm">
            {arquivos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <Selo tom={a.tipo === "contrato" ? "salvia" : "neutro"}>{TIPOS_ARQUIVO[a.tipo].rotulo.toLowerCase()}</Selo>
                  <a
                    href={`/api/arquivos/${a.id}`}
                    target="_blank"
                    rel="noopener"
                    className="min-w-0 truncate underline-offset-4 hover:text-rose-texto hover:underline"
                  >
                    {a.nome}
                  </a>
                </span>
                <span className="flex shrink-0 items-center gap-3 text-xs text-tinta-suave">
                  {formatarTamanho(a.tamanho)} · {dataCurta(a.criadoEm.slice(0, 10), hoje)}
                  <FormAcao acao={excluirArquivo}>
                    <input type="hidden" name="id" value={a.id} />
                    <button aria-label={`Excluir ${a.nome}`} className="hover:text-alerta">
                      Excluir
                    </button>
                  </FormAcao>
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 border-t border-linha pt-4">
          <EnviarArquivo
            eventoId={eventoId}
            fornecedorId={f.id}
            modo={modoArmazenamento()}
            tipoPadrao={f.status === "contratado" ? "contrato" : "proposta"}
          />
        </div>
      </Cartao>

      <Cartao>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-serif text-xl">Revisão do contrato</p>
          {progresso.completo ? (
            <Selo tom="salvia">revisado</Selo>
          ) : (
            <span className="text-sm text-tinta-suave">
              {progresso.feitos} de {progresso.total}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-tinta-suave">Antes de assinar, confiram se o contrato fala de cada ponto.</p>
        <ul className="mt-3 flex flex-col gap-1">
          {itens.map((i) => {
            const feito = marcados.includes(i.item);
            return (
              <li key={i.item}>
                <FormAcao acao={alternarItemContrato}>
                  <input type="hidden" name="fornecedor" value={f.id} />
                  <input type="hidden" name="item" value={i.item} />
                  <button
                    role="checkbox"
                    aria-checked={feito}
                    className="flex w-full items-start gap-3 rounded-lg px-1 py-1.5 text-left text-sm hover:bg-linha/30"
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border",
                        feito ? "border-salvia bg-salvia text-papel" : "border-tinta-suave/50",
                      )}
                    >
                      {feito && "✓"}
                    </span>
                    <span>
                      <span className={cx(feito && "text-tinta-suave")}>{i.rotulo}</span>
                      {i.dica && <span className="block text-xs text-tinta-suave">{i.dica}</span>}
                    </span>
                  </button>
                </FormAcao>
              </li>
            );
          })}
        </ul>
      </Cartao>
    </div>
  );
}

function Contatos({ f }: { f: Fornecedor }) {
  const itens = [
    f.telefone && { href: `tel:${f.telefone.replace(/[^\d+]/g, "")}`, texto: f.telefone },
    f.email && { href: `mailto:${f.email}`, texto: f.email },
    f.instagram && { href: `https://www.instagram.com/${f.instagram}`, texto: `@${f.instagram}`, externo: true },
    f.site && { href: f.site, texto: new URL(f.site).hostname.replace(/^www\./, ""), externo: true },
  ].filter(Boolean) as { href: string; texto: string; externo?: boolean }[];
  if (!itens.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {itens.map((i) => (
        <li key={i.href}>
          <a
            href={i.href}
            {...(i.externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
          >
            {i.texto}
          </a>
        </li>
      ))}
    </ul>
  );
}

function ResumoDetalhes({ f }: { f: Fornecedor }) {
  const itens = resumoDetalhes(f.categoria, f.detalhes);
  if (!itens.length) return null;
  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {itens.map((i) => (
        <div key={i.rotulo} className="flex gap-1.5">
          <dt className="text-tinta-suave">{i.rotulo}:</dt>
          <dd>{i.texto}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Quantidades da calculadora que interessam a este fornecedor (espaço, buffet ou bebidas). */
async function QuantidadesDaCategoria({ grupo }: { grupo: GrupoItens }) {
  const ctx = await requireEvento();
  const { base, resultado } = await carregarCalculo(ctx);
  return (
    <Cartao>
      <p className="font-serif text-xl">Quantidades estimadas</p>
      {base.pessoas === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Cadastrem os convidados para ver as quantidades.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-tinta-suave">Para {pluralizar(base.pessoas, "convidado", "convidados")}, pela lista.</p>
          <Quantidades grupo={grupo} resultado={resultado} />
        </>
      )}
      <Link
        href="/convidados/calculadora"
        className="mt-3 inline-block text-sm text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
      >
        Ajustar na calculadora
      </Link>
    </Cartao>
  );
}

async function TarefasDaCategoria({ categoria }: { categoria: Fornecedor["categoria"] }) {
  const ctx = await requireEvento();
  const tarefas = await listarTarefas(ctx, { categoria });
  const hoje = hojeSP();
  return (
    <Cartao>
      <p className="font-serif text-xl">Tarefas de {CATEGORIAS_FORNECEDOR[categoria].toLowerCase()}</p>
      {tarefas.length === 0 ? (
        <p className="mt-2 text-sm text-tinta-suave">Nenhuma tarefa nesta categoria.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {tarefas.map((t) => (
            <li key={t.id} className="flex items-baseline justify-between gap-3">
              <span className={cx(t.status === "concluida" && "text-tinta-suave line-through")}>{t.titulo}</span>
              {t.prazo && t.status !== "concluida" && (
                <span className={cx("shrink-0", t.grupo === "atrasadas" ? "text-alerta" : "text-tinta-suave")}>
                  {dataCurta(t.prazo, hoje)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Link
        href={`/tarefas?categoria=${categoria}`}
        className="mt-3 inline-block text-sm text-tinta-suave underline-offset-4 hover:text-tinta hover:underline"
      >
        Ver em Tarefas
      </Link>
    </Cartao>
  );
}
