/**
 * Cronograma do dia D (#66): ordenação, modelo inicial e validação dos itens.
 * Puro (sem servidor): a página, as actions e os testes usam as mesmas regras.
 */
import type { CategoriaFornecedor } from "./rotulos";

export type ItemCronograma = {
  id: string;
  horario: string; // "HH:MM"
  titulo: string;
  local: string | null;
  responsavel: string | null;
  fornecedorId: string | null;
  notas: string | null;
  modelo: string | null;
};

/** Antes disto, o horário é madrugada: vem depois da festa, não antes da manhã. */
export const VIRADA = "05:00";

const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const paraHora = (min: number) => {
  const m = ((min % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** Posição no dia, contando a madrugada depois da meia-noite como continuação da festa. */
export function posicaoNoDia(hhmm: string): number {
  const m = minutos(hhmm);
  return m < minutos(VIRADA) ? m + 1440 : m;
}

export function ordenarItens<T extends Pick<ItemCronograma, "horario" | "titulo">>(itens: T[]): T[] {
  return [...itens].sort((a, b) => posicaoNoDia(a.horario) - posicaoNoDia(b.horario) || a.titulo.localeCompare(b.titulo, "pt-BR"));
}

/** "16:00" → "16h", "16:30" → "16h30". */
export function rotuloHora(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

type ItemModelo = {
  chave: string;
  base: "cerimonia" | "festa";
  /** minutos a partir do horário da base (negativo = antes) */
  desvio: number;
  titulo: string;
  categoria?: CategoriaFornecedor;
  responsavel?: string;
};

/** O dia típico, relativo aos horários da cerimônia e da festa. Cada casal ajusta depois. */
export const MODELO: ItemModelo[] = [
  { chave: "foto_chegada", base: "cerimonia", desvio: -90, titulo: "Foto e vídeo chegam ao local da cerimônia", categoria: "foto_video" },
  { chave: "decoracao_cerimonia", base: "cerimonia", desvio: -60, titulo: "Decoração da cerimônia pronta", categoria: "decoracao" },
  { chave: "som_cerimonia", base: "cerimonia", desvio: -45, titulo: "Passagem de som da cerimônia", categoria: "musica" },
  { chave: "padrinhos_chegam", base: "cerimonia", desvio: -30, titulo: "Padrinhos e madrinhas chegam", responsavel: "Padrinhos" },
  { chave: "convidados_acomodados", base: "cerimonia", desvio: -15, titulo: "Convidados acomodados, música ambiente", categoria: "musica" },
  { chave: "cortejo_posicao", base: "cerimonia", desvio: -5, titulo: "Cortejo em posição", categoria: "assessoria" },
  { chave: "cerimonia_inicio", base: "cerimonia", desvio: 0, titulo: "Início da cerimônia", categoria: "cerimonia" },
  { chave: "cerimonia_fotos", base: "cerimonia", desvio: 45, titulo: "Saída dos noivos e fotos com a família", categoria: "foto_video" },
  { chave: "festa_recepcao", base: "festa", desvio: 0, titulo: "Recepção dos convidados", categoria: "buffet" },
  { chave: "entrada_noivos", base: "festa", desvio: 45, titulo: "Entrada dos noivos na festa", categoria: "musica" },
  { chave: "jantar", base: "festa", desvio: 75, titulo: "Jantar servido", categoria: "buffet" },
  { chave: "brinde_bolo", base: "festa", desvio: 150, titulo: "Brinde e corte do bolo", categoria: "buffet" },
  { chave: "primeira_danca", base: "festa", desvio: 165, titulo: "Primeira dança e abertura da pista", categoria: "musica" },
  { chave: "buque", base: "festa", desvio: 240, titulo: "Buquê", categoria: "assessoria" },
  { chave: "encerramento", base: "festa", desvio: 360, titulo: "Encerramento da festa", categoria: "local" },
];

/** Sem horário da festa, ela começa 1h depois da cerimônia; sem o da cerimônia, 1h antes da festa. */
export const INTERVALO_PADRAO = 60;

export type Contratado = { id: string; nome: string; categoria: CategoriaFornecedor };

/**
 * Itens do modelo para os horários do casamento. Cada item vai para o fornecedor contratado da categoria
 * (o primeiro, se houver mais de um); os da festa ficam no local do espaço contratado, se houver.
 * null quando não há horário nenhum.
 */
export function montarModelo(
  horarios: { cerimonia: string | null; festa: string | null },
  contratados: Contratado[],
): Omit<ItemCronograma, "id">[] | null {
  const c = horarios.cerimonia ? minutos(horarios.cerimonia) : horarios.festa ? minutos(horarios.festa) - INTERVALO_PADRAO : null;
  if (c === null) return null;
  const f = horarios.festa ? minutos(horarios.festa) : c + INTERVALO_PADRAO;
  const daCategoria = (cat?: CategoriaFornecedor) =>
    cat ? [...contratados].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).find((x) => x.categoria === cat) : undefined;
  const espaco = daCategoria("local");
  return MODELO.map((m) => ({
    horario: paraHora((m.base === "cerimonia" ? c : f) + m.desvio),
    titulo: m.titulo,
    local: m.base === "festa" && espaco ? espaco.nome : null,
    responsavel: m.responsavel ?? null,
    fornecedorId: daCategoria(m.categoria)?.id ?? null,
    notas: null,
    modelo: m.chave,
  }));
}

type Campos = { horario: string; titulo: string; local: string; responsavel: string; fornecedor: string; notas: string };

/** Valida o formulário de um item. O fornecedor (se vier) é conferido de novo no banco. */
export function lerItem(c: Campos): Omit<ItemCronograma, "id" | "modelo"> | { erro: string } {
  const horario = c.horario.slice(0, 5);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) return { erro: "Informe o horário." };
  const titulo = c.titulo.trim();
  if (!titulo) return { erro: "Diga o que acontece nesse horário." };
  if (titulo.length > 140) return { erro: "O título passou de 140 caracteres." };
  if (c.local.trim().length > 120) return { erro: "O local passou de 120 caracteres." };
  if (c.responsavel.trim().length > 80) return { erro: "O responsável passou de 80 caracteres." };
  if (c.notas.trim().length > 1000) return { erro: "As notas passaram de 1.000 caracteres." };
  return {
    horario,
    titulo,
    local: c.local.trim() || null,
    responsavel: c.responsavel.trim() || null,
    fornecedorId: c.fornecedor || null,
    notas: c.notas.trim() || null,
  };
}
