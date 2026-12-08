import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { caminhoPermitido, contextoDaRota } from "@/lib/arquivos-acesso";
import { LIMITE_ARQUIVO, MIMES_ACEITOS } from "@/lib/contrato";
import { modoArmazenamento, salvarLocal } from "@/lib/armazenamento";

/** Só em desenvolvimento sem token da Blob: recebe o arquivo e guarda em .dados/arquivos. */
export async function POST(request: Request): Promise<NextResponse> {
  if (modoArmazenamento() !== "local") return NextResponse.json({ error: "Envio indisponível." }, { status: 404 });
  const ctx = await contextoDaRota();
  if (!ctx) return NextResponse.json({ error: "Entre na sua conta para enviar arquivos." }, { status: 401 });
  const fd = await request.formData();
  const arquivo = fd.get("arquivo");
  const fornecedorId = String(fd.get("fornecedorId") ?? "");
  const pedido = String(fd.get("caminho") ?? "");
  if (!(arquivo instanceof File)) return NextResponse.json({ error: "Escolha um arquivo." }, { status: 400 });
  if (arquivo.size > LIMITE_ARQUIVO) return NextResponse.json({ error: "O arquivo passou de 20 MB." }, { status: 400 });
  if (!(MIMES_ACEITOS as readonly string[]).includes(arquivo.type)) {
    return NextResponse.json({ error: "Só PDF ou imagem." }, { status: 400 });
  }
  // como a Blob: sufixo aleatório antes da extensão
  const ponto = pedido.lastIndexOf(".");
  const sufixo = `-${randomBytes(6).toString("hex")}`;
  const caminho = ponto > pedido.lastIndexOf("/") ? `${pedido.slice(0, ponto)}${sufixo}${pedido.slice(ponto)}` : `${pedido}${sufixo}`;
  if (!(await caminhoPermitido(ctx, fornecedorId, caminho))) return NextResponse.json({ error: "Fornecedor não encontrado." }, { status: 400 });
  await salvarLocal(caminho, new Uint8Array(await arquivo.arrayBuffer()), arquivo.type);
  return NextResponse.json({ pathname: caminho });
}
