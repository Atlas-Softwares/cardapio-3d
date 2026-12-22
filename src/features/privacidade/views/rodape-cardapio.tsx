// Rodapé das páginas do restaurante (cardápio e produto) com o link de privacidade.
import Link from "next/link";

/**
 * Rodapé discreto, depois do conteúdo.
 * DECISÃO: texto só em português, como o resto do MVP (idiomas extras desligados).
 */
export function RodapeCardapio() {
  return (
    <footer className="mx-auto max-w-3xl border-t border-marca-borda px-4 py-6 text-center">
      <Link
        href="/privacidade"
        className="inline-flex min-h-toque-principal items-center text-sm leading-5 text-marca-texto-suave underline underline-offset-4 hover:text-marca-texto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
      >
        Privacidade e uso de dados
      </Link>
    </footer>
  );
}
