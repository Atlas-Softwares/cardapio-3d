const botao =
  "inline-flex min-h-11 min-w-11 items-center justify-center self-start justify-self-start rounded-md border px-3 py-2 font-semibold enabled:cursor-pointer disabled:opacity-55";

/** Classes Tailwind compartilhadas pelas telas de administração. */
export const classesPainel = {
  pagina: "min-h-dvh bg-marca-fundo font-sans text-marca-texto [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-marca-primaria",
  largura: "mx-auto max-w-7xl px-4 sm:px-8 lg:px-12",
  cabecalho: "border-b-4 border-marca-secundaria bg-marca-primaria text-white [&_button:focus-visible]:outline-white",
  topo: "flex flex-wrap items-center justify-between gap-4 py-5",
  titulo: "wrap-anywhere font-serif text-3xl leading-tight sm:text-4xl lg:text-[2.75rem]",
  colunas: "grid items-start gap-5 min-[53rem]:grid-cols-2",
  secao: "min-w-0 rounded-lg border border-marca-texto/20 bg-white p-4 sm:p-6 lg:p-7",
  subtitulo: "mb-4 font-serif text-2xl leading-tight",
  formulario: "grid gap-4",
  rotulo: "grid min-w-0 gap-1.5 font-medium",
  campo: "min-h-11 w-full min-w-0 rounded-md border border-marca-texto/55 bg-marca-fundo px-3 py-2 text-base font-normal text-marca-texto",
  arquivo: "min-h-11 w-full min-w-0 cursor-pointer rounded-md border border-marca-texto/55 bg-marca-fundo text-base font-normal text-marca-texto file:mr-3 file:min-h-11 file:cursor-pointer file:border-0 file:bg-marca-primaria file:px-3 file:font-medium file:text-white",
  botao: `${botao} border-marca-primaria bg-marca-primaria text-white`,
  secundario: `${botao} border-current`,
  excluir: `${botao} border-current text-red-800`,
  lista: "my-4 list-none p-0",
  linha: "grid gap-2.5 border-b border-marca-texto/20 py-3.5 wrap-anywhere",
  acoes: "flex flex-wrap gap-2",
  mensagem: "text-sm text-marca-texto/85",
  erro: "text-sm font-medium text-red-800",
  miniatura: "rounded-sm bg-white object-contain",
};
