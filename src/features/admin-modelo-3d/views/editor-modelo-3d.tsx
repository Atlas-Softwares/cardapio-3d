"use client";

// Etapa 3 do produto, "Modelo 3D" (Figma 10:193 e 10:329; docs/DESIGN.md, seção 7):
// o arquivo do prato, "O tamanho do arquivo confere?" em linguagem simples (com os
// detalhes técnicos recolhidos), o interruptor do "Ver na minha mesa" e a prévia.
import { Box, Check, Lock, Ruler, Trash2, Upload, X } from "lucide-react";
import { useId, useState, type ChangeEvent, type ReactNode } from "react";

import { classesPainel as css } from "@/features/admin/views/classes-painel";
import { Visualizador3D } from "@/features/visualizador-3d/views/visualizador-3d";
import type { DimensoesFisicas } from "@/shared/types/modelo-3d";

import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { avisoDoTamanho, formatarCm, formatarPercentual, NOME_MEDIDA, type Conferencia } from "../models/texto-escala";
import { useEditorModelo3D } from "../view-models/use-editor-modelo-3d";
import { AvisoStatus } from "./aviso-status";
import { FotoPara3D } from "./foto-para-3d";
import { GuiaEscanear } from "./guia-escanear";
import { lerDiametro, textoComparacao, calcularCalibracao, formatarCm as cm } from "../models/calibracao";

/** Botão pequeno que abre a escolha de arquivo (o input fica dentro do rótulo). */
const botaoArquivo = `${css.secundario} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marca-foco`;

/** Link de texto com área de toque (ações discretas). */
const linkAcao = "inline-flex min-h-toque cursor-pointer items-center gap-1.5 font-semibold text-marca-texto underline decoration-marca-foco underline-offset-4 has-focus-visible:outline-2 has-focus-visible:outline-marca-foco disabled:cursor-not-allowed disabled:opacity-60";

/** Tamanho do arquivo em MB, como no Figma ("1,2 MB"). */
const megabytes = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Abreviações das medidas nos quadradinhos da prévia. */
const ABREVIACAO: Record<keyof DimensoesFisicas, string> = { larguraCm: "Largura", profundidadeCm: "Profund.", alturaCm: "Altura" };

/** Integra o modelo ao formulário e reinicia a edição ao trocar de produto ou restaurante. */
export function EditorModelo3D(props: PropsEditorModelo3D) {
  return <Editor key={JSON.stringify([props.restauranteSlug, props.produtoSlug])} {...props} />;
}

/** Cartão com título, no padrão do painel. */
function Cartao({ titulo, id, children }: { titulo: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`${css.secao} grid grid-cols-1 gap-4 max-sm:p-4`}>
      <h3 id={id} className="text-lg leading-6 font-semibold">{titulo}</h3>
      {children}
    </section>
  );
}

/**
 * Tabela "Medida | Você cadastrou | O arquivo tem | Resultado".
 * A diferença em porcentagem e a tolerância são o detalhe técnico.
 */
