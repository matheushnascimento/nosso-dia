import "server-only";
import { getContexto, getSessao, type ContextoComEvento } from "@/lib/dal";
import { obterFornecedor } from "@/lib/fornecedores";
import { pastaDoFornecedor } from "@/lib/contrato";
import { ehUuid } from "@/lib/validacao";

/** Para as rotas de arquivo: contexto do casal sem redirecionar (rota responde 401 em vez de mandar para o login). */
export async function contextoDaRota(): Promise<ContextoComEvento | null> {
  if (!(await getSessao())) return null;
  const ctx = await getContexto();
  return ctx.evento ? (ctx as ContextoComEvento) : null;
}

/** eventos/<uuid>/fornecedores/<uuid>/<nome>, com o nome já limpo (nomeParaCaminho) e o sufixo aleatório da Blob. */
const CAMINHO = /^eventos\/[0-9a-f-]{36}\/fornecedores\/[0-9a-f-]{36}\/[a-z0-9][a-z0-9.-]{0,120}$/i; // o sufixo da Blob tem maiúsculas

/** O caminho é da pasta de um fornecedor deste casamento (que o usuário enxerga, pelo RLS). */
export async function caminhoPermitido(ctx: ContextoComEvento, fornecedorId: string, caminho: string): Promise<boolean> {
  if (!ehUuid(fornecedorId) || !CAMINHO.test(caminho) || caminho.includes("..")) return false;
  if (!caminho.startsWith(pastaDoFornecedor(ctx.evento.id, fornecedorId))) return false;
  return (await obterFornecedor(ctx, fornecedorId)) !== null;
}
