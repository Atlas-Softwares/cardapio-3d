// Página imprimível com o QR do cardápio para as mesas do restaurante.
import Link from "next/link";
import { classesPainel as css, temaPainel } from "@/features/admin/views/classes-painel";
import { COPIAS_POR_FOLHA, type CopiasPorFolha } from "../models/qr-mesas";
import { BotaoImprimir } from "./botao-imprimir";

/** Props da página de QR das mesas. */
type QrMesasViewProps = {
  /** Slug do restaurante (para os links de cópias e de volta ao painel). */
  restauranteSlug: string;
  /** Nome exibido acima do QR. */
  restauranteNome: string;
  /** Endereço público do cardápio, codificado no QR e escrito por extenso. */
  url: string;
  /** SVG do QR gerado no servidor (só retângulos e caminhos, sem scripts). */
  qrSvg: string;
  /** Cópias por folha escolhidas. */
  copias: CopiasPorFolha;
};

/** Grade de cada opção de cópias: 1 ocupa a folha, 2 empilha, 4 em 2 × 2. */
const GRADE: Record<CopiasPorFolha, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2 print:grid-cols-1",
  4: "grid-cols-1 sm:grid-cols-2",
};

/** Tamanho do QR em cada opção, para caber na folha A4. */
const TAMANHO_QR: Record<CopiasPorFolha, string> = {
  1: "w-72 print:w-[11cm]",
  2: "w-56 print:w-[7cm]",
  4: "w-44 print:w-[5.5cm]",
};

/** Controles (escondidos na impressão) e as cópias do cartão de mesa. */
export function QrMesasView({ restauranteSlug, restauranteNome, url, qrSvg, copias }: QrMesasViewProps) {
  const base = `/painel/qr-mesas?restaurante=${encodeURIComponent(restauranteSlug)}`;
  return (
    <main {...temaPainel} className={`${css.pagina} print:bg-white print:text-black`}>
      <header className={`${css.cabecalho} print:hidden`}>
        <div className={`${css.largura} ${css.topo}`}>
          <div>
            <p className="mb-1 text-sm font-semibold text-marca-texto-suave">{restauranteNome}</p>
            <h1 className={css.titulo}>QR do cardápio para as mesas</h1>
          </div>
          <Link href={`/painel?restaurante=${encodeURIComponent(restauranteSlug)}`} className={css.secundario}>
            Voltar ao painel
          </Link>
        </div>
      </header>

      <div className={`${css.largura} py-6 print:max-w-none print:p-0`}>
        <div className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
          <nav aria-label="Cópias por folha" className={css.acoes}>
            {COPIAS_POR_FOLHA.map((opcao) => (
              <Link key={opcao} href={`${base}&copias=${opcao}`} prefetch={false}
                aria-current={opcao === copias ? "page" : undefined}
                className={`${css.secundario} aria-[current=page]:border-marca-primaria aria-[current=page]:bg-marca-primaria aria-[current=page]:text-marca-sobre-primaria`}>
                {opcao} por folha
              </Link>
            ))}
          </nav>
          <BotaoImprimir />
          <Link href={url} aria-label={`Ver cardápio público de ${restauranteNome}`} className={css.secundario}>
            Ver cardápio público
          </Link>
        </div>

        <ul className={`grid gap-6 print:gap-[1cm] ${GRADE[copias]}`} aria-label="Cartões para imprimir">
          {Array.from({ length: copias }, (_, indice) => (
            <li key={indice}
              className="flex break-inside-avoid flex-col items-center gap-3 rounded-cartao border border-dashed border-marca-borda-campo bg-white p-6 text-center text-black">
              <p className="text-2xl leading-tight font-bold wrap-anywhere">{restauranteNome}</p>
              {/* Fundo branco fixo para a câmera ler em qualquer impressão. */}
              <div role="img" aria-label={`QR Code do cardápio de ${restauranteNome}`}
                className={`${TAMANHO_QR[copias]} h-auto max-w-full aspect-square [&>svg]:size-full`}
                dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <p className="text-lg font-semibold">Aponte a câmera para ver o cardápio</p>
              <p className="text-sm wrap-anywhere">{url}</p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
