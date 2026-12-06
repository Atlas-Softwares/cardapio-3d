// Classes Tailwind compartilhadas pelas telas de administração (painel, plataforma,
// QR das mesas). Tema data-marca="painel" (feat/visual-mvp): fundo cinza neutro, ação
// principal na tinta café, foco vermelho-pimenta, títulos no "letreiro" (Archivo
// condensada), cartões brancos, botões em pílula de 44 px e campos com borda ≥ 3:1.

/** Base dos botões: alvo de toque de 44 px, pílula, foco visível. */
const botao =
  "movimento-pressionar inline-flex min-h-toque min-w-11 items-center justify-center gap-2 self-start justify-self-start rounded-full border px-5 py-2 font-semibold enabled:cursor-pointer disabled:opacity-55";

/**
 * Atributo do tema do painel: vai no `<main>` de cada tela administrativa.
 * Ex.: `<main {...temaPainel} className={classesPainel.pagina}>`.
 */
export const temaPainel = { "data-marca": "painel" } as const;

/** Classes Tailwind compartilhadas pelas telas de administração. */
export const classesPainel = {
  pagina:
    "min-h-dvh bg-marca-fundo font-sans text-marca-texto [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-marca-foco",
  largura: "mx-auto max-w-7xl px-4 sm:px-8 lg:px-12",
  cabecalho: "border-b border-marca-borda bg-marca-superficie text-marca-texto",
  topo: "flex flex-wrap items-center justify-between gap-4 py-5",
  titulo: "wrap-anywhere font-letreiro text-3xl leading-tight sm:text-4xl",
  colunas: "grid items-start gap-5 min-[53rem]:grid-cols-2",
  secao: "min-w-0 rounded-cartao border border-marca-borda bg-marca-superficie p-5 shadow-cartao sm:p-6",
  subtitulo: "mb-4 font-letreiro text-xl leading-6",
  formulario: "grid gap-4",
  rotulo: "grid min-w-0 gap-1.5 text-sm font-medium",
  campo:
    "min-h-toque w-full min-w-0 rounded-controle border border-marca-borda-campo bg-marca-superficie px-3 py-2 text-base font-normal text-marca-texto",
  arquivo:
    "min-h-toque w-full min-w-0 cursor-pointer rounded-controle border border-marca-borda-campo bg-marca-superficie text-base font-normal text-marca-texto file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-marca-superficie-2 file:px-4 file:font-semibold file:text-marca-texto",
  botao: `${botao} border-marca-primaria bg-marca-primaria text-marca-sobre-primaria`,
  secundario: `${botao} border-marca-borda-campo bg-marca-superficie text-marca-texto`,
  excluir: `${botao} border-marca-borda-campo bg-marca-superficie text-status-erro-texto`,
  perigo: `${botao} border-status-erro-icone bg-status-erro-icone text-white`,
  lista: "my-2 list-none p-0",
  linha: "grid gap-2.5 border-b border-marca-borda py-3.5 wrap-anywhere last:border-b-0",
  acoes: "flex flex-wrap gap-2",
  mensagem: "text-sm text-marca-texto-suave",
  erro: "text-sm font-medium text-status-erro-texto",
  miniatura: "rounded-controle bg-marca-superficie-2 object-contain",
};
