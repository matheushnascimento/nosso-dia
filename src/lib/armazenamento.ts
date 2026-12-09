import "server-only";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, head } from "@vercel/blob";
import { emTesteE2E } from "@/lib/env";

/**
 * Onde os arquivos ficam:
 * - "blob": store PRIVADO da Vercel Blob (produção; precisa de BLOB_READ_WRITE_TOKEN, criado ao ligar o store ao projeto);
 * - "local": pasta .dados/arquivos do projeto (desenvolvimento sem token). Nunca em produção.
 * Os arquivos nunca são servidos direto: só pela rota /api/arquivos/[id], que confere a sessão.
 */
export type Modo = "blob" | "local";

export function modoArmazenamento(): Modo | null {
  if (process.env.BLOB_READ_WRITE_TOKEN) return "blob";
  return process.env.NODE_ENV === "production" && !emTesteE2E() ? null : "local";
}

const PASTA_LOCAL = path.join(process.cwd(), ".dados", "arquivos");

/** Caminho local dentro da pasta, recusando qualquer coisa que tente sair dela. */
function caminhoLocal(caminho: string): string {
  const destino = path.resolve(PASTA_LOCAL, caminho);
  if (!destino.startsWith(PASTA_LOCAL + path.sep)) throw new Error("Caminho de arquivo inválido.");
  return destino;
}

export async function salvarLocal(caminho: string, conteudo: Uint8Array, mime: string): Promise<void> {
  const destino = caminhoLocal(caminho);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, conteudo);
  await writeFile(`${destino}.mime`, mime);
}

/** Tamanho e tipo do arquivo já enviado (null se não existe). */
export async function conferirArquivo(caminho: string): Promise<{ tamanho: number; mime: string } | null> {
  const modo = modoArmazenamento();
  if (modo === "blob") {
    try {
      const h = await head(caminho);
      return { tamanho: h.size, mime: h.contentType };
    } catch {
      return null;
    }
  }
  if (modo === "local") {
    try {
      const destino = caminhoLocal(caminho);
      const [s, mime] = await Promise.all([stat(destino), readFile(`${destino}.mime`, "utf8")]);
      return { tamanho: s.size, mime };
    } catch {
      return null;
    }
  }
  return null;
}

/** Conteúdo para a rota de download. */
export async function lerArquivo(caminho: string): Promise<{ corpo: ReadableStream<Uint8Array> | Uint8Array; mime: string } | null> {
  const modo = modoArmazenamento();
  if (modo === "blob") {
    const r = await get(caminho, { access: "private" });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    return { corpo: r.stream, mime: r.blob.contentType ?? "application/octet-stream" };
  }
  if (modo === "local") {
    try {
      const destino = caminhoLocal(caminho);
      const [corpo, mime] = await Promise.all([readFile(destino), readFile(`${destino}.mime`, "utf8")]);
      return { corpo: new Uint8Array(corpo), mime };
    } catch {
      return null;
    }
  }
  return null;
}

/** Apaga do armazenamento. Falha aqui não desfaz a exclusão no banco (fica só um arquivo órfão, inacessível). */
export async function apagarArquivos(caminhos: string[]): Promise<void> {
  if (!caminhos.length) return;
  const modo = modoArmazenamento();
  try {
    if (modo === "blob") await del(caminhos);
    else if (modo === "local") {
      for (const c of caminhos) {
        const destino = caminhoLocal(c);
        await rm(destino, { force: true });
        await rm(`${destino}.mime`, { force: true });
      }
    }
  } catch (e) {
    console.error("[nosso-dia] apagarArquivos:", e);
  }
}
