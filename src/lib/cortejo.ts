/** Cortejo: papéis que entram, situação do traje e ordem de entrada (puro; testes em cortejo.test.ts). */
import { PAPEIS, type Papel } from "./convidados";

/** Papéis que entram no cortejo (testemunha do civil fica de fora). Batem com o check de `cortejo_orientacoes`. */
export const PAPEIS_CORTEJO = ["padrinho", "madrinha", "daminha", "pajem"] as const satisfies readonly Papel[];
export type PapelCortejo = (typeof PAPEIS_CORTEJO)[number];

export function ehPapelCortejo(v: string): v is PapelCortejo {
  return (PAPEIS_CORTEJO as readonly string[]).includes(v);
}

export const SITUACOES_TRAJE = {
  pendente: { rotulo: "Falta avisar", tom: "neutro" },
  avisada: { rotulo: "Avisada", tom: "rose" },
  providenciou: { rotulo: "Providenciou", tom: "rose" },
  provou: { rotulo: "Provou", tom: "salvia" },
} as const;
export type SituacaoTraje = keyof typeof SITUACOES_TRAJE;

export function ehSituacaoTraje(v: string): v is SituacaoTraje {
  return Object.hasOwn(SITUACOES_TRAJE, v);
}

export type MembroCortejo = {
  pessoaId: string;
  nome: string;
  papel: PapelCortejo;
  traje: SituacaoTraje;
  ordem: number | null;
  juntoAnterior: boolean;
  nota: string | null;
  recusou: boolean;
};

/** Ordem de entrada: posição escolhida; quem não tem posição vai para o fim, na ordem em que entrou na lista. */
export function ordenar(membros: MembroCortejo[]): MembroCortejo[] {
  return membros
    .map((m, i) => ({ m, i }))
    .sort((a, b) => (a.m.ordem ?? Infinity) - (b.m.ordem ?? Infinity) || a.i - b.i)
    .map(({ m }) => m);
}

/** Agrupa quem entra junto com o anterior. A primeira pessoa sempre abre uma entrada. */
export function entradas(ordenados: MembroCortejo[]): MembroCortejo[][] {
  const grupos: MembroCortejo[][] = [];
  for (const m of ordenados) {
    const ultimo = grupos.at(-1);
    if (m.juntoAnterior && ultimo) ultimo.push(m);
    else grupos.push([m]);
  }
  return grupos;
}

/** "Gil", "Gil e Rita", "Gil, Rita e Lia". */
export function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}

/** Rótulo dos papéis de uma entrada: "padrinho e madrinha", "daminhas". */
export function papeisDaEntrada(grupo: MembroCortejo[]): string {
  const papeis = [...new Set(grupo.map((m) => m.papel))];
  if (papeis.length === 1) {
    const p = PAPEIS[papeis[0]];
    return (grupo.length > 1 ? p.plural : p.rotulo).toLowerCase();
  }
  return juntarNomes(papeis.map((p) => PAPEIS[p].rotulo.toLowerCase()));
}

/** Quantos de cada situação, para o resumo do papel. */
export function resumoTrajes(membros: MembroCortejo[]): Record<SituacaoTraje, number> {
  const r = { pendente: 0, avisada: 0, providenciou: 0, provou: 0 };
  for (const m of membros) r[m.traje]++;
  return r;
}
