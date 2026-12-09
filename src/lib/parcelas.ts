/**
 * Parcelas de um fornecedor (#63): divisão do valor contratado e situação de cada parcela.
 * Sem acesso ao banco: o que lê e grava fica em parcelas-dados.ts e nas actions do fornecedor.
 */
import { diasEntre } from "@/lib/datas";

/** Máximo de vezes (fora a entrada). */
export const MAX_VEZES = 60;
/** "Vence logo": até tantos dias antes do vencimento. */
export const DIAS_AVISO = 7;

export type ParcelaNova = { numero: number; valor: number; vencimento: string };

export type Parcela = {
  id: string;
  fornecedorId: string;
  numero: number;
  valor: number;
  vencimento: string;
  pagaEm: string | null;
};

export type PlanoParcelas = {
  /** Valor contratado, em centavos. */
  total: number;
  /** Entrada, em centavos (0 = sem entrada). */
  entrada: number;
  /** Vencimento da entrada (YYYY-MM-DD). */
  vencimentoEntrada: string;
  /** Quantas vezes para o restante (0 só se a entrada for o valor todo). */
  vezes: number;
  /** Vencimento da primeira das vezes; as outras caem no mesmo dia dos meses seguintes. */
  primeiroVencimento: string;
};

/**
 * Entrada + N vezes iguais, somando exatamente o total: os centavos que sobram da divisão vão na última.
 * Devolve a lista de parcelas ou a mensagem de erro para o casal.
 */
export function dividirParcelas(p: PlanoParcelas): ParcelaNova[] | { erro: string } {
  if (!Number.isInteger(p.total) || p.total <= 0) return { erro: "Informem o valor contratado do fornecedor antes de gerar as parcelas." };
  if (!Number.isInteger(p.entrada) || p.entrada < 0) return { erro: "A entrada precisa ser um valor positivo." };
  if (p.entrada > p.total) return { erro: "A entrada não pode passar do valor contratado." };
  if (!Number.isInteger(p.vezes) || p.vezes < 0 || p.vezes > MAX_VEZES) return { erro: `Use de 1 a ${MAX_VEZES} vezes.` };

  const resto = p.total - p.entrada;
  if (resto > 0 && p.vezes === 0) return { erro: "Informem em quantas vezes fica o restante." };
  if (resto === 0 && p.vezes > 0) return { erro: "A entrada já é o valor todo: deixem as vezes em 0." };
  if (resto > 0 && resto < p.vezes) return { erro: "Vezes demais para esse valor." };
  if (p.entrada > 0 && !ehData(p.vencimentoEntrada)) return { erro: "Informem o vencimento da entrada." };
  if (resto > 0 && !ehData(p.primeiroVencimento)) return { erro: "Informem o vencimento da primeira parcela." };

  const parcelas: ParcelaNova[] = [];
  if (p.entrada > 0) parcelas.push({ numero: 0, valor: p.entrada, vencimento: p.vencimentoEntrada });
  if (resto > 0) {
    const base = Math.floor(resto / p.vezes);
    for (let i = 1; i <= p.vezes; i++) {
      const valor = i === p.vezes ? resto - base * (p.vezes - 1) : base;
      parcelas.push({ numero: i, valor, vencimento: somarMeses(p.primeiroVencimento, i - 1) });
    }
  }
  return parcelas;
}

/**
 * Soma meses mantendo o dia; se o mês não tem esse dia, cai no último (31/01 + 1 mês = 28/02 ou 29/02).
 * Sempre a partir da data original: 31/01 + 2 meses = 31/03 (não 28/03).
 */
export function somarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const total = a * 12 + (m - 1) + meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

function ehData(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export type SituacaoParcela = "paga" | "atrasada" | "vence_logo" | "a_vencer";

export function situacaoParcela(p: Pick<Parcela, "vencimento" | "pagaEm">, hoje: string): SituacaoParcela {
  if (p.pagaEm) return "paga";
  const dias = diasEntre(hoje, p.vencimento);
  if (dias < 0) return "atrasada";
  if (dias <= DIAS_AVISO) return "vence_logo";
  return "a_vencer";
}

export const SITUACAO_PARCELA: Record<SituacaoParcela, { rotulo: string; tom: "salvia" | "alerta" | "rose" | "neutro" }> = {
  paga: { rotulo: "paga", tom: "salvia" },
  atrasada: { rotulo: "atrasada", tom: "alerta" },
  vence_logo: { rotulo: "vence logo", tom: "rose" },
  a_vencer: { rotulo: "a vencer", tom: "neutro" },
};

export type ResumoParcelas = { total: number; pago: number; aPagar: number; atrasado: number; quantidade: number; pagas: number };

export function resumirParcelas(parcelas: Pick<Parcela, "valor" | "vencimento" | "pagaEm">[], hoje: string): ResumoParcelas {
  const r: ResumoParcelas = { total: 0, pago: 0, aPagar: 0, atrasado: 0, quantidade: parcelas.length, pagas: 0 };
  for (const p of parcelas) {
    r.total += p.valor;
    if (p.pagaEm) {
      r.pago += p.valor;
      r.pagas++;
    } else {
      r.aPagar += p.valor;
      if (situacaoParcela(p, hoje) === "atrasada") r.atrasado += p.valor;
    }
  }
  return r;
}

/** "Entrada" ou "2/10". */
export function rotuloParcela(numero: number, vezes: number): string {
  return numero === 0 ? "Entrada" : `${numero}/${vezes}`;
}
