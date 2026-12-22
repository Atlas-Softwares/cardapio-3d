// Geometria do "prato da foto": um modelo 3D gerado no navegador a partir de uma foto do prato
// tirada de cima. O tampo recebe a foto (recortada no círculo do prato), a comida pode subir no
// centro numa curva suave e a lateral usa a cor da borda da foto. Tudo em metros (glTF), com o
// diâmetro e a altura reais: o AR (ar-scale fixo) mostra o prato no tamanho de verdade.

/** Medidas que a pessoa informa, em centímetros. */
export type MedidasPratoFoto = {
  /** Diâmetro do prato, de borda a borda. */
  diametroCm: number;
  /** Altura do prato vazio (da mesa até a borda). */
  alturaPratoCm: number;
  /** Quanto a comida sobe acima da borda, no centro (0 = comida rente ao prato). */
  alturaComidaCm: number;
};

/** Malha pronta para virar GLB. */
export type MalhaPrato = {
  posicoes: Float32Array<ArrayBuffer>;
  normais: Float32Array<ArrayBuffer>;
  uvs: Float32Array<ArrayBuffer>;
  indices: Uint32Array<ArrayBuffer>;
};

/** Limites aceitos (cm): cobrem de um pires a uma travessa e de um prato raso a uma tigela funda. */
export const LIMITES_PRATO_FOTO = {
  diametro: { min: 5, max: 80 },
  alturaPrato: { min: 0.3, max: 25 },
  alturaComida: { min: 0, max: 30 },
} as const;

/** Anéis do tampo (do centro à borda) e fatias em volta: suave o bastante sem pesar no celular. */
const ANEIS = 24;
const FATIAS = 64;
/** Até onde a comida ocupa o tampo (fração do raio); dali para fora é a aba do prato. */
const RAIO_COMIDA = 0.72;
/** Raio do pé do prato em relação à borda (a base é menor, como num prato de verdade). */
const RAIO_PE = 0.86;
/** Raio, na foto, de onde sai a cor da lateral (logo antes da borda recortada). */
const RAIO_COR_BORDA = 0.97;

/** Mensagem de erro para medidas fora do aceito, ou `undefined` quando estão certas. */
export function validarMedidasFoto(medidas: MedidasPratoFoto): string | undefined {
  const { diametro, alturaPrato, alturaComida } = LIMITES_PRATO_FOTO;
  const dentro = (valor: number, { min, max }: { min: number; max: number }) => Number.isFinite(valor) && valor >= min && valor <= max;
  if (!dentro(medidas.diametroCm, diametro)) return `O diâmetro precisa ficar entre ${diametro.min} e ${diametro.max} cm.`;
  if (!dentro(medidas.alturaPratoCm, alturaPrato)) return `A altura do prato precisa ficar entre ${alturaPrato.min} e ${alturaPrato.max} cm.`;
  if (!dentro(medidas.alturaComidaCm, alturaComida)) return `A altura da comida precisa ficar entre ${alturaComida.min} e ${alturaComida.max} cm.`;
  return undefined;
}

/** Perfil da comida: 1 no centro, cai em curva de cosseno até 0 em RAIO_COMIDA. */
export function perfilComida(t: number): number {
  return t >= RAIO_COMIDA ? 0 : 0.5 * (1 + Math.cos((Math.PI * t) / RAIO_COMIDA));
}

