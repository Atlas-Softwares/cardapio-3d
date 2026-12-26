// Situação de cada produto na lista do painel (docs/DESIGN.md, seções 5 e 7):
// diz ao dono do restaurante, em linguagem simples, o que falta para o prato aparecer
// em 3D na mesa do cliente.
import { formatarCm, formatarPercentual, NOME_MEDIDA } from "@/features/admin-modelo-3d/models/texto-escala";
import { maiorDivergencia } from "@/features/modelos-3d/models/escala";

import type { ProdutoPainel } from "./painel";

/** As situações possíveis, da mais resolvida à mais simples. */
export type SituacaoProduto =
  | "testado-no-celular"
  | "falta-testar"
  | "revise-a-escala"
  | "arquivo-com-problema"
  | "falta-o-modelo"
  | "so-com-foto";

/** Tom visual da situação (cores de status dos tokens). */
export type TomSituacao = "sucesso" | "info" | "atencao" | "erro" | "neutro";

/** Texto e tom de cada situação. */
export const SITUACOES: Record<SituacaoProduto, { texto: string; tom: TomSituacao }> = {
  "testado-no-celular": { texto: "Testado no celular", tom: "sucesso" },
  "falta-testar": { texto: "Falta testar no celular", tom: "info" },
  "revise-a-escala": { texto: "Revise a escala", tom: "atencao" },
  "arquivo-com-problema": { texto: "Arquivo com problema", tom: "erro" },
  "falta-o-modelo": { texto: "Falta o modelo 3D", tom: "info" },
  "so-com-foto": { texto: "Só com foto", tom: "neutro" },
};

/** Diz se as três medidas do prato foram cadastradas (todas maiores que zero). */
function temMedidas(produto: ProdutoPainel): boolean {
  const medidas = produto.dimensoes ?? produto.modelo?.dimensoes;
  return Boolean(medidas && medidas.larguraCm > 0 && medidas.profundidadeCm > 0 && medidas.alturaCm > 0);
}

/**
 * Calcula a situação do produto.
 * DECISÃO: escala "pendente" (ainda não conferida, ou USDZ sem medição) conta como
 * "Falta testar no celular": o cardápio já mostra o 3D e o teste no aparelho resolve.
 * DECISÃO: sem modelo, o produto com medidas cadastradas está a caminho do 3D
 * ("Falta o modelo 3D"); sem medidas, ficou de propósito "Só com foto".
 */
export function situacaoDoProduto(produto: ProdutoPainel): SituacaoProduto {
  const modelo = produto.modelo;
  if (!modelo) return temMedidas(produto) ? "falta-o-modelo" : "so-com-foto";
  if (modelo.glbUrl.trim() === "") return "arquivo-com-problema";
  if (modelo.validacaoEscala === "reprovada") return "revise-a-escala";
  if (modelo.validacaoEscala === "validada-aparelho") return "testado-no-celular";
  return "falta-testar";
}

/**
 * Aviso da lista quando o arquivo 3D salvo diverge mais de 10% do cadastro em alguma medida
 * (medidas lidas pelo servidor no envio). Ex.: "O arquivo 3D mede 2.800 cm de largura e o
 * cadastro diz 28 cm (diferença de 9.900%). Confira as medidas ou a unidade do arquivo."
 * Sem modelo, sem medidas lidas ou dentro do limite, devolve null.
 */
export function avisoDeDivergencia(produto: ProdutoPainel): string | null {
  const modelo = produto.modelo;
  const cadastro = produto.dimensoes ?? modelo?.dimensoes;
  if (!modelo?.medidasArquivo || !cadastro) return null;
  const pior = maiorDivergencia(modelo.medidasArquivo, cadastro);
  if (!pior) return null;
  const diferenca = Number.isFinite(pior.erroRelativo) ? ` (diferença de ${formatarPercentual(pior.erroRelativo)})` : "";
  return `O arquivo 3D mede ${formatarCm(pior.medidoCm)} de ${NOME_MEDIDA[pior.eixo].toLowerCase()} e o cadastro diz ` +
    `${formatarCm(pior.esperadoCm)}${diferenca}. Confira as medidas ou a unidade em que o arquivo foi exportado.`;
}

/**
 * Resumo do topo da lista, ex.: "2 testados no celular · 1 falta testar · 1 precisa de atenção".
 * Partes com zero somem; sem nenhuma parte, devolve null.
 */
export function resumoDasSituacoes(produtos: ProdutoPainel[]): string | null {
  const contagem = { testados: 0, faltam: 0, atencao: 0 };
  for (const produto of produtos) {
    const situacao = situacaoDoProduto(produto);
    if (situacao === "testado-no-celular") contagem.testados += 1;
    else if (situacao === "falta-testar") contagem.faltam += 1;
    else if (situacao === "revise-a-escala" || situacao === "arquivo-com-problema") contagem.atencao += 1;
  }
  const partes = [
    contagem.testados && `${contagem.testados} ${contagem.testados === 1 ? "testado" : "testados"} no celular`,
    contagem.faltam && `${contagem.faltam} ${contagem.faltam === 1 ? "falta" : "faltam"} testar`,
    contagem.atencao && `${contagem.atencao} ${contagem.atencao === 1 ? "precisa" : "precisam"} de atenção`,
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}
