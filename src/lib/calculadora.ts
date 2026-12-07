/**
 * Calculadora a partir da lista de convidados (pura; testes em calculadora.test.ts).
 * São regras práticas de mercado para estimar e comparar orçamentos, não substituem o fornecedor.
 */
import type { ConviteFamilia } from "./convidados";

export const PERFIS_BEBIDA = {
  leve: { rotulo: "Leve", fator: 0.7 },
  moderado: { rotulo: "Moderado", fator: 1 },
  animado: { rotulo: "Animado", fator: 1.3 },
} as const;
export type PerfilBebida = keyof typeof PERFIS_BEBIDA;

export function ehPerfilBebida(v: string): v is PerfilBebida {
  return Object.hasOwn(PERFIS_BEBIDA, v);
}

export const LEMBRANCINHA_POR = {
  pessoa: { rotulo: "Por pessoa (adultos e crianças)" },
  convite: { rotulo: "Uma por convite (família)" },
} as const;
export type LembrancinhaPor = keyof typeof LEMBRANCINHA_POR;

export function ehLembrancinhaPor(v: string): v is LembrancinhaPor {
  return Object.hasOwn(LEMBRANCINHA_POR, v);
}

export type Parametros = {
  pendentesPct: number;
  pessoasPorMesa: number;
  horasFesta: number;
  bebemAlcoolPct: number;
  perfilBebida: PerfilBebida;
  docesPorPessoa: number;
  lembrancinhaPor: LembrancinhaPor;
  lembrancinhaMargemPct: number;
  convidadosPorGarcom: number;
};

/** Os mesmos padrões das colunas de `calculadora_parametros`. */
export const PADRAO: Parametros = {
  pendentesPct: 80,
  pessoasPorMesa: 10,
  horasFesta: 5,
  bebemAlcoolPct: 70,
  perfilBebida: "moderado",
  docesPorPessoa: 4,
  lembrancinhaPor: "pessoa",
  lembrancinhaMargemPct: 5,
  convidadosPorGarcom: 15,
};

/** Limites de cada parâmetro (os mesmos checks do banco). */
export const LIMITES: Record<Exclude<keyof Parametros, "perfilBebida" | "lembrancinhaPor">, [number, number]> = {
  pendentesPct: [0, 100],
  pessoasPorMesa: [2, 20],
  horasFesta: [1, 14],
  bebemAlcoolPct: [0, 100],
  docesPorPessoa: [0, 20],
  lembrancinhaMargemPct: [0, 50],
  convidadosPorGarcom: [5, 40],
};

/**
 * Consumo por pessoa numa festa de 5 horas, perfil moderado. A cerveja é por adulto que bebe álcool;
 * o resto é por convidado que come e bebe (adultos e crianças; bebês ficam de fora).
 */
const POR_PESSOA = {
  cervejaLitros: 2, // por adulto que bebe
  refrigeranteSucoLitros: 0.6,
  aguaLitros: 0.5,
  geloKg: 1,
  boloKg: 0.1, // uma fatia de ~100 g
};
const TACAS_POR_ESPUMANTE = 6; // garrafa de 750 ml, uma taça por adulto no brinde
const HORAS_BASE = 5;

export type Base = {
  adultos: number;
  criancas: number;
  bebes: number;
  /** adultos + crianças: quem senta, come e bebe */
  pessoas: number;
  confirmados: number;
  pendentesConsiderados: number;
  /** convites com alguém na conta: os que têm confirmado + a mesma parte dos que só têm pendentes */
  convites: number;
};

/** Confirmados contam inteiros; dos pendentes, só a porcentagem escolhida. Quem não vai fica de fora. */
export function base(convites: ConviteFamilia[], pendentesPct: number): Base {
  const conta = { adulto: [0, 0], crianca: [0, 0], bebe: [0, 0] } as Record<string, [number, number]>;
  let convitesConfirmados = 0;
  let convitesSoPendentes = 0;
  for (const c of convites) {
    for (const p of c.pessoas) {
      if (p.confirmacao === "confirmado") conta[p.faixa][0]++;
      else if (p.confirmacao === "pendente") conta[p.faixa][1]++;
    }
    if (c.pessoas.some((p) => p.confirmacao === "confirmado")) convitesConfirmados++;
    else if (c.pessoas.some((p) => p.confirmacao === "pendente")) convitesSoPendentes++;
  }
  const f = pendentesPct / 100;
  // arredonda cada faixa para cima: melhor sobrar um lugar do que faltar
  const total = (faixa: string) => conta[faixa][0] + Math.ceil(conta[faixa][1] * f);
  const adultos = total("adulto");
  const criancas = total("crianca");
  const bebes = total("bebe");
  const confirmados = conta.adulto[0] + conta.crianca[0] + conta.bebe[0];
  return {
    adultos,
    criancas,
    bebes,
    pessoas: adultos + criancas,
    confirmados,
    pendentesConsiderados: adultos + criancas + bebes - confirmados,
    convites: convitesConfirmados + Math.ceil(convitesSoPendentes * f),
  };
}

export type Resultado = {
  mesas: number;
  cadeiras: number;
  cadeirinhas: number;
  cervejaLitros: number;
  refrigeranteSucoLitros: number;
  aguaLitros: number;
  espumanteGarrafas: number;
  geloKg: number;
  boloKg: number;
  doces: number;
  bemCasados: number;
  lembrancinhas: number;
  garcons: number;
};

const meio = (n: number) => Math.ceil(n * 2) / 2; // arredonda para cima de 0,5 em 0,5
const inteiro = (n: number) => Math.max(0, Math.ceil(n - 1e-9)); // a folga evita 10,0000001 virar 11

