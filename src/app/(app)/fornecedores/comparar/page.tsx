import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Cartao, Esqueleto, Selo, Titulo, cx } from "@/components/ui";
import { aDescartar, linhasDeCampos, menorOrcado } from "@/lib/comparador";
import { propostasDe } from "@/lib/contrato-dados";
import { requireEvento } from "@/lib/dal";
import { formatarBRL } from "@/lib/formato";
import { listarFornecedores, type Fornecedor } from "@/lib/fornecedores";
import { CATEGORIAS_FORNECEDOR, STATUS_FORNECEDOR, ehCategoriaFornecedor, type CategoriaFornecedor } from "@/lib/rotulos";
import { FecharCom } from "./fechar";

export const metadata: Metadata = { title: "Comparar propostas" };

export default function Comparar({ searchParams }: PageProps<"/fornecedores/comparar">) {
  return (
    <div className="flex flex-col gap-6">
      <Link href="/fornecedores" className="text-sm text-tinta-suave hover:text-tinta">
        ← Fornecedores
      </Link>
      <Suspense fallback={<Esqueleto className="h-[28rem]" />}>
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Centavos → "3.500,00" (o formato que o campo aceita de volta). */
function paraCampo(centavos: number | null): string {
  if (centavos === null) return "";
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function Conteudo({ searchParams }: { searchParams: PageProps<"/fornecedores/comparar">["searchParams"] }) {
  const ctx = await requireEvento();
  const [todos, sp] = await Promise.all([listarFornecedores(ctx), searchParams]);
  const categoria = um(sp.categoria);

  if (!ehCategoriaFornecedor(categoria)) return <EscolherCategoria todos={todos} />;

  const daCategoria = todos.filter((f) => f.categoria === categoria);
  const comDescartados = um(sp.descartados) === "1";
  const nDescartados = daCategoria.filter((f) => f.status === "descartado").length;
  const colunas = comDescartados ? daCategoria : daCategoria.filter((f) => f.status !== "descartado");
  const propostas = await propostasDe(
    ctx,
    colunas.map((f) => f.id),
  );
  const menor = menorOrcado(colunas);
  const campos = linhasDeCampos(categoria, colunas);
  const algumContratado = colunas.some((f) => f.valorContratado !== null);
  const rotuloCategoria = CATEGORIAS_FORNECEDOR[categoria];

  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-sm text-tinta-suave">Comparar propostas</p>
        <Titulo>{rotuloCategoria}</Titulo>
      </div>

      {colunas.length === 0 ? (
        <Cartao className="flex flex-col items-start gap-3">
          <p className="text-tinta-suave">Nenhum fornecedor em negociação nesta categoria.</p>
          <Link href={`/fornecedores/novo?categoria=${categoria}`} className="text-sm underline-offset-4 hover:underline">
            + Adicionar em {rotuloCategoria}
          </Link>
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden px-0 py-0 sm:px-0 sm:py-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Propostas de {rotuloCategoria} lado a lado</caption>
              <thead>
                <tr className="border-b border-linha">
                  <th scope="col" className={cx(classeRotulo, "py-4")}>
                    <span className="sr-only">Item</span>
                  </th>
                  {colunas.map((f) => (
                    <th key={f.id} scope="col" className="min-w-44 px-4 py-4 text-left align-top font-serif text-lg font-normal">
                      <Link href={`/fornecedores/${f.id}`} className="hover:text-rose-texto">
                        {f.nome}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-linha">
                <Linha rotulo="Situação">
                  {colunas.map((f) => (
                    <td key={f.id} className={classeCelula}>
                      <Selo tom={STATUS_FORNECEDOR[f.status].tom}>{STATUS_FORNECEDOR[f.status].rotulo}</Selo>
                    </td>
                  ))}
                </Linha>
                <Linha rotulo="Valor orçado">
                  {colunas.map((f) => (
                    <td key={f.id} className={cx(classeCelula, "tabular-nums")}>
                      {f.valorOrcado === null ? (
                        <Vazio />
                      ) : (
                        <span className="flex flex-wrap items-center gap-2">
                          {formatarBRL(f.valorOrcado)}
                          {menor.has(f.id) && <Selo tom="salvia">menor valor</Selo>}
                        </span>
                      )}
                    </td>
                  ))}
                </Linha>
                {algumContratado && (
                  <Linha rotulo="Valor contratado">
                    {colunas.map((f) => (
                      <td key={f.id} className={cx(classeCelula, "tabular-nums")}>
                        {f.valorContratado === null ? <Vazio /> : formatarBRL(f.valorContratado)}
                      </td>
                    ))}
                  </Linha>
                )}
                {campos.map((l) => (
                  <Linha key={l.rotulo} rotulo={l.rotulo}>
                    {l.valores.map((v, i) => (
                      <td key={colunas[i].id} className={classeCelula}>
                        {v ?? <Vazio />}
                      </td>
                    ))}
                  </Linha>
                ))}
                <Linha rotulo="Proposta">
                  {colunas.map((f) => {
                    const lista = propostas.get(f.id) ?? [];
                    return (
                      <td key={f.id} className={classeCelula}>
                        {lista.length === 0 ? (
                          <Link href={`/fornecedores/${f.id}#arquivos`} className="text-tinta-suave underline-offset-4 hover:text-tinta hover:underline">
                            Anexar
                          </Link>
                        ) : (
                          <ul className="flex flex-col gap-1">
                            {lista.map((a) => (
                              <li key={a.id} className="max-w-56 truncate">
                                <a
                                  href={`/api/arquivos/${a.id}`}
                                  target="_blank"
                                  rel="noopener"
                                  className="underline-offset-4 hover:text-rose-texto hover:underline"
                                >
                                  {a.nome}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    );
                  })}
                </Linha>
                <Linha rotulo="Notas">
                  {colunas.map((f) => (
                    <td key={f.id} className={classeCelula}>
                      {f.notas ? <p className="line-clamp-5 max-w-64 whitespace-pre-line">{f.notas}</p> : <Vazio />}
                    </td>
                  ))}
                </Linha>
                <tr>
                  <th scope="row" className={classeRotulo}>
                    <span className="sr-only">Decisão</span>
                  </th>
                  {colunas.map((f) => (
                    <td key={f.id} className={cx(classeCelula, "pb-5")}>
                      <Decisao f={f} colunas={daCategoria} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-tinta-suave">
        {colunas.length === 1 && <span>Cadastrem outro fornecedor de {rotuloCategoria.toLowerCase()} para comparar.</span>}
        <Link href={`/fornecedores/novo?categoria=${categoria}`} className="underline-offset-4 hover:text-tinta hover:underline">
          + Adicionar em {rotuloCategoria}
        </Link>
        {nDescartados > 0 && (
          <Link
            href={`/fornecedores/comparar?categoria=${categoria}${comDescartados ? "" : "&descartados=1"}`}
            className="underline-offset-4 hover:text-tinta hover:underline"
          >
            {comDescartados ? "Esconder descartados" : `Mostrar descartados (${nDescartados})`}
          </Link>
        )}
      </div>
    </>
  );
}

// primeira coluna fixa: no celular a tabela rola para o lado e o rótulo continua visível
const classeRotulo =
  "sticky left-0 z-10 w-32 min-w-32 bg-cartao px-4 py-3 text-left align-top text-xs font-medium uppercase tracking-wide text-tinta-suave sm:w-40";
const classeCelula = "px-4 py-3 align-top";

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <tr>
      <th scope="row" className={classeRotulo}>
        {rotulo}
      </th>
      {children}
    </tr>
  );
}

function Vazio() {
  return (
    <span className="text-tinta-suave" aria-label="não informado">
      —
    </span>
  );
}

/** Botão de fechar, ou a situação final de quem já foi decidido. */
function Decisao({ f, colunas }: { f: Fornecedor; colunas: Fornecedor[] }) {
  if (f.status === "contratado") return <span className="text-sm text-salvia-texto">Contratado</span>;
  const descartar = aDescartar(colunas, f.id).map((o) => o.nome);
  const continuam = colunas.filter((o) => o.id !== f.id && o.status === "contratado").map((o) => o.nome);
  return (
    <FecharCom id={f.id} nome={f.nome} valor={paraCampo(f.valorOrcado)} descartar={descartar} continuam={continuam} />
  );
}

/** Sem categoria (ou inválida): as categorias com fornecedores para comparar. */
function EscolherCategoria({ todos }: { todos: Fornecedor[] }) {
  const contagem = new Map<CategoriaFornecedor, number>();
  for (const f of todos) if (f.status !== "descartado") contagem.set(f.categoria, (contagem.get(f.categoria) ?? 0) + 1);
  const opcoes = [...contagem].filter(([, n]) => n >= 2);
  return (
    <>
      <Titulo>Comparar propostas</Titulo>
      <Cartao>
        {opcoes.length === 0 ? (
          <p className="text-tinta-suave">
            Para comparar, cadastrem ao menos dois fornecedores na mesma categoria (por exemplo, dois buffets).
          </p>
        ) : (
          <>
            <p className="text-tinta-suave">Escolham a categoria:</p>
            <ul className="mt-2 divide-y divide-linha">
              {opcoes.map(([c, n]) => (
                <li key={c}>
                  <Link href={`/fornecedores/comparar?categoria=${c}`} className="flex justify-between gap-3 py-3 hover:text-rose-texto">
                    <span>{CATEGORIAS_FORNECEDOR[c]}</span>
                    <span className="text-sm text-tinta-suave">{n} em negociação</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Cartao>
    </>
  );
}
