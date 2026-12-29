/** Traduz erros do banco e do login em mensagens para o casal. */

const POR_HINT: Record<string, string> = {
  ja_tem_evento: "Você já participa de um casamento.",
  limite_parceiros: "Este casamento já tem os dois parceiros.",
  convite_invalido: "Este convite não é mais válido. Peça um novo link.",
  email_diferente:
    "Este convite foi enviado para outro e-mail. Entre com a conta do e-mail convidado.",
  pacote_automatico: "Este checklist faz parte de todo casamento e não pode ser removido.",
  pacote_inexistente: "Esse checklist não está disponível.",
  pacote_por_tag: "Este checklist entra pelas escolhas de estilo e formato.",
  tag_inexistente: "Essa opção de estilo ou formato não está disponível.",
  data_passada: "A data do casamento não pode estar no passado.",
  votos_vazios: "Escreva os votos antes de marcar como prontos.",
  votos_longos: "Os votos passaram do limite de 10.000 caracteres.",
  convite_de_outro_evento: "Esse convite não é deste casamento.",
};

/** Códigos de erro do Better Auth (APIError.body.code). */
const POR_CODIGO_AUTH: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha incorretos.",
  INVALID_EMAIL: "Informe um e-mail válido.",
  EMAIL_NOT_VERIFIED: "Confirme seu e-mail antes de entrar. Enviamos um novo link para a sua caixa de entrada.",
  PASSWORD_TOO_SHORT: "A senha precisa ter pelo menos 8 caracteres.",
  PASSWORD_TOO_LONG: "A senha é longa demais.",
  INVALID_TOKEN: "Este link expirou ou já foi usado. Peça um novo.",
  TOKEN_EXPIRED: "Este link expirou ou já foi usado. Peça um novo.",
  INVALID_ORIGIN: "Não foi possível confirmar de onde veio o pedido. Recarregue a página e tente de novo.",
};

/** Checks do banco com mensagem própria (postgres.js expõe o nome em `constraint_name`). */
const POR_CONSTRAINT: Record<string, string> = {
  fornecedores_contratado_com_valor: "Para marcar como contratado, informe o valor contratado.",
  fornecedores_categoria_check: "Escolha uma categoria da lista.",
  referencias_url_check: "Só aceitamos links que começam com http:// ou https://",
  musicas_link_check: "O link precisa começar com http:// ou https://",
  pessoas_idade_check: "A idade precisa estar entre 0 e 120.",
};

type ErroBanco = { message?: string; hint?: string | null; code?: string | null; constraint_name?: string | null };

/** Erros do Postgres (lançados pelo driver): regras de negócio vêm com `hint`. */
export function mensagemDeErro(e: unknown, padrao = "Algo deu errado. Tente de novo."): string {
  const erro = e as ErroBanco | null;
  if (!erro) return padrao;
  if (erro.hint && POR_HINT[erro.hint]) return POR_HINT[erro.hint];
  if (erro.constraint_name && POR_CONSTRAINT[erro.constraint_name]) return POR_CONSTRAINT[erro.constraint_name];
  if (erro.code === "23505") return "Já existe um registro igual.";
  if (erro.code === "42501") return "Você não tem permissão para isso.";
  console.error("[nosso-dia] erro do banco:", erro.code ?? "", erro.message ?? e);
  return padrao;
}

/** Estado padrão dos formulários com useActionState. */
export type EstadoForm = { erro?: string; ok?: string; campos?: Record<string, string> };
export const ESTADO_INICIAL: EstadoForm = {};

/**
 * O que foi digitado, para devolver junto com o erro: o React limpa o formulário depois da action, e o
 * componente usa estes valores como padrão para a pessoa não perder o que escreveu. Campos com vários
 * valores (checkboxes de mesmo nome) vêm separados por vírgula.
 */
export function camposDe(fd: FormData, nomes: string[]): Record<string, string> {
  return Object.fromEntries(nomes.map((n) => [n, fd.getAll(n).map(String).join(",")]));
}

/** Aceita só caminhos internos em ?next= (evita open redirect). */
export function destinoSeguro(next: string | null | undefined, padrao = "/painel"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return padrao;
  }
  return next;
}

/** Erros do Better Auth (lançados como APIError pelas chamadas `auth().api.*`). */
export function mensagemDeErroAuth(e: unknown, padrao = "Algo deu errado. Tente de novo."): string {
  const erro = e as { status?: string | number; statusCode?: number; body?: { code?: string } } | null;
  if (erro?.status === "TOO_MANY_REQUESTS" || erro?.statusCode === 429) {
    return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  }
  const codigo = erro?.body?.code;
  if (codigo && POR_CODIGO_AUTH[codigo]) return POR_CODIGO_AUTH[codigo];
  console.error("[nosso-dia] erro de autenticação:", e);
  return padrao;
}


/** O que as actions de um clique devolvem (FormAcao mostra o erro na tela). */
export type ResultadoAcao = { erro?: string };

/** Mensagem padrão de cada ação de um clique quando o banco não diz nada mais específico. */
const FALHA_PADRAO: Record<string, string> = {
  alternarTarefa: "Não foi possível marcar a tarefa.",
  excluirTarefa: "Não foi possível excluir a tarefa.",
  alternarSubitem: "Não foi possível marcar o item.",
  adicionarSubitem: "Não foi possível adicionar o item.",
  excluirSubitem: "Não foi possível remover o item.",
  cancelarConvite: "Não foi possível cancelar o convite.",
  excluirReferencia: "Não foi possível excluir a referência.",
  excluirMusica: "Não foi possível excluir a música.",
  moverMusica: "Não foi possível mudar a ordem.",
  excluirFornecedor: "Não foi possível excluir o fornecedor.",
  excluirArquivo: "Não foi possível excluir o arquivo.",
  alternarItemContrato: "Não foi possível marcar o item da revisão.",
  alternarParcela: "Não foi possível marcar a parcela.",
  definirLembretes: "Não foi possível salvar a preferência de lembretes.",
  excluirParcelas: "Não foi possível apagar as parcelas.",
  fecharComFornecedor: "Não foi possível fechar com este fornecedor.",
  excluirItemCronograma: "Não foi possível excluir o item do cronograma.",
  usarModeloCronograma: "Não foi possível montar o cronograma.",
  definirConfirmacao: "Não foi possível salvar a confirmação.",
  excluirConvite: "Não foi possível excluir o convite.",
  excluirPessoa: "Não foi possível excluir a pessoa.",
  definirTraje: "Não foi possível salvar a situação do traje.",
  moverEntrada: "Não foi possível mudar a ordem de entrada.",
  alternarJunto: "Não foi possível salvar.",
  salvarNota: "Não foi possível salvar a nota.",
  restaurarPadrao: "Não foi possível voltar aos padrões.",
};

/** Para o catch de uma ação de um clique: registra no log e devolve a mensagem para a tela. */
export function falha(acao: string, e: unknown): ResultadoAcao {
  console.error(`[nosso-dia] ${acao}:`, e);
  return { erro: mensagemDeErro(e, FALHA_PADRAO[acao]) };
}

/** Como semDerrubar, mas devolvendo a mensagem para a tela em vez de só registrar. */
export async function tentar(acao: string, fn: () => Promise<unknown>): Promise<ResultadoAcao> {
  try {
    await fn();
    return {};
  } catch (e) {
    return falha(acao, e);
  }
}
