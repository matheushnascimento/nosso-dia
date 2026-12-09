import Link from "next/link";
import { Selo, cx } from "@/components/ui";
import { obterGuia } from "@/conteudo/guias";
import type { Membro } from "@/lib/dal";
import { dataCurta, diasEntre } from "@/lib/datas";
import { rotuloCategoria } from "@/lib/rotulos";
import type { Subitem, Tarefa } from "@/lib/tarefas";
import { FormAcao } from "@/components/form-acao";
import { alternarTarefa, excluirTarefa } from "./actions";
import { FormEditarTarefa } from "./form-tarefa";
import { ListaSubitens } from "./subitens";

function rotuloPrazo(t: Tarefa, hoje: string) {
  if (!t.prazo) return null;
  const dias = diasEntre(hoje, t.prazo);
  const quando = dias === 0 ? "hoje" : dias === 1 ? "amanhã" : dataCurta(t.prazo, hoje);
  return `${t.aproximado ? "≈ " : ""}${quando}`;
}

/** Linha de tarefa. Server Component: concluir e excluir são forms simples (funcionam sem JS). */
export function ItemTarefa({
  tarefa: t,
  membros,
  hoje,
  subitens = [],
  compacto = false,
  editando = false,
  hrefEditar,
  hrefFechar,
}: {
  tarefa: Tarefa;
  membros: Membro[];
  hoje: string;
  /** Itens da tarefa (só usados fora do modo compacto). */
  subitens?: Subitem[];
  compacto?: boolean;
  /** Edição aberta: o formulário só é renderizado para a tarefa que está sendo editada (?editar=<id>). */
  editando?: boolean;
  hrefEditar?: string;
  hrefFechar?: string;
}) {
  const concluida = t.status === "concluida";
  const prazo = rotuloPrazo(t, hoje);
  const responsavel = membros.find((m) => m.usuarioId === t.responsavel);
  const quemConcluiu = membros.find((m) => m.usuarioId === t.concluidaPor);
  const guia = t.guia ? obterGuia(t.guia) : undefined;
  const itensCompletos = t.subitensTotal > 0 && t.subitensFeitos === t.subitensTotal;

  return (
    <li id={`tarefa-${t.id}`} className="group scroll-mt-24 py-3">
      <div className="flex items-start gap-3">
        <FormAcao acao={alternarTarefa}>
          <input type="hidden" name="id" value={t.id} />
          <input type="hidden" name="concluir" value={concluida ? "0" : "1"} />
          <button
            aria-label={concluida ? `Desmarcar “${t.titulo}”` : `Concluir “${t.titulo}”`}
            data-feito={concluida ? "1" : undefined}
            className="marca-tarefa"
          >
            {concluida && (
              <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
                <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            )}
          </button>
        </FormAcao>

        <div className="min-w-0 flex-1">
          <p className={cx("leading-snug", concluida && "text-tinta-suave line-through")}>{t.titulo}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {prazo && (
              <Selo
                tom={t.grupo === "atrasadas" ? "alerta" : t.grupo === "comecar_agora" ? "rose" : "neutro"}
                title={t.travado ? "Prazo fixo: não muda com a data do casamento" : undefined}
              >
                {t.travado && <span aria-label="prazo fixo">🔒</span>}
                {prazo}
              </Selo>
            )}
            {t.subitensTotal > 0 && (
              <Selo tom={itensCompletos ? "salvia" : "neutro"} title="Itens marcados">
                ☑ {t.subitensFeitos}/{t.subitensTotal}
              </Selo>
            )}
            {!compacto && <Selo>{rotuloCategoria(t.categoria)}</Selo>}
            {responsavel && <Selo tom="salvia">{responsavel.souEu ? "Você" : responsavel.nome}</Selo>}
            {concluida && quemConcluiu && !compacto && (
              <span className="text-xs text-tinta-suave">por {quemConcluiu.souEu ? "você" : quemConcluiu.nome}</span>
            )}
          </div>
          {!compacto && t.descricao && <p className="mt-1.5 text-sm text-tinta-suave">{t.descricao}</p>}
          {!compacto && guia && (
            <Link href={`/guias/${guia.slug}`} className="mt-1.5 inline-block text-sm text-rose-texto underline-offset-4 hover:underline">
              Ler guia: {guia.titulo} →
            </Link>
          )}
          {!compacto && t.subitensTotal > 0 && (
            <details className="mt-1.5" open={t.status === "pendente" && t.subitensFeitos > 0 && !itensCompletos}>
              <summary className="cursor-pointer text-sm text-tinta-suave hover:text-tinta">
                Itens ({t.subitensFeitos}/{t.subitensTotal})
              </summary>
              <ListaSubitens tarefaId={t.id} subitens={subitens} />
            </details>
          )}
        </div>

        {!compacto && hrefEditar && hrefFechar && (
          <Link
            href={editando ? hrefFechar : hrefEditar}
            scroll={false}
            aria-expanded={editando}
            className={cx(
              "shrink-0 rounded-full px-2 py-1 text-sm hover:bg-linha/50 hover:text-tinta",
              editando ? "bg-linha/60 text-tinta" : "text-tinta-suave",
            )}
          >
            {editando ? "Fechar" : "Editar"}
          </Link>
        )}
      </div>

      {editando && (
        <div className="mt-3 rounded-2xl border border-linha bg-cartao p-4 sm:ml-8">
          <FormEditarTarefa tarefa={t} membros={membros} />
          <div className="mt-3 border-t border-linha pt-3">
            <p className="text-sm font-medium">Itens da tarefa</p>
            <ListaSubitens tarefaId={t.id} subitens={subitens} podeAdicionar />
          </div>
          <FormAcao acao={excluirTarefa} className="mt-3 border-t border-linha pt-3">
            <input type="hidden" name="id" value={t.id} />
            <button className="text-sm text-alerta hover:underline">Excluir tarefa</button>
          </FormAcao>
        </div>
      )}
    </li>
  );
}
