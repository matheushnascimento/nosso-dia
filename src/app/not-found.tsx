import type { Metadata } from "next";
import Link from "next/link";
import { BotaoLink, Cartao, Logo, Subtitulo } from "@/components/ui";

export const metadata: Metadata = { title: "Página não encontrada" };

/** 404 do app inteiro (rotas que não existem e notFound() de convites, fornecedores… que não são do casal). */
export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-4 py-16">
      <Link href="/" aria-label="Nosso Dia">
        <Logo />
      </Link>
      <Cartao className="w-full text-center">
        <Subtitulo>Página não encontrada</Subtitulo>
        <p className="mt-2 text-sm text-tinta-suave">
          O endereço pode ter mudado, ou o que vocês procuram foi excluído.
        </p>
        <BotaoLink href="/painel" className="mt-5">
          Ir para o painel
        </BotaoLink>
      </Cartao>
    </main>
  );
}
