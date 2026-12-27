// Mede o pico de memória e o tempo do envio de um GLB grande no servidor (otimizar + medir),
// para decidir se o limite de entrada pode subir de 15 MB (docs/MODELOS.md, "Limite de entrada").
// Não muda o limite: chama otimizarGlb com um limite de entrada só desta medição.
//
// Uso (um processo por medição, para o pico não misturar a geração com o envio):
//   node --import ./scripts/db/servidor.mjs scripts/modelos/medir-ram.mjs gerar 40 <arquivo.glb> [suave|ruido]
//   node --import ./scripts/db/servidor.mjs scripts/modelos/medir-ram.mjs medir <arquivo.glb>
import { readFile, writeFile } from "node:fs/promises";
import { Document, NodeIO } from "@gltf-transform/core";
import sharp from "sharp";

/** Bytes de cada vértice: posição e normal (12 + 12), UV (8) e dois triângulos de índices (24). */
const BYTES_POR_VERTICE = 56;
/** Texturas de 4096 px como as de um escaneamento (cor, normal, oclusão e rugosidade). */
const TEXTURAS = 4;

/**
 * Textura de 4096 px em JPEG, diferente por semente (o dedup não junta): ondas suaves com um
 * grão leve, para o JPEG ficar perto do de uma foto de comida (alguns MB, não ruído puro).
 */
async function textura(semente, perfil) {
  const px = 4096;
  const bruto = Buffer.alloc(px * px * 3);
  // Perfil "ruido": pior caso de textura (foto muito detalhada), cerca de 11 MB por textura.
  if (perfil === "ruido") {
    for (let i = 0; i < bruto.length; i++) bruto[i] = (i * (37 + semente * 2) + (i >> 12) * (11 + semente)) % 251;
    return new Uint8Array(await sharp(bruto, { raw: { width: px, height: px, channels: 3 } }).jpeg({ quality: 90 }).toBuffer());
  }
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const onda = 60 * Math.sin(x / (40 + semente * 7)) * Math.cos(y / (55 + semente * 5));
    const grao = ((x * 7919 + y * 104729 + semente * 31) % 17) - 8;
    const i = (y * px + x) * 3;
    bruto[i] = 140 + onda + grao;
    bruto[i + 1] = 110 + onda / 2 + grao;
    bruto[i + 2] = 80 - onda / 3 + grao;
  }
  return new Uint8Array(await sharp(bruto, { raw: { width: px, height: px, channels: 3 } }).jpeg({ quality: 90 }).toBuffer());
}

/** Gera um GLB de escaneamento com cerca de `mb` MB: 4 texturas de 4096 px e a malha preenche o resto. */
async function gerar(mb, destino, perfil = "suave") {
  const imagens = await Promise.all(Array.from({ length: TEXTURAS }, (_, i) => textura(i, perfil)));
  const bytesTexturas = imagens.reduce((soma, imagem) => soma + imagem.length, 0);
  const lado = Math.max(16, Math.floor(Math.sqrt(Math.max(0, mb * 1e6 - bytesTexturas) / BYTES_POR_VERTICE)));
  const doc = new Document();
  const buffer = doc.createBuffer();
  const n = lado * lado;
  const pos = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < lado; i++) for (let j = 0; j < lado; j++) {
    const k = i * lado + j;
    const x = (i / (lado - 1) - 0.5) * 0.28;
    const z = (j / (lado - 1) - 0.5) * 0.28;
    const r = Math.min(1, Math.hypot(x, z) / 0.14);
    // Prato de 28 cm com a comida em cúpula de 6 cm, fora do centro e flutuando, como sai do app.
    pos.set([x + 0.4, 0.06 * Math.max(0, 1 - r * r) + 0.25, z - 0.3], k * 3);
    normal.set([0, 1, 0], k * 3);
    uv.set([i / (lado - 1), j / (lado - 1)], k * 2);
  }
  const indices = new Uint32Array((lado - 1) * (lado - 1) * 6);
  let p = 0;
  for (let i = 0; i < lado - 1; i++) for (let j = 0; j < lado - 1; j++) {
    const k = i * lado + j;
    indices.set([k, k + 1, k + lado, k + 1, k + lado + 1, k + lado], p);
    p += 6;
  }
  const [cor, mapaNormal, oclusao, rugosidade] = imagens.map((imagem, i) =>
    doc.createTexture(`scan-${i}`).setImage(imagem).setMimeType("image/jpeg"));
  const material = doc.createMaterial("scan").setBaseColorTexture(cor).setNormalTexture(mapaNormal)
    .setOcclusionTexture(oclusao).setMetallicRoughnessTexture(rugosidade);
  const acessor = (tipo, array) => doc.createAccessor().setType(tipo).setArray(array).setBuffer(buffer);
  const primitiva = doc.createPrimitive().setMaterial(material)
    .setAttribute("POSITION", acessor("VEC3", pos)).setAttribute("NORMAL", acessor("VEC3", normal))
    .setAttribute("TEXCOORD_0", acessor("VEC2", uv)).setIndices(acessor("SCALAR", indices));
  doc.createScene().addChild(doc.createNode("scan").setMesh(doc.createMesh().addPrimitive(primitiva)));
  const bytes = await new NodeIO().writeBinary(doc);
  await writeFile(destino, bytes);
  console.log(JSON.stringify({ arquivo: destino, perfil, mb: +(bytes.length / 1e6).toFixed(1), vertices: n, texturas: TEXTURAS }));
}

/** Mede o caminho do servidor: ler o arquivo, otimizar e medir (como lerGlbOtimizado e validarUploadGlb). */
async function medir(origem) {
  const { otimizarGlb } = await import("../../src/server/modelos/otimizar-glb.ts");
  const { validarUploadGlb } = await import("../../src/server/modelos/validar-upload.ts");
  global.gc?.();
  const base = process.memoryUsage().rss;
  let pico = base;
  const amostra = setInterval(() => { pico = Math.max(pico, process.memoryUsage().rss); }, 5);
  const inicio = performance.now();
  const entrada = new Uint8Array(await readFile(origem));
  const resultado = await otimizarGlb(entrada, Number.POSITIVE_INFINITY);
  // Acima de 15 MB depois de otimizar, a validação final recusa: registra em vez de parar.
  const conferido = await validarUploadGlb(resultado.bytes, { larguraCm: 28, profundidadeCm: 28, alturaCm: 6 })
    .catch((erro) => ({ validacaoEscala: `recusado: ${erro.message}` }));
  const segundos = (performance.now() - inicio) / 1000;
  clearInterval(amostra);
  // maxRSS (em KiB) pega o pico real, inclusive o que a amostragem perdeu entre dois intervalos.
  pico = Math.max(pico, process.resourceUsage().maxRSS * 1024);
  console.log(JSON.stringify({
    entradaMb: +(entrada.length / 1e6).toFixed(1),
    saidaMb: +(resultado.bytesDepois / 1e6).toFixed(1),
    picoRssMb: Math.round(pico / 1e6),
    acimaDaBaseMb: Math.round((pico - base) / 1e6),
    segundos: +segundos.toFixed(1),
    texturasReduzidas: resultado.texturasReduzidas,
    escala: conferido.validacaoEscala,
  }));
}

const [modo, ...args] = process.argv.slice(2);
if (modo === "gerar") await gerar(Number(args[0]), args[1], args[2]);
else if (modo === "medir") await medir(args[0]);
else throw new Error("Uso: medir-ram.mjs gerar <mb> <arquivo.glb> | medir <arquivo.glb>");
