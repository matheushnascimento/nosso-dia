"use client";

import { upload } from "@vercel/blob/client";
import { useRef, useState, useTransition } from "react";
import { Aviso, Botao, Selecao } from "@/components/ui";
import { LIMITE_ARQUIVO, MIMES_ACEITOS, TIPOS_ARQUIVO, nomeParaCaminho, pastaDoFornecedor } from "@/lib/contrato";
import { registrarArquivo } from "./arquivos-actions";

/**
 * Envio de arquivo: em produção vai direto do navegador para a Vercel Blob (store privado), com autorização da
 * rota /api/arquivos/upload; em desenvolvimento sem token, para /api/arquivos/local. Depois, registra no banco.
 */
export function EnviarArquivo({
  eventoId,
  fornecedorId,
  modo,
  tipoPadrao,
}: {
  eventoId: string;
  fornecedorId: string;
  modo: "blob" | "local" | null;
  tipoPadrao: keyof typeof TIPOS_ARQUIVO;
}) {
  const entrada = useRef<HTMLInputElement>(null);
  const [tipo, setTipo] = useState<string>(tipoPadrao);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState<{ erro?: string; ok?: string }>({});
  const [, iniciar] = useTransition();

  if (!modo) {
    return <Aviso tipo="info">O armazenamento de arquivos ainda não foi configurado.</Aviso>;
  }

  async function enviar() {
    const arquivo = entrada.current?.files?.[0];
    setMensagem({});
    if (!arquivo) return setMensagem({ erro: "Escolha um arquivo." });
    if (arquivo.size > LIMITE_ARQUIVO) return setMensagem({ erro: "O arquivo passou de 20 MB." });
    if (!(MIMES_ACEITOS as readonly string[]).includes(arquivo.type)) return setMensagem({ erro: "Só PDF ou imagem (JPG, PNG, WebP, HEIC)." });
    const pedido = pastaDoFornecedor(eventoId, fornecedorId) + nomeParaCaminho(arquivo.name);
    setProgresso(0);
    try {
      let caminho: string;
      if (modo === "blob") {
        const r = await upload(pedido, arquivo, {
          access: "private",
          handleUploadUrl: "/api/arquivos/upload",
          clientPayload: JSON.stringify({ fornecedorId }),
          onUploadProgress: ({ percentage }) => setProgresso(Math.round(percentage)),
        });
        caminho = r.pathname;
      } else {
        const fd = new FormData();
        fd.append("arquivo", arquivo);
        fd.append("fornecedorId", fornecedorId);
        fd.append("caminho", pedido);
        const res = await fetch("/api/arquivos/local", { method: "POST", body: fd });
        const json = (await res.json()) as { pathname?: string; error?: string };
        if (!res.ok || !json.pathname) throw new Error(json.error ?? "Não foi possível enviar.");
        caminho = json.pathname;
      }
      setProgresso(100);
      iniciar(async () => {
        const r = await registrarArquivo({ fornecedorId, caminho, nome: arquivo.name, tipo });
        setMensagem(r);
        setProgresso(null);
        if (r.ok && entrada.current) entrada.current.value = "";
      });
    } catch (e) {
      setProgresso(null);
      setMensagem({ erro: (e as Error).message || "Não foi possível enviar." });
    }
  }

  const enviando = progresso !== null;
  return (
    <div className="flex flex-col gap-3">
      {mensagem.erro && <Aviso>{mensagem.erro}</Aviso>}
      {mensagem.ok && <Aviso tipo="ok">{mensagem.ok}</Aviso>}
      <input
        ref={entrada}
        type="file"
        accept={MIMES_ACEITOS.join(",")}
        aria-label="Arquivo"
        className="text-sm file:mr-3 file:rounded-full file:border file:border-linha file:bg-cartao file:px-4 file:py-2 file:text-sm hover:file:border-tinta/40"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Selecao value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo do arquivo" className="w-auto">
          {Object.entries(TIPOS_ARQUIVO).map(([v, { rotulo }]) => (
            <option key={v} value={v}>
              {rotulo}
            </option>
          ))}
        </Selecao>
        <Botao type="button" variante="secundario" onClick={enviar} disabled={enviando}>
          {enviando ? `Enviando… ${progresso}%` : "Anexar"}
        </Botao>
      </div>
      <p className="text-xs text-tinta-suave">PDF ou imagem, até 20 MB. Só vocês dois conseguem abrir.</p>
    </div>
  );
}
