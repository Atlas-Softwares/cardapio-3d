import { Document } from "@gltf-transform/core";
import { normals } from "@gltf-transform/functions";

const segmentos = 96;

/** Gera a malha circular do prato e 16 marcas espaçadas a 5 cm ao longo da aba. */
export async function gerarPratoTeste() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const porcelana = doc.createMaterial("Porcelana — recurso de teste")
    .setBaseColorFactor([0.89, 0.88, 0.80, 1]).setMetallicFactor(0);
  const tinta = doc.createMaterial("Marcas de escala — recurso de teste")
    .setBaseColorFactor([0.07, 0.16, 0.20, 1]).setMetallicFactor(0);
  const prato = doc.createMesh("Prato de teste de 28 cm");

  /** Adiciona uma superfície indexada com posições em metros. */
  function adicionarSuperficie(posicoes: number[], indices: number[], material: typeof porcelana) {
    prato.addPrimitive(doc.createPrimitive().setMaterial(material)
      .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setBuffer(buffer)
        .setArray(new Float32Array(posicoes)))
      .setIndices(doc.createAccessor().setType("SCALAR").setBuffer(buffer)
        .setArray(new Uint16Array(indices))));
  }

  // Perfil da base ao centro interno, passando pela borda externa e pela aba.
  const perfil = [
    [0, 0], [0.087, 0], [0.091, 0.003], [0.097, 0.006],
    [0.113, 0.019], [0.137, 0.023], [0.14, 0.02495], [0.117, 0.02495],
    [0.095, 0.012], [0.086, 0.009], [0, 0.009],
  ];
  const posicoes: number[] = [];
  const indices: number[] = [];
  for (const [anel, [raio, y]] of perfil.entries()) {
    for (let i = 0; i < segmentos; i++) {
      const angulo = i * 2 * Math.PI / segmentos;
      posicoes.push(raio * Math.cos(angulo), y, raio * Math.sin(angulo));
      if (anel === perfil.length - 1) continue;
      const a = anel * segmentos + i;
      const b = anel * segmentos + (i + 1) % segmentos;
      if (anel > 0) indices.push(a, a + segmentos, b);
      if (anel < perfil.length - 2) indices.push(b, a + segmentos, b + segmentos);
    }
  }
  adicionarSuperficie(posicoes, indices, porcelana);

  const marcas: number[] = [];
  const faces: number[] = [];
  const quantidade = 16;
  const raioMarcas = quantidade * 0.05 / (2 * Math.PI);
  for (let i = 0; i < quantidade; i++) {
    const angulo = i * 2 * Math.PI / quantidade;
    const primeira = marcas.length / 3;
    for (const [radial, tangencial] of [[-0.005, -0.001], [0.005, -0.001], [0.005, 0.001], [-0.005, 0.001]]) {
      marcas.push(
        (raioMarcas + radial) * Math.cos(angulo) - tangencial * Math.sin(angulo),
        0.025,
        (raioMarcas + radial) * Math.sin(angulo) + tangencial * Math.cos(angulo),
      );
    }
    faces.push(primeira, primeira + 2, primeira + 1, primeira, primeira + 3, primeira + 2);
  }
  // Mantém as marcas ligeiramente acima da aba para evitar sobreposição de superfícies.
  adicionarSuperficie(marcas, faces, tinta);
  doc.createScene("Demonstração").addChild(doc.createNode("Prato de teste de escala — 28 cm").setMesh(prato));
  await doc.transform(normals());
  return doc;
}
