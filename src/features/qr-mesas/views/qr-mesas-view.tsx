// Página imprimível com um cartão de QR por mesa do restaurante.
import Link from "next/link";
import { classesPainel as css, temaPainel } from "@/features/admin/views/classes-painel";
import { agruparEmFolhas, COPIAS_POR_FOLHA, type CopiasPorFolha } from "../models/qr-mesas";
import { BotaoImprimir } from "./botao-imprimir";
import { BotaoNovosQrs } from "./botao-novos-qrs";

/** Cartão de uma mesa: número, endereço com a mesa e o QR desse endereço. */
export type CartaoMesa = {
  /** Número da mesa (1 a 999). */
  mesa: number;
  /** Endereço público do cardápio com `?mesa=N&t=...` (assinatura da mesa), codificado no QR e escrito por extenso. */
  url: string;
  /** SVG do QR gerado no servidor (só retângulos e caminhos, sem scripts). */
  qrSvg: string;
};

/** Props da página de QR das mesas. */
type QrMesasViewProps = {
  /** Slug do restaurante (para os links de cartões por folha e de volta ao painel). */
  restauranteSlug: string;
  /** Nome exibido em cada cartão. */
  restauranteNome: string;
  /** Endereço público do cardápio, sem mesa (link "Ver cardápio público"). */
  url: string;
  /** Um cartão por mesa, da 1 até a quantidade configurada no painel. */
  cartoes: CartaoMesa[];
  /** Cartões por folha escolhidos. */
  copias: CopiasPorFolha;
  /** Produção sem CARDAPIO_SEGREDO_QR: os QRs saem sem assinatura e não chamam o garçom. */
  semAssinatura?: boolean;
  /** Versão atual dos QRs do restaurante (1 = os primeiros cartões). */
  versaoQr?: number;
};

/** Grade de cada opção de cartões por folha: 1 ocupa a folha, 2 empilha, 4 em 2 × 2. */
const GRADE: Record<CopiasPorFolha, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2 print:grid-cols-1",
  4: "grid-cols-1 sm:grid-cols-2",
};

/** Tamanho do QR em cada opção, para caber na folha A4 junto com o número da mesa. */
const TAMANHO_QR: Record<CopiasPorFolha, string> = {
  1: "w-72 print:w-[10cm]",
  2: "w-56 print:w-[6cm]",
  4: "w-44 print:w-[4.5cm]",
};

/** Tamanho do número da mesa em cada opção, para ser lido de longe. */
const TAMANHO_NUMERO: Record<CopiasPorFolha, string> = {
  1: "text-6xl",
  2: "text-5xl",
  4: "text-4xl",
};

/** Controles (escondidos na impressão) e os cartões das mesas, separados por folha. */
export function QrMesasView({ restauranteSlug, restauranteNome, url, cartoes, copias, semAssinatura = false, versaoQr = 1 }: QrMesasViewProps) {
  const base = `/painel/qr-mesas?restaurante=${encodeURIComponent(restauranteSlug)}`;
  const folhas = agruparEmFolhas(cartoes, copias);
  return (
    <main {...temaPainel} className={`${css.pagina} print:bg-white print:text-black`}>
      <header className={`${css.cabecalho} print:hidden`}>
        <div className={`${css.largura} ${css.topo}`}>
          <div>
            <p className="mb-1 text-sm font-semibold text-marca-texto-suave">{restauranteNome}</p>
            <h1 className={css.titulo}>QR das mesas</h1>
          </div>
          <Link href={`/painel?restaurante=${encodeURIComponent(restauranteSlug)}`} className={css.secundario}>
            Voltar ao painel
          </Link>
        </div>
      </header>

      <div className={`${css.largura} py-6 print:max-w-none print:p-0`}>
        <div className="mb-6 grid gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-3">
            <nav aria-label="Cartões por folha" className={css.acoes}>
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
            <BotaoNovosQrs restauranteSlug={restauranteSlug} />
          </div>
          <p className={css.mensagem}>
            {cartoes.length} {cartoes.length === 1 ? "mesa" : "mesas"} em {folhas.length} {folhas.length === 1 ? "folha" : "folhas"}.
            {" "}A quantidade de mesas e o botão &quot;Chamar garçom&quot; ficam em Chamados, no painel.
            {" "}Cada QR leva a assinatura da mesa (versão {versaoQr} dos QRs). Se um cartão foi fotografado ou
            {" "}perdido, use &quot;Gerar novos QRs&quot;: os cartões impressos antes deixam de chamar o garçom.
          </p>
          {semAssinatura && (
            <p role="alert" className={css.erro}>
              Os QRs estão sem assinatura e não vão chamar o garçom. Peça à equipe técnica para configurar
              CARDAPIO_SEGREDO_QR e gere os cartões de novo.
            </p>
          )}
        </div>

        <section aria-label="Cartões para imprimir" className="grid gap-6 print:block">
          {folhas.map((folha, indice) => (
            <ul key={folha[0].mesa} aria-label={`Folha ${indice + 1}`}
              className={`grid gap-6 print:gap-[1cm] print:break-after-page ${GRADE[copias]}`}>
              {folha.map((cartao) => (
                <li key={cartao.mesa}
                  className="flex break-inside-avoid flex-col items-center gap-2 rounded-cartao border border-dashed border-marca-borda-campo bg-white p-6 text-center text-black">
                  <p className={`${TAMANHO_NUMERO[copias]} leading-none font-bold tabular-nums`}>Mesa {cartao.mesa}</p>
                  <p className="text-xl leading-tight font-semibold wrap-anywhere">{restauranteNome}</p>
                  {/* Fundo branco fixo para a câmera ler em qualquer impressão. */}
                  <div role="img" aria-label={`QR Code do cardápio de ${restauranteNome}, mesa ${cartao.mesa}`}
                    className={`${TAMANHO_QR[copias]} h-auto max-w-full aspect-square [&>svg]:size-full`}
                    dangerouslySetInnerHTML={{ __html: cartao.qrSvg }} />
                  <p className="text-lg font-semibold">Aponte a câmera para ver o cardápio</p>
                  <p className="text-sm wrap-anywhere">{cartao.url}</p>
                </li>
              ))}
            </ul>
          ))}
        </section>
      </div>
    </main>
  );
}
