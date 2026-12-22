import { useState } from "react";

import { atualizarModelo, medidasValidas } from "../models/conferencia-escala";
import type { PropsTesteNoCelular } from "../models/editor-modelo-3d";
import { consultarArquivo } from "../services/arquivos-sessao";

/** Resposta à pergunta "O tamanho bateu com o prato real?". */
export type RespostaTeste = "sim" | "nao";

/**
 * Coordena a etapa 4: diz se o teste pode ser feito agora e registra a resposta.
 * Honestidade: "Testado no celular" (validada-aparelho) só existe depois do "Sim, bateu"
 * tocado pela pessoa, com o arquivo já salvo e com o tamanho conferido.
 */
export function useTesteNoCelular({ restauranteSlug, publicado, dimensoes, valor, onChange }: PropsTesteNoCelular) {
  const [negou, setNegou] = useState(false);
  const glb = consultarArquivo(restauranteSlug, valor?.glbUrl);
  const arquivoNaoSalvo = Boolean(valor?.glbUrl.startsWith("blob:") || valor?.usdzUrl?.startsWith("blob:"));
  const motivo = !valor?.glbUrl.trim()
    ? "Envie o arquivo 3D na etapa 3 para fazer o teste."
    : !medidasValidas(dimensoes)
      ? "Preencha as medidas do prato na etapa 2 para fazer o teste."
      : valor.validacaoEscala === "reprovada"
        ? "Primeiro resolva o tamanho do arquivo na etapa 3."
        : !publicado || arquivoNaoSalvo
          // O celular abre a página pública, que só tem o que já foi salvo.
          ? "Salve o produto antes: o celular mostra a versão salva do cardápio."
          : undefined;
  const resposta: RespostaTeste | undefined = valor?.validacaoEscala === "validada-aparelho" ? "sim" : negou ? "nao" : undefined;

  /** Registra o resultado do teste físico. */
  function responder(bateu: boolean) {
    if (!valor || motivo) return;
    setNegou(!bateu);
    // DECISÃO: "Não, ficou diferente" desliga o "Ver na minha mesa", para ninguém ver o prato
    // no tamanho errado; o prato continua no cardápio com a foto.
    onChange(atualizarModelo(
      bateu ? { ...valor, validacaoEscala: "validada-aparelho" } : { ...valor, validacaoEscala: "pendente", arHabilitado: false },
      dimensoes,
      glb?.medidas,
    ));
  }

  return { motivo, resposta, responder };
}
