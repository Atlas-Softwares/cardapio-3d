import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { DimensoesFisicas, Modelo3D } from "@/shared/types/modelo-3d";
import { calcularCalibracao, medidasDoProduto } from "../models/calibracao";
import { atualizarModelo, conferirGlb, medidasValidas } from "../models/conferencia-escala";
import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { marcaDaFoto } from "@/features/modelos-3d/models/leitura-arquivo";
import { consultarArquivo, guardarArquivo } from "../services/arquivos-sessao";

/** Coordena a edição de arquivos, a conferência e o valor controlado pelo formulário. */
export function useEditorModelo3D({ restauranteSlug, dimensoes, valor, onChange, posterUrl, aoCalibrar }: PropsEditorModelo3D) {
  const [erro, setErro] = useState<string>();
  const [lendo, setLendo] = useState(false);
  const operacao = useRef(0);
  // GLB já salvo (no Blob) baixado e medido para calibrar; vale só para a URL de onde veio.
  const [salvoBaixado, setSalvoBaixado] = useState<{ url: string; arquivo: File; medidas: DimensoesFisicas }>();
  const glb = consultarArquivo(restauranteSlug, valor?.glbUrl);
  const usdz = consultarArquivo(restauranteSlug, valor?.usdzUrl);
  const glbExpirado = Boolean(valor?.glbUrl.startsWith("blob:") && !glb?.medidas);
  const usdzExpirado = Boolean(valor?.usdzUrl?.startsWith("blob:") && (!usdz || usdz.medidas));
  const modelo = valor?.glbUrl.trim() && !glbExpirado
    ? atualizarModelo(valor, dimensoes, glb?.medidas)
    : undefined;
  // Arquivo enviado agora: medido no navegador. Arquivo já salvo: medidas lidas pelo servidor.
  const conferencia = conferirGlb(glb?.medidas ?? (modelo ? valor?.medidasArquivo : undefined), dimensoes);
  // Arquivo que a calibração reescala: o enviado agora ou o salvo, depois de baixado.
  const fonteCalibracao = glb?.medidas ? { arquivo: glb.arquivo, medidas: glb.medidas }
    : salvoBaixado && salvoBaixado.url === modelo?.glbUrl ? salvoBaixado : undefined;
  // Por que o "Ver na minha mesa" está bloqueado, em linguagem simples (undefined = liberado).
  const motivoAr = !modelo
    ? "Envie o arquivo 3D para liberar. Sem ele, o prato fica no cardápio com a foto."
    : usdzExpirado
      ? "Escolha de novo o arquivo do iPhone (.usdz) ou remova-o para liberar."
      : !medidasValidas(dimensoes)
        ? "Preencha as medidas do prato na etapa 2 para liberar."
        : modelo.validacaoEscala === "reprovada"
          ? "Bloqueado até o tamanho conferir. O prato continua no cardápio com a foto."
          : undefined;
  const atual = useRef({ modelo, dimensoes, onChange, posterUrl });

  useLayoutEffect(() => {
    atual.current = { modelo, dimensoes, onChange, posterUrl };
  });

  useLayoutEffect(() => () => { operacao.current += 1; }, []);

  useEffect(() => {
    if (modelo && modelo !== valor) onChange(modelo);
  }, [modelo, valor, onChange]);

  /** Valida a seleção antes de criar a URL e aplicar a mudança ao formulário. */
  async function selecionar(arquivo: File, formato: "GLB" | "USDZ") {
    const id = ++operacao.current;
    const glbInicial = modelo?.glbUrl;
    setLendo(true);
    setErro(undefined);
    try {
      const { lerGlb, validarUsdz } = await import("../services/leitor-modelo");
      const medidas = formato === "GLB" ? await lerGlb(arquivo) : await validarUsdz(arquivo);
      const { modelo: vigente, dimensoes, onChange, posterUrl } = atual.current;
      if (id !== operacao.current || glbInicial !== vigente?.glbUrl) return;

      if (medidas) {
        // DECISÃO: um GLB substituído começa com AR desligada e sem o USDZ anterior.
        const novo: Modelo3D = {
          glbUrl: guardarArquivo(restauranteSlug, arquivo, medidas),
          posterUrl: posterUrl ?? vigente?.posterUrl ?? "",
          dimensoes,
          validacaoEscala: "pendente",
          arHabilitado: false,
          origem: "restaurante",
          ...marcaDaFoto(medidas),
        };
        onChange(atualizarModelo(novo, dimensoes, medidas));
      } else if (vigente) {
        onChange({
          ...vigente,
          usdzUrl: guardarArquivo(restauranteSlug, arquivo),
          // DECISÃO: assinatura ZIP não comprova a escala do USDZ.
          validacaoEscala: vigente.validacaoEscala === "reprovada" ? "reprovada" : "pendente",
        });
      }
    } catch (falha) {
      if (id === operacao.current && glbInicial === atual.current.modelo?.glbUrl) {
        setErro(falha instanceof Error ? falha.message : "Não foi possível ler o arquivo selecionado.");
      }
    } finally {
      if (id === operacao.current) setLendo(false);
    }
  }

  /**
   * Calibra o GLB enviado agora: reescala o arquivo para o diâmetro real do prato, mede de novo e
   * passa as medidas novas ao produto (o AR usa o tamanho do próprio arquivo).
   * DECISÃO: só o GLB é calibrado; um USDZ enviado sai do produto, porque a escala dele não é
   * conferida no navegador (o iPhone passa a usar o USDZ gerado a partir do GLB calibrado).
   */
  async function calibrar(diametroRealCm: number) {
    const fonte = fonteCalibracao;
    if (!fonte) return false;
    const id = ++operacao.current;
    setLendo(true);
    setErro(undefined);
    try {
      const { fator } = calcularCalibracao(fonte.medidas, diametroRealCm);
      const [{ escalarGlb }, { lerGlb }] = await Promise.all([import("../services/escalar-glb"), import("../services/leitor-modelo")]);
      const arquivo = await escalarGlb(fonte.arquivo, fator);
      const medidas = await lerGlb(arquivo);
      if (id !== operacao.current) return false;
      const { posterUrl: capa } = atual.current;
      const novas = medidasDoProduto(medidas);
      const novo: Modelo3D = {
        glbUrl: guardarArquivo(restauranteSlug, arquivo, medidas),
        posterUrl: capa ?? modelo?.posterUrl ?? "",
        dimensoes: novas,
        validacaoEscala: "pendente",
        arHabilitado: false,
        origem: "restaurante",
        ...marcaDaFoto(medidas),
      };
      aoCalibrar?.(novas);
      onChange(atualizarModelo(novo, novas, medidas));
      return true;
    } catch (falha) {
      if (id === operacao.current) setErro(falha instanceof Error ? falha.message : "Não foi possível calibrar o modelo.");
      return false;
    } finally {
      if (id === operacao.current) setLendo(false);
    }
  }

  /**
   * Usa o GLB gerado a partir de uma foto do prato: mede o arquivo e grava as medidas no produto
   * (o modelo já nasce no tamanho real informado, então a conferência de escala passa).
   * DECISÃO: como na calibração, um USDZ enviado sai; o iPhone usa o gerado a partir deste GLB.
   */
  async function criarDaFoto(arquivo: File) {
    const id = ++operacao.current;
    setLendo(true);
    setErro(undefined);
    try {
      const { lerGlb } = await import("../services/leitor-modelo");
      const medidas = await lerGlb(arquivo);
      if (id !== operacao.current) return false;
      const { posterUrl: capa } = atual.current;
      const novas = medidasDoProduto(medidas);
      const novo: Modelo3D = {
        glbUrl: guardarArquivo(restauranteSlug, arquivo, medidas),
        posterUrl: capa ?? modelo?.posterUrl ?? "",
        dimensoes: novas,
        validacaoEscala: "pendente",
        arHabilitado: false,
        origem: "restaurante",
        ...marcaDaFoto(medidas),
      };
      aoCalibrar?.(novas);
      onChange(atualizarModelo(novo, novas, medidas));
      return true;
    } catch (falha) {
      if (id === operacao.current) setErro(falha instanceof Error ? falha.message : "Não foi possível usar o modelo gerado pela foto.");
      return false;
    } finally {
      if (id === operacao.current) setLendo(false);
    }
  }

  /**
   * Baixa e mede o GLB já salvo no cardápio, para calibrar sem reenviar o arquivo.
   * DECISÃO: o download só acontece quando a pessoa pede (o arquivo pode ter até 15 MB).
   */
  async function medirSalvo() {
    const url = modelo?.glbUrl;
    if (!url || glb) return;
    const id = ++operacao.current;
    setLendo(true);
    setErro(undefined);
    try {
      const resposta = await fetch(url, { credentials: "same-origin" });
      if (!resposta.ok) throw new Error("Não foi possível baixar o modelo salvo. Tente de novo.");
      const nome = decodeURIComponent(new URL(url, window.location.href).pathname.split("/").pop() || "modelo").replace(/.glb$/i, "");
      const arquivo = new File([await resposta.blob()], `${nome}.glb`, { type: "model/gltf-binary" });
      const { lerGlb } = await import("../services/leitor-modelo");
      const medidas = await lerGlb(arquivo);
      if (id === operacao.current) setSalvoBaixado({ url, arquivo, medidas });
    } catch (falha) {
      if (id === operacao.current) setErro(falha instanceof Error ? falha.message : "Não foi possível baixar o modelo salvo.");
    } finally {
      if (id === operacao.current) setLendo(false);
    }
  }

  /** Remove o modelo associado ao produto, incluindo seu USDZ. */
  function removerModelo() {
    operacao.current += 1;
    setLendo(false);
    setErro(undefined);
    onChange(undefined);
  }

  /** Remove o USDZ e reaplica o resultado disponível para o GLB. */
  function removerUsdz() {
    if (!modelo) return;
    setErro(undefined);
    const semUsdz: Modelo3D = {
      ...modelo,
      usdzUrl: undefined,
      validacaoEscala: modelo.validacaoEscala === "reprovada" ? "reprovada" : "pendente",
    };
    onChange(atualizarModelo(semUsdz, dimensoes, glb?.medidas));
  }

  /** Controla a oferta de AR para o produto. */
  function alterarAr(habilitado: boolean) {
    if (modelo && !motivoAr) onChange({ ...modelo, arHabilitado: habilitado });
  }

  return {
    modelo, glb, usdz, glbExpirado, usdzExpirado, conferencia, motivoAr,
    medidasPreenchidas: medidasValidas(dimensoes),
    erro, lendo, selecionar, removerModelo, removerUsdz, alterarAr, calibrar, medirSalvo, criarDaFoto,
    medidasParaCalibrar: fonteCalibracao?.medidas,
  };
}
