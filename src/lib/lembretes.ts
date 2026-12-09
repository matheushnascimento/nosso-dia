/**
 * Lembretes por e-mail (#64): agrupa o que a função `lembretes_do_dia` devolve, monta o e-mail de cada pessoa e
 * conduz o envio (uma vez por dia). Sem acesso ao banco nem à rede: quem busca, marca e envia é passado de fora
 * (lembretes-envio.ts), o que deixa tudo testável.
 */
import { dataCurta, diasEntre } from "@/lib/datas";
import type { Email } from "@/lib/email";
import { formatarBRL, pluralizar } from "@/lib/formato";

/** Quantos dias à frente entram as parcelas a vencer. */
export const DIAS_LEMBRETE = 7;
/** Máximo de tarefas listadas no e-mail (o resto vira "e mais N"). */
const MAX_TAREFAS = 10;

export type LinhaLembrete = {
  usuario_id: string;
  email: string;
  nome: string;
  evento: string;
  tipo: string; // "parcela" | "tarefa"
  titulo: string;
  valor_centavos: number | string | null;
  data: string;
};

type Item = { evento: string; titulo: string; valor: number | null; data: string };

export type Lembrete = {
  usuarioId: string;
  email: string;
  nome: string;
  eventos: string[];
  parcelasVencidas: Item[];
  parcelasProximas: Item[];
  tarefas: Item[];
};

export function agruparLembretes(linhas: LinhaLembrete[], hoje: string): Lembrete[] {
  const porUsuario = new Map<string, Lembrete>();
  for (const l of linhas) {
    let r = porUsuario.get(l.usuario_id);
    if (!r) {
      r = { usuarioId: l.usuario_id, email: l.email, nome: l.nome, eventos: [], parcelasVencidas: [], parcelasProximas: [], tarefas: [] };
      porUsuario.set(l.usuario_id, r);
    }
    if (!r.eventos.includes(l.evento)) r.eventos.push(l.evento);
    const item: Item = { evento: l.evento, titulo: l.titulo, valor: l.valor_centavos === null ? null : Number(l.valor_centavos), data: l.data.slice(0, 10) };
    if (l.tipo === "tarefa") r.tarefas.push(item);
    else if (item.data < hoje) r.parcelasVencidas.push(item);
    else r.parcelasProximas.push(item);
  }
  const porData = (a: Item, b: Item) => a.data.localeCompare(b.data) || a.titulo.localeCompare(b.titulo, "pt-BR");
  return [...porUsuario.values()]
    .map((r) => ({ ...r, parcelasVencidas: r.parcelasVencidas.sort(porData), parcelasProximas: r.parcelasProximas.sort(porData), tarefas: r.tarefas.sort(porData) }))
    .filter((r) => r.parcelasVencidas.length + r.parcelasProximas.length + r.tarefas.length > 0);
}

function quando(data: string, hoje: string): string {
  const d = diasEntre(hoje, data);
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  if (d < 0) return `venceu em ${dataCurta(data, hoje)}`;
  return `vence em ${dataCurta(data, hoje)}`;
}

export function montarEmail(l: Lembrete, hoje: string, site: string): Email {
  const variosEventos = l.eventos.length > 1;
  const prefixo = (i: Item) => (variosEventos ? `${i.evento} · ` : "");
  const parcela = (i: Item) => `${prefixo(i)}${i.titulo}: ${formatarBRL(i.valor ?? 0)}, ${quando(i.data, hoje)}`;
  const tarefa = (i: Item) => `${prefixo(i)}${i.titulo} (prazo: ${dataCurta(i.data, hoje)})`;

  const secoes: Email["secoes"] = [];
  if (l.parcelasVencidas.length) secoes.push({ titulo: "Pagamentos vencidos", itens: l.parcelasVencidas.map(parcela) });
  if (l.parcelasProximas.length) secoes.push({ titulo: `Pagamentos dos próximos ${DIAS_LEMBRETE} dias`, itens: l.parcelasProximas.map(parcela) });
  if (l.tarefas.length) {
    const itens = l.tarefas.slice(0, MAX_TAREFAS).map(tarefa);
    if (l.tarefas.length > MAX_TAREFAS) itens.push(`e mais ${pluralizar(l.tarefas.length - MAX_TAREFAS, "tarefa", "tarefas")}`);
    secoes.push({ titulo: "Tarefas atrasadas", itens });
  }

  const partes = [
    l.parcelasVencidas.length && pluralizar(l.parcelasVencidas.length, "pagamento vencido", "pagamentos vencidos"),
    l.parcelasProximas.length && `${pluralizar(l.parcelasProximas.length, "pagamento", "pagamentos")} esta semana`,
    l.tarefas.length && pluralizar(l.tarefas.length, "tarefa atrasada", "tarefas atrasadas"),
  ].filter(Boolean);
  const primeiroNome = l.nome.trim().split(/\s+/)[0] || "";

  return {
    para: l.email,
    assunto: `Nosso Dia · ${partes.join(", ")}`,
    titulo: variosEventos ? "Lembretes do casamento" : l.eventos[0],
    paragrafos: [`${primeiroNome ? `Oi, ${primeiroNome}. ` : ""}Isto pede atenção no planejamento do casamento.`],
    secoes,
    botao: { texto: "Abrir o Nosso Dia", link: `${site}/painel` },
    rodape: `Este e-mail só sai nos dias em que há algo para lembrar. Para não receber mais, desliguem em Configurações: ${site}/configuracoes#lembretes`,
  };
}

export type Resultado = { pessoas: number; enviados: number; jaEnviados: number; falhas: number };

/**
 * Envia um e-mail por pessoa, no máximo um por dia: marca o dia antes de enviar (se já estava marcado, pula) e
 * desmarca se o envio falhar, para a próxima execução tentar de novo.
 */
export async function processarLembretes(
  lembretes: Lembrete[],
  hoje: string,
  site: string,
  deps: {
    marcar: (usuarioId: string, dia: string) => Promise<boolean>;
    desmarcar: (usuarioId: string, dia: string) => Promise<void>;
    enviar: (email: Email) => Promise<boolean>;
  },
): Promise<Resultado> {
  const r: Resultado = { pessoas: lembretes.length, enviados: 0, jaEnviados: 0, falhas: 0 };
  for (const l of lembretes) {
    if (!(await deps.marcar(l.usuarioId, hoje))) {
      r.jaEnviados++;
      continue;
    }
    let ok = false;
    try {
      ok = await deps.enviar(montarEmail(l, hoje, site));
    } catch {
      ok = false;
    }
    if (ok) {
      r.enviados++;
    } else {
      r.falhas++;
      await deps.desmarcar(l.usuarioId, hoje);
    }
  }
  return r;
}
