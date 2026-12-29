import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BotaoEnviar } from "@/components/botao-enviar";
import { ConfirmarExclusao } from "@/components/confirmar-exclusao";
import { FormAcao } from "@/components/form-acao";
import { BotaoLink, Cartao, Esqueleto, Subtitulo, Titulo } from "@/components/ui";
import { INTERVALO_PADRAO, posicaoNoDia, rotuloHora, type ItemCronograma } from "@/lib/cronograma";
import { listarItens } from "@/lib/cronograma-dados";
import { requireEvento } from "@/lib/dal";
import { dataPorExtenso, horario } from "@/lib/datas";
import { listarFornecedores, type Fornecedor } from "@/lib/fornecedores";
import { pluralizar } from "@/lib/formato";
import { excluirItem, usarModelo } from "./actions";
import { FormItem, type OpcaoFornecedor } from "./form-item";

export const metadata: Metadata = { title: "Cronograma do dia D" };

export default function Cronograma() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<Esqueleto className="h-[32rem]" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  const ctx = await requireEvento();
  const [itens, fornecedores] = await Promise.all([listarItens(ctx), listarFornecedores(ctx)]);
  const ev = ctx.evento;
  const opcoes: OpcaoFornecedor[] = fornecedores
    .filter((f) => f.status !== "descartado")
    .map((f) => ({ id: f.id, nome: f.nome, contratado: f.status === "contratado" }));
  const porId = new Map(fornecedores.map((f) => [f.id, f]));
  const comItens = fornecedores
    .map((f) => ({ f, n: itens.filter((i) => i.fornecedorId === f.id).length }))
    .filter((x) => x.n > 0);
  const cabecalho = [
    ev.data_status === "definida" && ev.data ? dataPorExtenso(ev.data) : null,
    ev.horario_cerimonia ? `cerimônia às ${horario(ev.horario_cerimonia)}` : null,
    ev.horario_festa ? `festa às ${horario(ev.horario_festa)}` : null,
  ].filter(Boolean);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Titulo>Cronograma do dia D</Titulo>
          <p className="mt-2 text-tinta-suave">
            {cabecalho.length ? cabecalho.join(" · ") : "Sem data e horários ainda."}{" "}
            <Link href="/configuracoes" className="underline-offset-4 hover:text-tinta hover:underline">
              {cabecalho.length ? "Mudar" : "Definir"}
            </Link>
          </p>
        </div>
        {itens.length > 0 && (
          <BotaoLink href="/cronograma/imprimir" variante="secundario">
            Imprimir
          </BotaoLink>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {itens.length === 0 ? (
          <Vazio temHorario={Boolean(ev.horario_cerimonia || ev.horario_festa)} soUmHorario={!ev.horario_cerimonia !== !ev.horario_festa} />
        ) : (
          <Cartao className="py-2 sm:py-3">
            <ol className="divide-y divide-linha" aria-label="Cronograma">
              {itens.map((i) => (
                <Item key={i.id} item={i} fornecedor={i.fornecedorId ? porId.get(i.fornecedorId) : undefined} opcoes={opcoes} />
              ))}
            </ol>
          </Cartao>
        )}

        <aside className="flex flex-col gap-6">
          <Cartao>
            <Subtitulo>Novo item</Subtitulo>
            <div className="mt-3">
              <FormItem fornecedores={opcoes} />
            </div>
          </Cartao>
          {comItens.length > 0 && (
            <Cartao>
              <Subtitulo>Para cada fornecedor</Subtitulo>
              <p className="mt-1 text-sm text-tinta-suave">Só a parte dele, para mandar ou imprimir.</p>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {comItens.map(({ f, n }) => (
                  <li key={f.id} className="flex items-baseline justify-between gap-3">
                    <Link href={`/cronograma/imprimir?fornecedor=${f.id}`} className="underline-offset-4 hover:text-rose-texto hover:underline">
                      {f.nome}
                    </Link>
                    <span className="shrink-0 text-tinta-suave">{pluralizar(n, "item", "itens")}</span>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}
        </aside>
      </div>
    </>
  );
}

function Vazio({ temHorario, soUmHorario }: { temHorario: boolean; soUmHorario: boolean }) {
  return (
    <Cartao className="flex h-fit flex-col items-start gap-3">
      <p className="font-serif text-xl">O dia hora a hora</p>
      <p className="text-tinta-suave">
        Do momento em que os fornecedores chegam até o fim da festa, com o local e quem cuida de cada coisa. Comecem pelo
        modelo, que já vem com os horários do casamento e os fornecedores contratados, e ajustem o que for preciso.
      </p>
      {temHorario ? (
        <>
          <FormAcao acao={usarModelo}>
            <BotaoEnviar pendente="Montando…">Montar a partir do modelo</BotaoEnviar>
          </FormAcao>
          {soUmHorario && (
            <p className="text-sm text-tinta-suave">
              Só há um dos horários: o modelo conta {INTERVALO_PADRAO} minutos entre a cerimônia e a festa.
            </p>
          )}
        </>
      ) : (
        <p className="text-sm">
          Para usar o modelo, informem o horário da cerimônia ou da festa em{" "}
          <Link href="/configuracoes" className="underline underline-offset-4">
            Configurações
          </Link>
          . Ou adicionem item por item.
        </p>
      )}
    </Cartao>
  );
}

function Item({ item, fornecedor, opcoes }: { item: ItemCronograma; fornecedor?: Fornecedor; opcoes: OpcaoFornecedor[] }) {
  const madrugada = posicaoNoDia(item.horario) >= 24 * 60;
  const meta = [item.local, item.responsavel].filter(Boolean) as string[];
  // o espaço contratado costuma ser também o local: não repete o nome
  if (fornecedor && fornecedor.nome === item.local) fornecedor = undefined;
  return (
    <li className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 py-3 sm:grid-cols-[5rem_minmax(0,1fr)]">
      <div>
        <p className="font-serif text-2xl leading-none tabular-nums">{rotuloHora(item.horario)}</p>
        {madrugada && <p className="mt-1 text-xs text-tinta-suave">madrugada</p>}
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-medium">{item.titulo}</p>
        {(meta.length > 0 || fornecedor) && (
          <p className="text-sm text-tinta-suave">
            {meta.join(" · ")}
            {fornecedor && (
              <>
                {meta.length > 0 && " · "}
                <Link href={`/fornecedores/${fornecedor.id}`} className="underline-offset-4 hover:text-tinta hover:underline">
                  {fornecedor.nome}
                </Link>
              </>
            )}
          </p>
        )}
        {item.notas && <p className="whitespace-pre-line text-sm">{item.notas}</p>}
        <details className="mt-1">
          <summary className="cursor-pointer text-sm text-tinta-suave hover:text-tinta" aria-label={`Editar ${item.titulo}`}>
            Editar
          </summary>
          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-linha p-4">
            <FormItem item={item} fornecedores={opcoes} />
            <ConfirmarExclusao
              acao={excluirItem}
              campos={{ id: item.id }}
              rotulo="Excluir item"
              pergunta={`Excluir "${item.titulo}"?`}
              className="self-start"
            />
          </div>
        </details>
      </div>
    </li>
  );
}
