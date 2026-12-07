/** Checklist de cláusulas do contrato (puro; testes em contrato.test.ts). As chaves vão para `contrato_revisao.item`. */
import type { CategoriaFornecedor } from "./rotulos";

export type ItemContrato = { item: string; rotulo: string; dica?: string };

/** Valem para qualquer fornecedor. */
const COMUNS: ItemContrato[] = [
  { item: "partes_data", rotulo: "Nomes, CPF ou CNPJ e a data do casamento certos" },
  { item: "servico", rotulo: "O que está incluso, item por item", dica: "O que não está escrito costuma ser cobrado à parte." },
  { item: "horarios", rotulo: "Horários de chegada, início e fim" },
  { item: "valor_pagamento", rotulo: "Valor total, parcelas e datas de pagamento" },
  { item: "reajuste", rotulo: "Se há reajuste até a data, e por qual índice" },
  { item: "multa", rotulo: "Multa por cancelamento, dos dois lados" },
  { item: "remarcacao", rotulo: "Regra para remarcar a data" },
  { item: "imprevistos", rotulo: "O que acontece se o fornecedor não puder ir", dica: "Substituto de mesmo nível ou devolução do valor." },
  { item: "assinatura", rotulo: "Assinado pelos dois lados, com uma cópia para vocês" },
];

const POR_CATEGORIA: Partial<Record<CategoriaFornecedor, ItemContrato[]>> = {
  local: [
    { item: "local_capacidade", rotulo: "Capacidade e áreas reservadas para vocês" },
    { item: "local_hora_extra", rotulo: "Horário limite e valor da hora extra" },
    { item: "local_exclusividade", rotulo: "Fornecedores exclusivos ou taxa para os de fora" },
    { item: "local_plano_b", rotulo: "Plano B para chuva" },
  ],
  buffet: [
    { item: "buf_minimo", rotulo: "Número mínimo de convidados e prazo do número final" },
    { item: "buf_cardapio", rotulo: "Cardápio fechado e opções para restrições" },
    { item: "buf_equipe", rotulo: "Número de garçons e de horas de serviço" },
  ],
  bebidas: [
    { item: "beb_modelo", rotulo: "Consignado ou por pessoa, com o que conta como consumido" },
    { item: "beb_gelo", rotulo: "Gelo, copos e bartenders inclusos" },
  ],
  foto_video: [
    { item: "fv_horas", rotulo: "Horas de cobertura e o valor da hora extra" },
    { item: "fv_entrega", rotulo: "Prazo de entrega das fotos e do vídeo" },
    { item: "fv_uso_imagem", rotulo: "Direito de uso das imagens (portfólio, redes)" },
  ],
  musica: [
    { item: "mus_horas", rotulo: "Horas de música, intervalos e hora extra" },
    { item: "mus_equipamento", rotulo: "Som e luz inclusos e o que o espaço precisa ter" },
  ],
  decoracao: [
    { item: "dec_montagem", rotulo: "Horário de montagem e de desmontagem" },
    { item: "dec_flores", rotulo: "Substituição de flores fora de época" },
  ],
  assessoria: [
    { item: "ass_reunioes", rotulo: "Quantas reuniões e quantos assistentes no dia" },
  ],
  trajes: [
    { item: "tra_provas", rotulo: "Número de provas e prazo dos ajustes" },
    { item: "tra_devolucao", rotulo: "Se alugado: data de devolução e multa por dano" },
  ],
};

export function itensDoContrato(categoria: CategoriaFornecedor): ItemContrato[] {
  return [...COMUNS, ...(POR_CATEGORIA[categoria] ?? [])];
}

export function ehItemDoContrato(categoria: CategoriaFornecedor, item: string): boolean {
  return itensDoContrato(categoria).some((i) => i.item === item);
}

/** Quantos itens da categoria estão marcados (itens de outra categoria, se ela mudou, não contam). */
export function progressoRevisao(categoria: CategoriaFornecedor, marcados: string[]): { feitos: number; total: number; completo: boolean } {
  const itens = itensDoContrato(categoria);
  const feitos = itens.filter((i) => marcados.includes(i.item)).length;
  return { feitos, total: itens.length, completo: feitos === itens.length };
}

// ----------------------------------------------------------------------------- arquivos

export const TIPOS_ARQUIVO = {
  contrato: { rotulo: "Contrato" },
  proposta: { rotulo: "Proposta" },
  outro: { rotulo: "Outro" },
} as const;
export type TipoArquivo = keyof typeof TIPOS_ARQUIVO;

export function ehTipoArquivo(v: string): v is TipoArquivo {
  return Object.hasOwn(TIPOS_ARQUIVO, v);
}

/** Os mesmos do check de `arquivos.mime`. */
export const MIMES_ACEITOS = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/heic"] as const;
export const LIMITE_ARQUIVO = 20 * 1024 * 1024;

/** Pasta dos arquivos de um fornecedor; o banco confere que o caminho começa por ela. */
export function pastaDoFornecedor(eventoId: string, fornecedorId: string): string {
  return `eventos/${eventoId}/fornecedores/${fornecedorId}/`;
}

/** Nome de arquivo seguro para o caminho: sem acento, minúsculas, só letras, números, ponto e hífen. */
export function nomeParaCaminho(nome: string): string {
  const limpar = (t: string) =>
    t
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  // só é extensão se depois do último ponto vierem de 1 a 8 letras ou números
  const ponto = /\.[a-z0-9]{1,8}$/i.test(nome) ? nome.lastIndexOf(".") : -1;
  const base = limpar(ponto > 0 ? nome.slice(0, ponto) : nome).slice(0, 60).replace(/-+$/, "") || "arquivo";
  const ext = ponto > 0 ? nome.slice(ponto + 1).toLowerCase() : "";
  return ext ? `${base}.${ext}` : base;
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
}