/** Monta a malha do prato com as medidas reais (posições em metros). */
export function gerarMalhaPrato(medidas: MedidasPratoFoto): MalhaPrato {
  const raio = medidas.diametroCm / 200;
  const alturaPrato = medidas.alturaPratoCm / 100;
  const alturaComida = medidas.alturaComidaCm / 100;

  const posicoes: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // Cada parte (tampo, lateral, fundo) tem vértices próprios: a quina entre elas fica nítida
  // (as normais suaves só se somam dentro da mesma parte).

  const vertice = (x: number, y: number, z: number, u: number, v: number) => {
    posicoes.push(x, y, z);
    uvs.push(u, v);
    return posicoes.length / 3 - 1;
  };
  // Triângulo com a face virada para `direcao` (inverte a ordem se precisar).
  const triangulo = (a: number, b: number, c: number, direcao: [number, number, number]) => {
    const p = (i: number) => [posicoes[i * 3], posicoes[i * 3 + 1], posicoes[i * 3 + 2]];
    const [pa, pb, pc] = [p(a), p(b), p(c)];
    const u = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const w = [pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const ok = n[0] * direcao[0] + n[1] * direcao[1] + n[2] * direcao[2] >= 0;
    indices.push(...(ok ? [a, b, c] : [a, c, b]));
  };
  const angulo = (j: number) => (2 * Math.PI * (j % FATIAS)) / FATIAS;
  // UV plano visto de cima: a parte de baixo da foto fica de frente para quem olha (+z).
  const uvDoTopo = (x: number, z: number): [number, number] => [0.5 + (0.5 * x) / raio, 0.5 + (0.5 * z) / raio];
  const uvDaBorda = (j: number): [number, number] =>
    [0.5 + 0.5 * RAIO_COR_BORDA * Math.cos(angulo(j)), 0.5 + 0.5 * RAIO_COR_BORDA * Math.sin(angulo(j))];

  // Tampo: centro + anéis, com a comida subindo no meio.
  const centro = vertice(0, alturaPrato + alturaComida * perfilComida(0), 0, 0.5, 0.5);
  const anel: number[][] = [];
  for (let i = 1; i <= ANEIS; i++) {
    const t = i / ANEIS;
    anel.push(Array.from({ length: FATIAS }, (_, j) => {
      const x = t * raio * Math.cos(angulo(j));
      const z = t * raio * Math.sin(angulo(j));
      return vertice(x, alturaPrato + alturaComida * perfilComida(t), z, ...uvDoTopo(x, z));
    }));
  }
  const cima: [number, number, number] = [0, 1, 0];
  for (let j = 0; j < FATIAS; j++) triangulo(centro, anel[0][(j + 1) % FATIAS], anel[0][j], cima);
  for (let i = 0; i < ANEIS - 1; i++) {
    for (let j = 0; j < FATIAS; j++) {
      const j1 = (j + 1) % FATIAS;
      triangulo(anel[i][j], anel[i][j1], anel[i + 1][j], cima);
      triangulo(anel[i][j1], anel[i + 1][j1], anel[i + 1][j], cima);
    }
  }

  // Lateral: da borda (raio cheio, na altura do prato) até o pé (raio menor, na mesa).
  const borda = Array.from({ length: FATIAS }, (_, j) =>
    vertice(raio * Math.cos(angulo(j)), alturaPrato, raio * Math.sin(angulo(j)), ...uvDaBorda(j)));
  const pe = Array.from({ length: FATIAS }, (_, j) =>
    vertice(RAIO_PE * raio * Math.cos(angulo(j)), 0, RAIO_PE * raio * Math.sin(angulo(j)), ...uvDaBorda(j)));
  for (let j = 0; j < FATIAS; j++) {
    const j1 = (j + 1) % FATIAS;
    const meio = angulo(j) + Math.PI / FATIAS;
    const fora: [number, number, number] = [Math.cos(meio), 0, Math.sin(meio)];
    triangulo(borda[j], borda[j1], pe[j], fora);
    triangulo(borda[j1], pe[j1], pe[j], fora);
  }

  // Fundo: disco do pé, virado para baixo.
  const centroFundo = vertice(0, 0, 0, ...uvDaBorda(0));
  const fundo = Array.from({ length: FATIAS }, (_, j) =>
    vertice(RAIO_PE * raio * Math.cos(angulo(j)), 0, RAIO_PE * raio * Math.sin(angulo(j)), ...uvDaBorda(j)));
  for (let j = 0; j < FATIAS; j++) triangulo(centroFundo, fundo[j], fundo[(j + 1) % FATIAS], [0, -1, 0]);

  return { posicoes: new Float32Array(posicoes), normais: calcularNormais(posicoes, indices), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
}

/** Normais suaves por vértice: soma das normais das faces vizinhas, normalizada. */
function calcularNormais(posicoes: number[], indices: number[]): Float32Array<ArrayBuffer> {
  const normais = new Float32Array(posicoes.length);
  for (let k = 0; k < indices.length; k += 3) {
    const [a, b, c] = [indices[k], indices[k + 1], indices[k + 2]];
    const u = [0, 1, 2].map((e) => posicoes[b * 3 + e] - posicoes[a * 3 + e]);
    const w = [0, 1, 2].map((e) => posicoes[c * 3 + e] - posicoes[a * 3 + e]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of [a, b, c]) for (let e = 0; e < 3; e++) normais[v * 3 + e] += n[e];
  }
  for (let v = 0; v < normais.length; v += 3) {
    const tamanho = Math.hypot(normais[v], normais[v + 1], normais[v + 2]) || 1;
    normais[v] /= tamanho;
    normais[v + 1] /= tamanho;
    normais[v + 2] /= tamanho;
  }
  return normais;
}
