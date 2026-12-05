"use client";

import { useId, type ChangeEvent } from "react";
import { TEXTO_VALIDACAO_ESCALA } from "@/features/cardapio/models/produto";
import { Visualizador3D } from "@/features/visualizador-3d/views/visualizador-3d";
import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { useEditorModelo3D } from "../view-models/use-editor-modelo-3d";
import { TesteNoCelular } from "./teste-no-celular";

/** Estilo das ações secundárias com foco nativo e área de toque. */
const acao = "inline-flex min-h-11 items-center rounded border border-stone-400 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-within:outline-2 focus-within:outline-offset-2 disabled:opacity-50";

/** Rótulos dos eixos físicos na ordem de cadastro. */
const rotulos = { larguraCm: "Largura", profundidadeCm: "Profundidade", alturaCm: "Altura" };

/** Precisão da tabela em centímetros. */
const centimetros = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

/** Formata o erro relativo do arquivo comparado ao cadastro. */
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });

/** Integra o modelo ao formulário e reinicia a edição ao trocar de produto ou restaurante. */
export function EditorModelo3D(props: PropsEditorModelo3D) {
  return <Editor key={JSON.stringify([props.restauranteSlug, props.produtoSlug])} {...props} />;
}

/** Exibe os arquivos, a conferência e a prévia do modelo. */
function Editor(props: PropsEditorModelo3D) {
  const id = useId();
  const vm = useEditorModelo3D(props);
  const { modelo, conferencia, lendo } = vm;

  /** Encaminha a seleção e libera a escolha do mesmo arquivo novamente. */
  function selecionar(evento: ChangeEvent<HTMLInputElement>, formato: "GLB" | "USDZ") {
    const arquivo = evento.currentTarget.files?.[0];
    evento.currentTarget.value = "";
    if (arquivo) void vm.selecionar(arquivo, formato);
  }

  return (
    <section aria-labelledby={`${id}-titulo`} className="space-y-5 border-y border-stone-300 py-5">
      <header>
        <h3 id={`${id}-titulo`} className="text-lg font-semibold">Modelo 3D</h3>
        <p className="mt-1 text-sm">Arquivos adicionados aqui ficam nesta sessão do navegador. O cardápio público mantém os arquivos publicados.</p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className={`${acao} ${lendo ? "opacity-50" : "cursor-pointer"}`}>
                {modelo ? "Trocar arquivo GLB" : "Selecionar arquivo GLB"}
                <input type="file" accept=".glb" className="sr-only" disabled={lendo}
                  aria-describedby={`${id}-glb`} onChange={(evento) => selecionar(evento, "GLB")} />
              </label>
              {props.valor?.glbUrl && (
                <button type="button" className={acao} onClick={vm.removerModelo}>Remover modelo</button>
              )}
            </div>
            <p id={`${id}-glb`} className="break-all text-sm">
              {vm.glbExpirado ? "O GLB local expirou ou pertence a outro restaurante. Selecione um arquivo."
                : vm.glb?.nome ?? (modelo ? "GLB cadastrado" : "GLB 2.0, até 15 MB. Sem modelo, o produto aparece com a foto.")}
            </p>
          </div>

          {modelo && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <label className={`${acao} ${lendo ? "opacity-50" : "cursor-pointer"}`}>
                  {modelo.usdzUrl ? "Trocar arquivo USDZ" : "Selecionar USDZ opcional"}
                  <input type="file" accept=".usdz" className="sr-only" disabled={lendo}
                    aria-describedby={`${id}-usdz`} onChange={(evento) => selecionar(evento, "USDZ")} />
                </label>
                {modelo.usdzUrl && (
                  <button type="button" className={acao} disabled={lendo} onClick={vm.removerUsdz}>Remover USDZ</button>
                )}
              </div>
              <p id={`${id}-usdz`} className="break-words text-sm">
                {vm.usdzExpirado ? "O USDZ local expirou ou pertence a outro restaurante. Substitua ou remova o arquivo."
                  : vm.usdz ? `${vm.usdz.nome}. A escala do USDZ só é conferida no iPhone.`
                    : modelo.usdzUrl ? "A escala do USDZ só é conferida no iPhone."
                      : "Até 15 MB. Se você não enviar um USDZ, o iPhone usa um gerado a partir do GLB."}
              </p>
            </div>
          )}
          {lendo && <p role="status" className="text-sm">Conferindo arquivo…</p>}
          {vm.erro && <p role="alert" className="text-sm font-medium text-red-800">{vm.erro}</p>}

          <div className="space-y-2">
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
              <input type="checkbox" role="switch" className="size-4 accent-marca-primaria"
                aria-describedby={vm.motivoAr ? `${id}-ar` : undefined}
                checked={Boolean(modelo?.arHabilitado && !vm.motivoAr)} disabled={Boolean(vm.motivoAr) || lendo}
                onChange={(evento) => vm.alterarAr(evento.currentTarget.checked)} />
              Mostrar “Ver na minha mesa” no cardápio
            </label>
            {vm.motivoAr && <p id={`${id}-ar`} className="text-sm">{vm.motivoAr}</p>}
          </div>
        </div>

        {modelo && (
          <div className="min-w-0 space-y-4">
            <div className="space-y-2">
              <h4 className="font-semibold">Conferência de escala</h4>
              <p className="text-sm font-medium" role="status">{TEXTO_VALIDACAO_ESCALA[modelo.validacaoEscala]}</p>
              {conferencia && (
                <table className="w-full text-sm tabular-nums">
                  <caption className="mb-2 text-left">Medidas do GLB em cm, com tolerância de 2% por eixo</caption>
                  <thead className="border-b border-stone-300">
                    <tr>
                      <th scope="col" className="py-2 text-left">Eixo</th>
                      <th scope="col" className="text-right">Cadastro</th>
                      <th scope="col" className="text-right">Arquivo</th>
                      <th scope="col" className="text-right">Erro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conferencia.eixos.map(({ eixo, esperadoCm, medidoCm, erroRelativo, aprovado }) => (
                      <tr key={eixo} className="border-b border-stone-200">
                        <th scope="row" className="py-2 text-left font-medium">{rotulos[eixo]}</th>
                        <td className="text-right">{centimetros.format(esperadoCm)}</td>
                        <td className="text-right">{centimetros.format(medidoCm)}</td>
                        <td className={`text-right ${aprovado ? "" : "font-semibold text-red-800"}`}>
                          {percentual.format(erroRelativo)}
                          {!aprovado && <span className="sr-only"> acima da tolerância</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="text-sm">A conferência no arquivo compara as medidas. A validação no aparelho exige um teste físico.</p>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-marca-primaria"
                  checked={modelo.validacaoEscala === "validada-aparelho"} disabled={!vm.podeConfirmar || lendo}
                  onChange={(evento) => vm.confirmarAparelho(evento.currentTarget.checked)} />
                Conferi em um celular com um prato real medido
              </label>
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold">Prévia 3D</h4>
              <Visualizador3D nome="modelo do produto" modelo={{
                ...modelo,
                posterUrl: props.posterUrl ?? modelo.posterUrl,
                // DECISÃO: a prévia local é 3D; o roteiro usa a página pública para AR.
                arHabilitado: false,
              }} />
            </div>
          </div>
        )}
      </div>
      <TesteNoCelular restauranteSlug={props.restauranteSlug} produtoSlug={props.produtoSlug} />
    </section>
  );
}