export function calcular(b: Base, p: Parametros): Resultado {
  const horas = p.horasFesta / HORAS_BASE;
  const bebem = b.adultos * (p.bebemAlcoolPct / 100);
  const fator = PERFIS_BEBIDA[p.perfilBebida].fator;
  const vazio = b.pessoas === 0;
  return {
    // os noivos têm mesa própria: não entram na conta das mesas, mas as duas cadeiras sim
    mesas: inteiro(b.pessoas / p.pessoasPorMesa),
    cadeiras: vazio ? 0 : b.pessoas + 2,
    cadeirinhas: b.bebes,
    cervejaLitros: inteiro(bebem * POR_PESSOA.cervejaLitros * horas * fator),
    refrigeranteSucoLitros: inteiro(b.pessoas * POR_PESSOA.refrigeranteSucoLitros * horas),
    aguaLitros: inteiro(b.pessoas * POR_PESSOA.aguaLitros * horas),
    espumanteGarrafas: inteiro(b.adultos / TACAS_POR_ESPUMANTE),
    geloKg: inteiro(b.pessoas * POR_PESSOA.geloKg * horas),
    boloKg: meio(b.pessoas * POR_PESSOA.boloKg),
    doces: b.pessoas * p.docesPorPessoa,
    bemCasados: b.pessoas,
    lembrancinhas: inteiro((p.lembrancinhaPor === "convite" ? b.convites : b.pessoas) * (1 + p.lembrancinhaMargemPct / 100)),
    garcons: inteiro(b.pessoas / p.convidadosPorGarcom),
  };
}

/** Itens para mostrar, agrupados. A página de cada fornecedor mostra só o seu grupo. */
export const ITENS = {
  espaco: [
    { chave: "mesas", rotulo: "Mesas de convidados", unidade: "", dica: "Fora a mesa dos noivos." },
    { chave: "cadeiras", rotulo: "Cadeiras", unidade: "", dica: "Inclui as dos noivos." },
    { chave: "cadeirinhas", rotulo: "Cadeirões de bebê", unidade: "", dica: "Se os pais quiserem; confirmem com eles." },
  ],
  bebidas: [
    { chave: "cervejaLitros", rotulo: "Cerveja", unidade: "L", dica: "Só para quem bebe álcool." },
    { chave: "refrigeranteSucoLitros", rotulo: "Refrigerante e suco", unidade: "L", dica: null },
    { chave: "aguaLitros", rotulo: "Água", unidade: "L", dica: null },
    { chave: "espumanteGarrafas", rotulo: "Espumante para o brinde", unidade: "garrafas", dica: "Uma taça por adulto." },
    { chave: "geloKg", rotulo: "Gelo", unidade: "kg", dica: "Em dia quente, aumentem." },
  ],
  buffet: [
    { chave: "boloKg", rotulo: "Bolo", unidade: "kg", dica: "Uma fatia de ~100 g por convidado." },
    { chave: "doces", rotulo: "Doces", unidade: "", dica: null },
    { chave: "bemCasados", rotulo: "Bem-casados", unidade: "", dica: "Um por convidado." },
    { chave: "garcons", rotulo: "Garçons", unidade: "", dica: "Serviço à francesa pede mais." },
  ],
  lembrancinhas: [
    { chave: "lembrancinhas", rotulo: "Lembrancinhas", unidade: "", dica: null },
  ],
} as const satisfies Record<string, readonly { chave: keyof Resultado; rotulo: string; unidade: string; dica: string | null }[]>;

export type GrupoItens = keyof typeof ITENS;

/** Grupo da calculadora para cada categoria de fornecedor (as que não têm, não mostram nada). */
export const GRUPO_POR_CATEGORIA: Partial<Record<string, GrupoItens>> = {
  local: "espaco",
  buffet: "buffet",
  bebidas: "bebidas",
};

export function formatarQuantidade(n: number, unidade: string): string {
  const numero = n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return unidade ? `${numero} ${unidade}` : numero;
}

// ----------------------------------------------------------------------------- serviços extras (#51)

/** Uma regra comum de espaço kids: um recreador para cada 8 crianças. */
export const CRIANCAS_POR_RECREADOR = 8;

export type Extras = {
  /** crianças e bebês na conta (com a mesma parte dos pendentes) */
  kids: number;
  recreadores: number;
  /** marcados em cada convidado; quem não vai fica de fora */
  transporte: number;
  transporteConfirmados: number;
  hospedagem: number;
  hospedagemConfirmados: number;
  /** convites com alguém que precisa de hospedagem: uma ideia de quantos quartos */
  hospedagemConvites: number;
};

export function extras(convites: ConviteFamilia[], b: Base): Extras {
  const kids = b.criancas + b.bebes;
  const r: Extras = {
    kids,
    recreadores: Math.ceil(kids / CRIANCAS_POR_RECREADOR),
    transporte: 0, transporteConfirmados: 0, hospedagem: 0, hospedagemConfirmados: 0, hospedagemConvites: 0,
  };
  for (const c of convites) {
    let conviteHospeda = false;
    for (const p of c.pessoas) {
      if (p.confirmacao === "recusado") continue;
      const confirmado = p.confirmacao === "confirmado";
      if (p.precisaTransporte) {
        r.transporte++;
        if (confirmado) r.transporteConfirmados++;
      }
      if (p.precisaHospedagem) {
        r.hospedagem++;
        if (confirmado) r.hospedagemConfirmados++;
        conviteHospeda = true;
      }
    }
    if (conviteHospeda) r.hospedagemConvites++;
  }
  return r;
}
