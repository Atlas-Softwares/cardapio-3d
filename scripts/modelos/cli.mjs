import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { compressTexture } from "@gltf-transform/functions";
import {
  apoiarNaMesa, calcularEscalaUniforme, conferirDimensoes, escalarModelo, limitesModelo, medirModelo, orientarModelo,
} from "../../src/features/modelos-3d/models/escala.ts";
import { lerModelo, LIMITE_TEXTURA_PX, validarArquivo } from "../../src/features/modelos-3d/models/arquivo.ts";

/** Confere a escala e a posição da base no GLB serializado. */
async function conferirPublicacao(bytes, cadastro) {
  const doc = await validarArquivo(bytes);
  const { min, max } = limitesModelo(doc);
  const resultado = conferirDimensoes(medirModelo(doc), cadastro);
  const baseNaOrigem = [min[1], (min[0] + max[0]) / 2, (min[2] + max[2]) / 2]
    .every((desvio) => Math.abs(desvio) <= 0.000001);
  return { ...resultado, status: baseNaOrigem ? resultado.status : "reprovada", baseNaOrigem, bytes: bytes.length };
}

/** Carrega a entrada, valida a operação solicitada e imprime o resultado em JSON. */
async function executar() {
  const [comando, ...args] = process.argv.slice(2);
  const opcoesMedidas = { largura: { type: "string" }, profundidade: { type: "string" }, altura: { type: "string" } };
  const options = comando === "medir" ? {} : opcoesMedidas;
  if (comando === "calibrar") {
    options.saida = { type: "string" };
    options.rotacao = { type: "string" };
  }
  const { positionals, values } = parseArgs({ args, options, allowPositionals: true });
  const [entrada] = positionals;
  if (!entrada || !["medir", "calibrar", "validar"].includes(comando) ||
      positionals.length !== 1) {
    throw new Error("Informe exatamente um arquivo GLB de entrada.");
  }
  const bytes = await readFile(entrada);
  if (comando === "medir") {
    console.log(JSON.stringify(medirModelo(await lerModelo(bytes))));
    return;
  }
  const cadastro = {
    larguraCm: Number(values.largura), profundidadeCm: Number(values.profundidade), alturaCm: Number(values.altura),
  };
  let publicacao = bytes;
  if (comando === "calibrar") {
    if (!values.saida) throw new Error("Informe --saida <arquivo.glb>.");
    let doc = await lerModelo(bytes);
    if (values.rotacao !== undefined) {
      const rotacao = values.rotacao.split(",").map(Number);
      if (rotacao.length !== 4 || !(Math.abs(Math.hypot(...rotacao) - 1) <= 0.000001)) {
        throw new Error("Informe --rotacao como quaternion unitário x,y,z,w.");
      }
      doc = orientarModelo(doc, rotacao);
    }
    const fator = calcularEscalaUniforme(medirModelo(doc), cadastro);
    doc = apoiarNaMesa(escalarModelo(doc, fator));
    for (const textura of doc.getRoot().listTextures()) {
      if (textura.getSize()?.some((eixo) => eixo > LIMITE_TEXTURA_PX)) {
        const { default: encoder } = await import("sharp");
        await compressTexture(textura, { encoder, resize: [LIMITE_TEXTURA_PX, LIMITE_TEXTURA_PX] });
      }
    }
    publicacao = await new NodeIO().registerExtensions(ALL_EXTENSIONS).writeBinary(doc);
  }
  const resultado = await conferirPublicacao(publicacao, cadastro);
  console.log(JSON.stringify(resultado));
  if (resultado.status === "reprovada") {
    process.exitCode = 1;
  } else if (comando === "calibrar") {
    await writeFile(values.saida, publicacao);
  }
}

try {
  await executar();
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
