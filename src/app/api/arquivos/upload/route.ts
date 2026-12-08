import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { caminhoPermitido, contextoDaRota } from "@/lib/arquivos-acesso";
import { LIMITE_ARQUIVO, MIMES_ACEITOS } from "@/lib/contrato";
import { modoArmazenamento } from "@/lib/armazenamento";

/**
 * Autoriza o navegador a enviar UM arquivo direto para a Vercel Blob (store privado), sem passar pela função
 * (que tem limite de 4,5 MB). Só para quem é do casal e só na pasta de um fornecedor do casamento.
 * O registro no banco é feito depois, pela action registrarArquivo, que confere o arquivo enviado.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (modoArmazenamento() !== "blob") return NextResponse.json({ error: "Envio indisponível." }, { status: 404 });
  const body = (await request.json()) as HandleUploadBody;
  try {
    const resposta = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (caminho, payload) => {
        const ctx = await contextoDaRota();
        if (!ctx) throw new Error("Entre na sua conta para enviar arquivos.");
        const { fornecedorId } = JSON.parse(payload ?? "{}") as { fornecedorId?: string };
        if (!fornecedorId || !(await caminhoPermitido(ctx, fornecedorId, caminho))) throw new Error("Fornecedor não encontrado.");
        return {
          allowedContentTypes: [...MIMES_ACEITOS],
          maximumSizeInBytes: LIMITE_ARQUIVO,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(resposta);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
