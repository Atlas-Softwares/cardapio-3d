// Estado vazio da busca (Figma: tela "8 · Busca sem resultado").
import { Search } from "lucide-react";
import { useIdioma } from "@/features/idiomas/view-models/contexto-idioma";

/** Props do estado vazio. */
type BuscaSemResultadoProps = {
  /** Há pelo menos uma dieta selecionada. */
  comDietas?: boolean;
  /** Texto buscado, como o cliente digitou (sem espaços nas pontas). Vazio = só o filtro "Em 3D". */
  busca: string;
  /** Limpa busca e filtro e volta ao cardápio completo. */
  aoVerTudo: () => void;
};

/**
 * Ícone, título com o termo buscado, uma dica e a saída "Ver cardápio completo".
 * DECISÃO: sem texto na busca (só o filtro "Em 3D" ligado), o título vira
 * "Nenhum prato em 3D" e a dica não fala de escrita. Com busca e dietas ao mesmo tempo,
 * o título cita as duas causas (O3 do roteiro 5): "Nenhum prato com “suco” nas dietas selecionadas".
 */
export function BuscaSemResultado({ busca, comDietas = false, aoVerTudo }: BuscaSemResultadoProps) {
  const { t } = useIdioma();
  const titulo = comDietas
    ? busca ? t.cardapio.nenhumComBuscaEDietas(busca) : t.cardapio.nenhumParaDietas
    : busca ? t.cardapio.nenhumComBusca(busca) : t.cardapio.nenhumEm3d;
  const dica = comDietas
    ? busca ? t.cardapio.dicaBuscaEDietas : t.cardapio.dicaDietas
    : busca ? t.cardapio.dicaBusca : t.cardapio.dicaCompleto;
  return (
    <div className="flex flex-col items-center gap-3 px-4 pt-12 pb-4 text-center">
      <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-marca-superficie-2">
        <Search className="size-7 text-marca-texto-suave" />
      </span>
      <h2 className="text-lg leading-6 font-semibold tracking-[-0.2px]">
        {titulo}
      </h2>
      <p className="text-base leading-6 text-marca-texto-suave">
        {dica}
      </p>
      <button
        type="button"
        onClick={aoVerTudo}
        className="inline-flex min-h-toque cursor-pointer items-center justify-center rounded-full border-[1.5px] border-marca-borda-campo bg-marca-superficie px-5 text-base leading-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca-foco"
      >
        {t.cardapio.verCompleto}
      </button>
    </div>
  );
}
