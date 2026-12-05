import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Modelo3D } from "@/shared/types/modelo-3d";
import { atualizarModelo, conferirGlb, medidasValidas } from "../models/conferencia-escala";
import type { PropsEditorModelo3D } from "../models/editor-modelo-3d";
import { consultarArquivo, guardarArquivo } from "../services/arquivos-sessao";

/** Coordena a edição de arquivos, a conferência e o valor controlado pelo formulário. */
export function useEditorModelo3D({ restauranteSlug, dimensoes, valor, onChange, posterUrl }: PropsEditorModelo3D) {
  const [erro, setErro] = useState<string>();
  const [lendo, setLendo] = useState(false);
  const operacao = useRef(0);
  const glb = consultarArquivo(restauranteSlug, valor?.glbUrl);
  const usdz = consultarArquivo(restauranteSlug, valor?.usdzUrl);
  const glbExpirado = Boolean(valor?.glbUrl.startsWith("blob:") && !glb?.medidas);
  const usdzExpirado = Boolean(valor?.usdzUrl?.startsWith("blob:") && (!usdz || usdz.medidas));
  const modelo = valor?.glbUrl.trim() && !glbExpirado
    ? atualizarModelo(valor, dimensoes, glb?.medidas)
    : undefined;
  const conferencia = conferirGlb(glb?.medidas, dimensoes);
  const motivoAr = !modelo || usdzExpirado
    ? "Selecione arquivos válidos para habilitar AR."
    : !medidasValidas(dimensoes)
      ? "Preencha largura, profundidade e altura com medidas positivas."
      : modelo.validacaoEscala === "reprovada"
        ? "Corrija a escala do GLB para habilitar AR."
        : undefined;
  const podeConfirmar = Boolean(modelo && !motivoAr);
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

  /** Registra ou retira a confirmação expressa do teste físico. */
  function confirmarAparelho(confirmou: boolean) {
    if (!modelo || !podeConfirmar) return;
    const validacaoEscala = confirmou ? "validada-aparelho" : "pendente";
    onChange(atualizarModelo({ ...modelo, validacaoEscala }, dimensoes, glb?.medidas));
  }

  return {
    modelo, glb, usdz, glbExpirado, usdzExpirado, conferencia, motivoAr, podeConfirmar,
    erro, lendo, selecionar, removerModelo, removerUsdz, alterarAr, confirmarAparelho,
  };
}
