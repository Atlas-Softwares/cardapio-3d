import { getBounds, type Document, type vec3, type vec4 } from "@gltf-transform/core";
import type { DimensoesFisicas, ValidacaoEscala } from "../../../shared/types/modelo-3d";

// DECISÃO: tolerância relativa ao cadastro, aplicada independentemente em cada eixo.
export const TOLERANCIA_ESCALA = 0.02;
const eixos = ["larguraCm", "profundidadeCm", "alturaCm"] as const;

/** Mede a cena principal de um modelo estático em coordenadas de mundo. */
export function limitesModelo(doc: Document) {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const animado = root.listAnimations().length > 0 || root.listSkins().length > 0 ||
    root.listMeshes().some((mesh) => mesh.listPrimitives().some((p) => p.listTargets().length > 0));
  if (!scene || animado || root.listExtensionsUsed().some((ext) => ext.extensionName === "EXT_mesh_gpu_instancing")) {
    throw new Error("Forneça uma cena estática, sem animação, morph targets, skin ou instâncias GPU.");
  }
  const limites = getBounds(scene);
  if (![...limites.min, ...limites.max].every(Number.isFinite)) {
    throw new Error("A cena principal não tem geometria mensurável.");
  }
  return limites;
}

/** Retorna as dimensões X/Z/Y em centímetros. */
export function medirModelo(doc: Document): DimensoesFisicas {
  const { min, max } = limitesModelo(doc);
  return {
    larguraCm: (max[0] - min[0]) * 100,
    profundidadeCm: (max[2] - min[2]) * 100,
    alturaCm: (max[1] - min[1]) * 100,
  };
}

/** Confere se todos os eixos têm dimensões positivas e finitas. */
function dimensoesValidas(dimensoes: DimensoesFisicas): boolean {
  return eixos.every((eixo) => Number.isFinite(dimensoes[eixo]) && dimensoes[eixo] > 0);
}

/** Compara cada eixo com o cadastro e retorna a situação da conferência do arquivo. */
export function conferirDimensoes(
  medidas: DimensoesFisicas,
  cadastro: DimensoesFisicas,
  tolerancia = TOLERANCIA_ESCALA,
) {
  if (!dimensoesValidas(cadastro) || !Number.isFinite(tolerancia) || tolerancia < 0) {
    throw new Error("Informe medidas cadastradas positivas e finitas e uma tolerância não negativa.");
  }
  const resultados = eixos.map((eixo) => {
    const erroRelativo = Math.abs(medidas[eixo] - cadastro[eixo]) / cadastro[eixo];
    return { eixo, medidoCm: medidas[eixo], esperadoCm: cadastro[eixo], erroRelativo, aprovado: erroRelativo <= tolerancia + Number.EPSILON };
  });
  const status: Extract<ValidacaoEscala, "validada-arquivo" | "reprovada"> =
    dimensoesValidas(medidas) && resultados.every(({ aprovado }) => aprovado) ? "validada-arquivo" : "reprovada";
  return { status, eixos: resultados };
}

// DECISÃO: acima de 10% de diferença em alguma medida, o painel destaca o aviso na lista de
// produtos (ESCOPO §3): costuma ser unidade errada na exportação ou medida digitada errada.
export const LIMITE_AVISO_DIVERGENCIA = 0.1;

/** Medida com a maior diferença entre o arquivo e o cadastro, se passar do limite do aviso. */
export function maiorDivergencia(
  medidas: DimensoesFisicas,
  cadastro: DimensoesFisicas,
  limite = LIMITE_AVISO_DIVERGENCIA,
) {
  if (!dimensoesValidas(cadastro)) return null;
  const pior = conferirDimensoes(medidas, cadastro).eixos
    .reduce((a, b) => (b.erroRelativo > a.erroRelativo || Number.isNaN(b.erroRelativo) ? b : a));
  // Exatamente no limite (ex.: 30,8 cm para 28 cm) não avisa, apesar do arredondamento.
  return Number.isNaN(pior.erroRelativo) || pior.erroRelativo > limite + 1e-9 ? pior : null;
}

/** Obtém um fator uniforme pelo eixo de maior dimensão cadastrada. */
export function calcularEscalaUniforme(medidas: DimensoesFisicas, cadastro: DimensoesFisicas): number {
  if (!dimensoesValidas(medidas) || !dimensoesValidas(cadastro)) {
    throw new Error("Informe dimensões positivas e finitas em todos os eixos.");
  }
  // DECISÃO: fixar a maior dimensão física. Os outros eixos passam pela conferência de tolerância.
  const maiorEixo = eixos.reduce((maior, eixo) => cadastro[eixo] > cadastro[maior] ? eixo : maior);
  return cadastro[maiorEixo] / medidas[maiorEixo];
}

/**
 * Aplica a transformação acima dos nós existentes, no próprio documento (e o devolve).
 * DECISÃO: sem cópia. O cloneDocument de @gltf-transform/functions traz o ndarray-ops, que usa
 * Function(...) ao carregar: a CSP do site (sem unsafe-eval) bloqueia e derrubava a ficha do
 * produto no painel. Quem precisar do original deve ler o arquivo de novo.
 */
function transformarCena(doc: Document, configurar: (raiz: ReturnType<Document["createNode"]>) => void): Document {
  for (const cena of doc.getRoot().listScenes()) {
    const filhos = cena.listChildren();
    const raiz = doc.createNode("Transformação de preparo");
    configurar(raiz);
    cena.addChild(raiz);
    for (const filho of filhos) {
      cena.removeChild(filho);
      raiz.addChild(filho);
    }
  }
  return doc;
}

/** Rotaciona o modelo por um quaternion unitário (no próprio documento). */
export function orientarModelo(doc: Document, rotacao: vec4): Document {
  return transformarCena(doc, (raiz) => raiz.setRotation(rotacao));
}

/** Aplica a mesma escala em X, Y e Z, preservando as proporções. */
export function escalarModelo(doc: Document, fator: number): Document {
  if (!Number.isFinite(fator) || fator <= 0) throw new Error("Fator de escala inválido.");
  return transformarCena(doc, (raiz) => raiz.setScale([fator, fator, fator]));
}

// DECISÃO: meio milímetro de folga para considerar a base já apoiada (invisível na mesa).
const FOLGA_APOIO_M = 0.0005;

/** Diz se a base da cena principal já está em Y = 0 e centralizada em X e Z. */
export function estaApoiadoNaMesa(doc: Document, folga = FOLGA_APOIO_M): boolean {
  const { min, max } = limitesModelo(doc);
  return [min[1], (min[0] + max[0]) / 2, (min[2] + max[2]) / 2].every((desvio) => Math.abs(desvio) <= folga);
}

/** Centraliza a base em X e Z e coloca o ponto mais baixo da cena principal em Y = 0. */
export function apoiarNaMesa(doc: Document): Document {
  const { min, max } = limitesModelo(doc);
  const ajuste: vec3 = [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2];
  return transformarCena(doc, (raiz) => raiz.setTranslation(ajuste));
}