function TabelaMedidas({ conferencia }: { conferencia: Conferencia }) {
  return (
    <table className="w-full table-fixed text-xs wrap-anywhere tabular-nums sm:table-auto sm:text-sm">
      <caption className="mb-2 text-left text-marca-texto-suave">Aceitamos até 2% de diferença em cada medida.</caption>
      <thead className="text-marca-texto-suave">
        <tr className="border-b border-marca-borda">
          <th scope="col" className="py-2 pr-2 text-left font-medium">Medida</th>
          <th scope="col" className="pr-2 text-left font-medium">Você cadastrou</th>
          <th scope="col" className="pr-2 text-left font-medium">O arquivo tem</th>
          <th scope="col" className="text-left font-medium">Resultado</th>
        </tr>
      </thead>
      <tbody>
        {conferencia.eixos.map(({ eixo, esperadoCm, medidoCm, erroRelativo, aprovado }) => (
          <tr key={eixo} className="border-b border-marca-borda last:border-b-0">
            <th scope="row" className="py-3 pr-2 text-left font-normal">{NOME_MEDIDA[eixo]}</th>
            <td className="pr-2">{formatarCm(esperadoCm)}</td>
            <td className={`pr-2 ${aprovado ? "" : "font-bold"}`}>{formatarCm(medidoCm)}</td>
            <td className={aprovado ? "text-marca-texto-suave" : "font-semibold text-status-erro-texto"}>
              <span className="inline-flex items-center gap-1">
                {aprovado ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <X aria-hidden="true" className="size-4 shrink-0" />}
                <span>{aprovado ? "igual" : "diferente"} · {formatarPercentual(erroRelativo)}</span>
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Calibração do modelo escaneado: pede o diâmetro real e mostra a comparação antes de aplicar.
 * DECISÃO: as medidas do arquivo vêm do próprio GLB (mesma caixa que o model-viewer daria em
 * getDimensions), lidas no envio; aplicar reescala o arquivo e grava as medidas do produto,
 * porque o AR usa o tamanho do arquivo (ar-scale fixo).
 */
function Calibrar({ medidas, lendo, aoAplicar, id }: {
  /** Medidas do GLB enviado agora, em cm. */
  medidas: DimensoesFisicas;
  /** Se há leitura ou ajuste em andamento. */
  lendo: boolean;
  /** Reescala o arquivo para o diâmetro real; devolve se deu certo. */
  aoAplicar: (diametroCm: number) => Promise<boolean>;
  /** Id do campo. */
  id: string;
}) {
  const [texto, setTexto] = useState("");
  const [aplicado, setAplicado] = useState<string>();
  const diametro = lerDiametro(texto);
  const previsto = diametro === null ? undefined : calcularCalibracao(medidas, diametro).dimensoes;

  /** Aplica a calibração e confirma em texto para quem usa leitor de tela. */
  async function aplicar() {
    if (diametro === null) return;
    if (await aoAplicar(diametro)) {
      setAplicado(`Tamanho ajustado para ${cm(diametro)}. Salve o produto para gravar.`);
      setTexto("");
    }
  }

  return <div className="grid gap-3">
    <p role="status" className="font-semibold">{textoComparacao(medidas, diametro)}</p>
    <div className="grid gap-1">
      <label htmlFor={id} className="text-sm font-semibold">Diâmetro real do prato, ou a largura se não for redondo (cm)</label>
      <input id={id} inputMode="decimal" autoComplete="off" className={`${css.campo} max-w-40`} value={texto}
        aria-describedby={`${id}-ajuda`} onChange={(evento) => { setTexto(evento.target.value); setAplicado(undefined); }} />
      <p id={`${id}-ajuda`} className="text-sm text-marca-texto-suave">Meça com uma régua de uma borda à outra, passando pelo centro.</p>
    </div>
    {previsto && <p className="text-sm">Depois do ajuste: {cm(previsto.larguraCm)} × {cm(previsto.profundidadeCm)}, altura {cm(previsto.alturaCm)}.</p>}
    <button type="button" className={`${css.botao} w-fit`} disabled={diametro === null || lendo} onClick={() => void aplicar()}>
      <Ruler aria-hidden="true" className="size-5 shrink-0" />Aplicar tamanho real
    </button>
    {aplicado && <p role="status" className={css.mensagem}>{aplicado}</p>}
  </div>;
}

/** Exibe o arquivo, a conferência de tamanho, o interruptor do AR e a prévia. */
function Editor(props: PropsEditorModelo3D) {
  const id = useId();
  const vm = useEditorModelo3D(props);
  const { modelo, conferencia, lendo } = vm;
  const aviso = modelo && avisoDoTamanho(modelo, conferencia, vm.medidasPreenchidas);
  const tamanhoNaoConfere = modelo?.validacaoEscala === "reprovada";
  const medidasLidas = vm.glb?.medidas;
  const arLigado = Boolean(modelo?.arHabilitado && !vm.motivoAr);
  const textoAr = vm.motivoAr ?? (modelo?.validacaoEscala === "validada-aparelho"
    ? "Liberado: testado no celular com um prato de verdade."
    : "Liberado: o tamanho confere. Recomendamos testar no celular antes (etapa 4).");

  /** Encaminha a seleção e libera a escolha do mesmo arquivo novamente. */
  function selecionar(evento: ChangeEvent<HTMLInputElement>, formato: "GLB" | "USDZ") {
    const arquivo = evento.currentTarget.files?.[0];
    evento.currentTarget.value = "";
    if (arquivo) void vm.selecionar(arquivo, formato);
  }

  /** Input de arquivo escondido dentro de um rótulo que parece botão. */
  const entrada = (formato: "GLB" | "USDZ", descricao?: string) => (
    // DECISÃO: sem accept. No iPhone e no Android o .glb/.usdz exportado pelo app de escaneamento
    // costuma vir sem tipo ou como application/octet-stream, e qualquer filtro (extensão ou model/*)
    // deixa o arquivo cinza no seletor. A conferência de verdade vem depois: o leitor exige a extensão
    // e a assinatura (glTF 2.0 ou ZIP do USDZ), e o servidor valida de novo no envio.
    <input type="file" data-formato={formato} className="sr-only" disabled={lendo}
      aria-describedby={descricao} onChange={(evento) => selecionar(evento, formato)} />
  );

  return (
    <div aria-label="Modelo 3D" role="group" className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <div className="grid min-w-0 grid-cols-1 gap-5">
        <Cartao titulo="Arquivo 3D do prato" id={`${id}-arquivo`}>
          {modelo ? (
            <div className="flex flex-wrap items-center gap-3 rounded-controle border-2 border-status-sucesso-icone bg-status-sucesso-fundo p-4 text-status-sucesso-texto">
              <Box aria-hidden="true" className="size-6 shrink-0 text-status-sucesso-icone" />
              <div className="min-w-0 flex-1 wrap-anywhere">
                <p className="font-semibold">{vm.glb?.nome ?? "Arquivo 3D salvo"}</p>
                <p id={`${id}-glb`} className="text-sm">
                  {vm.glb ? `${megabytes.format(vm.glb.arquivo.size / 1_000_000)} MB · enviado agora` : "Já está no cardápio"}
                </p>
              </div>
              <label className={`${linkAcao} shrink-0 text-status-sucesso-texto`}>
                Trocar<span className="sr-only"> arquivo GLB</span>
                {entrada("GLB", `${id}-glb`)}
              </label>
            </div>
          ) : (
            <div className="grid justify-items-start gap-3 rounded-controle border-2 border-dashed border-marca-borda-campo p-3 sm:p-5">
              <p id={`${id}-glb`} className="text-sm text-marca-texto-suave">
                {vm.glbExpirado
                  ? "O arquivo escolhido antes expirou ou pertence a outro restaurante. Escolha o arquivo de novo."
                  : "Arquivo .glb de até 15 MB. Sem modelo, o prato fica no cardápio só com a foto."}
              </p>
              <FotoPara3D classeBotao={botaoArquivo} ocupado={lendo} aoGerar={vm.criarDaFoto} nomeProduto={props.nomeProduto} />
              <label className={`${botaoArquivo} ${lendo ? "opacity-60" : ""}`}>
                <Upload aria-hidden="true" className="size-5 shrink-0" />
                Selecionar arquivo GLB
                {entrada("GLB", `${id}-glb`)}
              </label>
              <GuiaEscanear restauranteSlug={props.restauranteSlug} nomeProduto={props.nomeProduto} produtoSlug={props.produtoSlug} classeBotao={botaoArquivo} />
            </div>
          )}

          {modelo?.pratoDaFoto && <AvisoPratoDaFoto {...props} classeBotao={botaoArquivo} />}

          {/* Ações do arquivo num bloco só: as linhas de 44 px de toque já dão o respiro,
              sem somar o espaçamento do cartão entre "USDZ" e "Remover modelo". */}
          {(modelo || props.valor?.glbUrl) && (
            <div className="grid justify-items-start">
              {modelo && (
                <div className="grid gap-1 text-sm">
                  <p id={`${id}-usdz`} className="wrap-anywhere text-marca-texto-suave">
                    {vm.usdzExpirado ? "O arquivo do iPhone expirou ou pertence a outro restaurante. Troque ou remova o arquivo."
                      : vm.usdz ? `iPhone: ${vm.usdz.nome}. A escala do USDZ só é conferida no iPhone.`
                        : modelo.usdzUrl ? "iPhone: arquivo .usdz salvo. A escala do USDZ só é conferida no iPhone."
                          : "Para iPhone (opcional): se você não enviar um arquivo .usdz, o iPhone usa um gerado a partir deste."}
                  </p>
                  <div className="flex flex-wrap gap-x-4">
                    <label className={`${linkAcao} ${lendo ? "opacity-60" : ""}`}>
                      {modelo.usdzUrl ? "Trocar arquivo USDZ" : "Selecionar USDZ opcional"}
                      {entrada("USDZ", `${id}-usdz`)}
                    </label>
                    {modelo.usdzUrl && (
                      <button type="button" className={linkAcao} disabled={lendo} onClick={vm.removerUsdz}>Remover USDZ</button>
                    )}
                  </div>
                </div>
              )}
              {props.valor?.glbUrl && (
                <button type="button" className={`${linkAcao} w-fit text-status-erro-texto`} onClick={vm.removerModelo}>
                  <Trash2 aria-hidden="true" className="size-4" />Remover modelo
                </button>
              )}
            </div>
          )}
          {lendo && <p role="status" className={css.mensagem}>Conferindo arquivo…</p>}
          {vm.erro && <p role="alert" className={css.erro}>{vm.erro}</p>}
        </Cartao>

        {modelo && (
          <Cartao titulo="Calibrar o tamanho" id={`${id}-calibrar`}>
            {vm.medidasParaCalibrar
              ? <Calibrar medidas={vm.medidasParaCalibrar} lendo={lendo} aoAplicar={vm.calibrar} id={`${id}-diametro`} />
              : <div className="grid justify-items-start gap-3">
                <p className="text-sm text-marca-texto-suave">O modelo salvo ficou maior ou menor que o prato? Meça o arquivo e informe o diâmetro real.</p>
                <button type="button" className={css.secundario} disabled={lendo} onClick={() => void vm.medirSalvo()}>
                  <Ruler aria-hidden="true" className="size-5 shrink-0" />Medir o modelo salvo
                </button>
              </div>}
          </Cartao>
        )}

        {modelo && aviso && (
          <Cartao titulo="O tamanho do arquivo confere?" id={`${id}-tamanho`}>
            <AvisoStatus role="status" tom={aviso.tom} titulo={aviso.titulo}>{aviso.texto}</AvisoStatus>
            {conferencia && (tamanhoNaoConfere ? (
              <>
                <TabelaMedidas conferencia={conferencia} />
                <div className={css.acoes}>
                  {props.aoCorrigirMedidas && (
                    <button type="button" className={css.secundario} onClick={props.aoCorrigirMedidas}>
                      <Ruler aria-hidden="true" className="size-5 shrink-0" />Corrigir as medidas
                    </button>
                  )}
                  <label className={`${botaoArquivo} ${lendo ? "opacity-60" : ""}`}>
                    <Upload aria-hidden="true" className="size-5 shrink-0" />Trocar o arquivo
                    {entrada("GLB")}
                  </label>
                </div>
              </>
            ) : (
              // DECISÃO: quando o tamanho confere, os números técnicos ficam recolhidos.
              <details className="group">
                <summary className={`${linkAcao} w-fit list-none`}>Ver detalhes técnicos</summary>
                <div className="mt-2"><TabelaMedidas conferencia={conferencia} /></div>
              </details>
            ))}
          </Cartao>
        )}

        <section className={`${css.secao} flex items-center justify-between gap-3 max-sm:p-4 sm:gap-4`}>
          <div className="grid gap-1">
            <label htmlFor={`${id}-ar`} className="font-semibold">Mostrar “Ver na minha mesa” no cardápio</label>
            <p id={`${id}-ar-texto`} className={css.mensagem}>{textoAr}</p>
          </div>
          <span className="relative inline-flex min-h-toque shrink-0 items-center">
            <input id={`${id}-ar`} type="checkbox" role="switch" className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              aria-describedby={`${id}-ar-texto`} checked={arLigado} disabled={Boolean(vm.motivoAr) || lendo}
              onChange={(evento) => vm.alterarAr(evento.currentTarget.checked)} />
            <span aria-hidden="true" className={`flex h-8 w-13 items-center rounded-full border-2 p-0.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marca-foco ${
              arLigado ? "justify-end border-marca-primaria bg-marca-primaria" : "border-marca-borda-campo bg-marca-superficie-2"}`}>
              <span className={`grid size-6 place-items-center rounded-full ${arLigado ? "bg-marca-sobre-primaria" : "bg-marca-borda-campo"}`}>
                {vm.motivoAr && <Lock className="size-3.5 text-marca-superficie" />}
              </span>
            </span>
          </span>
        </section>
      </div>

      <Cartao titulo="Prévia 3D" id={`${id}-previa`}>
        {modelo ? (
          <>
            <Visualizador3D nome="modelo do produto" modelo={{
              ...modelo,
              posterUrl: props.posterUrl ?? modelo.posterUrl,
              // DECISÃO: a prévia local é 3D; o teste de AR usa a página pública (etapa 4).
              arHabilitado: false,
            }} />
            {medidasLidas && (
              <>
                <dl className="grid grid-cols-3 gap-2 text-center">
                  {(Object.keys(ABREVIACAO) as (keyof DimensoesFisicas)[]).map((eixo) => (
                    <div key={eixo} className="rounded-controle bg-marca-superficie-2 px-2 py-2.5">
                      <dt className="text-xs text-marca-texto-suave">{ABREVIACAO[eixo]}</dt>
                      <dd className="text-base font-bold wrap-anywhere tabular-nums sm:text-lg">{formatarCm(medidasLidas[eixo])}</dd>
                    </div>
                  ))}
                </dl>
                <p className={css.mensagem}>Medidas lidas do arquivo 3D.</p>
              </>
            )}
          </>
        ) : (
          <p className="grid aspect-square place-items-center rounded-controle bg-marca-superficie-2 p-6 text-center text-sm text-marca-texto-suave">
            A prévia aparece quando você enviar o arquivo 3D.
          </p>
        )}
      </Cartao>
    </div>
  );
}

/**
 * Aviso do modelo que veio do "Criar 3D com uma foto" (ESCOPO §4): é uma aproximação, não o
 * prato real em 3D. Recomenda o escaneamento ou o arquivo do fornecedor para a escala exata.
 * DECISÃO: o aviso fica só no painel; um selo no cardápio público depende de decisão do usuário.
 */
function AvisoPratoDaFoto({ restauranteSlug, nomeProduto, produtoSlug, classeBotao }: PropsEditorModelo3D & { classeBotao: string }) {
  return (
    <AvisoStatus tom="atencao" titulo="Este 3D é uma aproximação">
      <div className="grid gap-3">
        <p>
          Foi criado a partir de uma foto: é o formato do prato com a sua foto por cima. O tamanho segue as medidas
          que você informou, mas a comida não tem o volume nem os detalhes reais.
        </p>
        <p>
          Para a escala e a aparência exatas, escaneie o prato com o celular ou peça o arquivo 3D a quem fez o modelo
          (fornecedor) e use <strong className="font-semibold">Trocar</strong>.
        </p>
        <GuiaEscanear restauranteSlug={restauranteSlug} nomeProduto={nomeProduto} produtoSlug={produtoSlug} classeBotao={classeBotao} />
      </div>
    </AvisoStatus>
  );
}
