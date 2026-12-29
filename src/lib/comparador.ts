/**
 * Comparador de propostas (#65): fornecedores da mesma categoria lado a lado.
 * Puro (sem servidor): a página monta a tabela com isto e os testes conferem as regras.
 */
import { camposDa, formatarDetalhe } from "./campos-fornecedor";
import type { StatusFornecedor } from "./rotulos";

type ParaComparar = {
  id: string;
  nome: string;
  status: StatusFornecedor;
  valorOrcado: number | null;
  detalhes: Record<string, unknown>;
};

/** Uma linha por campo da categoria, com o texto de cada fornecedor (na ordem dada). Some a linha que ninguém preencheu. */
export function linhasDeCampos(categoria: string, fornecedores: ParaComparar[]): { rotulo: string; valores: (string | null)[] }[] {
  return camposDa(categoria)
    .map((c) => ({ rotulo: c.rotulo, valores: fornecedores.map((f) => formatarDetalhe(c, f.detalhes[c.chave])) }))
    .filter((l) => l.valores.some((v) => v !== null));
}

/** Quem tem o menor valor orçado. Só destaca quando há ao menos dois valores para comparar. */
export function menorOrcado(fornecedores: ParaComparar[]): Set<string> {
  const comValor = fornecedores.filter((f): f is ParaComparar & { valorOrcado: number } => f.valorOrcado !== null);
  if (comValor.length < 2) return new Set();
  const menor = Math.min(...comValor.map((f) => f.valorOrcado));
  if (comValor.every((f) => f.valorOrcado === menor)) return new Set();
  return new Set(comValor.filter((f) => f.valorOrcado === menor).map((f) => f.id));
}

/**
 * Ao fechar com um fornecedor, quem da categoria passa a descartado: os outros ainda em negociação.
 * Quem já está contratado fica como está (há categorias com mais de um contrato, como trajes e beleza),
 * e quem já foi descartado não muda.
 */
export function aDescartar<T extends Pick<ParaComparar, "id" | "status">>(fornecedores: T[], escolhido: string): T[] {
  return fornecedores.filter((f) => f.id !== escolhido && f.status !== "contratado" && f.status !== "descartado");
}
