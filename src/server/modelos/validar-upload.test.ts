import "server-only";
import { NodeIO } from "@gltf-transform/core";
import { gerarPratoTeste } from "../../features/modelos-3d/models/prato-teste";
import { zipArmazenado } from "../../test/zip-armazenado";
import { describe, expect, it } from "vitest";
import { MARCA_PRATO_DA_FOTO } from "../../features/modelos-3d/models/leitura-arquivo";
import { otimizarGlb } from "./otimizar-glb";
import { validarUploadGlb, validarUploadUsdz } from "./validar-upload";

const medidas = { larguraCm: 28, profundidadeCm: 28, alturaCm: 2.5 };

/** Encapsula payload JSON em um GLB v2 alinhado. */
function glbJson(json: object) {
  const conteudo = new TextEncoder().encode(JSON.stringify(json));
  const tamanho = Math.ceil(conteudo.length / 4) * 4;
  const bytes = new Uint8Array(20 + tamanho);
  const cabecalho = new DataView(bytes.buffer);
  cabecalho.setUint32(0, 0x46546c67, true);
  cabecalho.setUint32(4, 2, true);
  cabecalho.setUint32(8, bytes.length, true);
  cabecalho.setUint32(12, tamanho, true);
  cabecalho.setUint32(16, 0x4e4f534a, true);
  bytes.fill(0x20, 20);
  bytes.set(conteudo, 20);
  return bytes;
}

describe("validação de upload", () => {
  it("confere as dimensões do GLB válido e reprova quando a medida cadastrada diverge", async () => {
    const bytes = await new NodeIO().writeBinary(await gerarPratoTeste());
    const valido = await validarUploadGlb(bytes, medidas);
    expect(valido.validacaoEscala).toBe("validada-arquivo");
    expect(valido.medidasArquivo.larguraCm).toBeCloseTo(28);
    expect(valido.medidasArquivo.profundidadeCm).toBeCloseTo(28);
    expect(valido.medidasArquivo.alturaCm).toBeCloseTo(2.5);
    await expect(validarUploadGlb(bytes, { ...medidas, larguraCm: 40 })).resolves.toMatchObject({
      validacaoEscala: "reprovada",
    });
  });

  it("guarda nas medidas do arquivo a marca do prato da foto, mesmo depois da otimização", async () => {
    const doc = await gerarPratoTeste();
    doc.getRoot().listScenes()[0].setExtras({ [MARCA_PRATO_DA_FOTO]: true });
    const enviado = await new NodeIO().writeBinary(doc);
    const { bytes } = await otimizarGlb(enviado);
    const { medidasArquivo } = await validarUploadGlb(bytes, medidas);
    expect(medidasArquivo.pratoDaFoto).toBe(true);
    expect(medidasArquivo.larguraCm).toBeCloseTo(28);
    const comum = await validarUploadGlb(await new NodeIO().writeBinary(await gerarPratoTeste()), medidas);
    expect(comum.medidasArquivo).not.toHaveProperty("pratoDaFoto");
  });

  it("recusa GLB e USDZ sem assinatura", async () => {
    const bytes = new Uint8Array(64);
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/assinatura/);
    expect(() => validarUploadUsdz(bytes)).toThrow(/ZIP/);
  });

  it("recusa arquivos acima de 15 MB antes de analisá-los", async () => {
    const bytes = new Uint8Array(15_000_001);
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/15 MB/);
    expect(() => validarUploadUsdz(bytes)).toThrow(/15 MB/);
  });

  it("recusa GLB com imagem externa", async () => {
    const bytes = glbJson({ asset: { version: "2.0" }, images: [{ uri: "https://example.invalid/map.png" }] });
    await expect(validarUploadGlb(bytes, medidas)).rejects.toThrow(/external|incorporar/i);
  });

  it("recusa assinatura ZIP isolada sem diretório válido", () => {
    expect(() => validarUploadUsdz(Uint8Array.of(0x50, 0x4b, 0x03, 0x04))).toThrow(/ZIP/);
  });
});

describe("estrutura do USDZ", () => {
  it("aceita entradas armazenadas distintas", () => {
    expect(() => validarUploadUsdz(zipArmazenado("prato.usda", "texturas/cor.png").bytes)).not.toThrow();
  });

  it("aceita até 1.024 entradas e rejeita excesso", () => {
    const nomes = Array.from({ length: 1024 }, (_, indice) => `texturas/image-${indice}.png`);
    expect(() => validarUploadUsdz(zipArmazenado(...nomes).bytes)).not.toThrow();
    expect(() => validarUploadUsdz(zipArmazenado(...nomes, "prato.usda").bytes)).toThrow("1.024");
  });

  it("limita a soma descompactada mesmo quando o arquivo em si tem menos de 15 MB", () => {
    const pacote = zipArmazenado("prato.usda", "outra.usda");
    const preenchimento = 9_000_000;
    const bytes = new Uint8Array(pacote.bytes.length + preenchimento);
    bytes.set(pacote.bytes.subarray(0, pacote.inicio));
    bytes.set(pacote.bytes.subarray(pacote.inicio), pacote.inicio + preenchimento);
    const dados = new DataView(bytes.buffer);
    dados.setUint32(pacote.fim + preenchimento + 16, pacote.inicio + preenchimento, true);
    for (const [local, central] of [[0, pacote.inicio], [41, pacote.inicio + 56]]) {
      dados.setUint32(local + 18, 8_000_000, true);
      dados.setUint32(local + 22, 8_000_000, true);
      dados.setUint32(central + preenchimento + 20, 8_000_000, true);
      dados.setUint32(central + preenchimento + 24, 8_000_000, true);
    }
    expect(() => validarUploadUsdz(bytes)).toThrow(/descompactado excede 15 MB/);
  });

  it.each(["../prato.usda", "/prato.usda", "pasta:prato.usda", "pasta\\prato.usda", "pasta/./prato.usda"])(
    "rejeita o caminho %s",
    (nome) => expect(() => validarUploadUsdz(zipArmazenado(nome).bytes)).toThrow(/Caminho/),
  );

  it("rejeita nomes duplicados", () => {
    expect(() => validarUploadUsdz(zipArmazenado("prato.usda", "prato.usda").bytes)).toThrow(/Caminho/);
  });

  it.each([
    [4, 1], [6, 1], [8, 0], [10, 0], [12, 0], [16, 1], [20, 1],
  ])("rejeita campo inválido no diretório final (offset %i)", (offset, valor) => {
    const { bytes, dados, fim } = zipArmazenado("prato.usda");
    dados.setUint16(fim + offset, valor, true);
    expect(() => validarUploadUsdz(bytes)).toThrow(/Diretório/);
  });

  it.each([
    [8, 1], [10, 8], [20, 2], [30, 255], [34, 1], [42, 65535],
  ])("rejeita campo inválido na entrada central (offset %i)", (offset, valor) => {
    const { bytes, dados, inicio } = zipArmazenado("prato.usda");
    dados.setUint16(inicio + offset, valor, true);
    expect(() => validarUploadUsdz(bytes)).toThrow(/Cabeçalho/);
  });

  it.each([
    [6, 1], [8, 8], [18, 2], [22, 2], [26, 1],
  ])("rejeita divergência no cabeçalho local (offset %i)", (offset, valor) => {
    const { bytes, dados } = zipArmazenado("prato.usda");
    dados.setUint16(offset, valor, true);
    expect(() => validarUploadUsdz(bytes)).toThrow(/Cabeçalho/);
  });

  it("rejeita assinatura central inválida e entrada truncada", () => {
    const assinatura = zipArmazenado("prato.usda");
    assinatura.dados.setUint32(assinatura.inicio, 0, true);
    expect(() => validarUploadUsdz(assinatura.bytes)).toThrow(/Entrada/);
    const truncado = zipArmazenado("prato.usda");
    truncado.dados.setUint16(truncado.fim + 8, 2, true);
    truncado.dados.setUint16(truncado.fim + 10, 2, true);
    expect(() => validarUploadUsdz(truncado.bytes)).toThrow(/Entrada/);
  });

  it("rejeita nome divergente, link simbólico e dados além do diretório", () => {
    const divergente = zipArmazenado("prato.usda");
    divergente.bytes[30] = 88;
    expect(() => validarUploadUsdz(divergente.bytes)).toThrow(/Caminho/);
    const link = zipArmazenado("prato.usda");
    link.dados.setUint32(link.inicio + 38, 0xa0000000, true);
    expect(() => validarUploadUsdz(link.bytes)).toThrow(/Caminho/);
    const dados = zipArmazenado("prato.usda");
    dados.dados.setUint16(28, 100, true);
    expect(() => validarUploadUsdz(dados.bytes)).toThrow(/conteúdo/);
  });

  it("rejeita entradas locais sobrepostas e contagem incompleta", () => {
    const sobreposto = zipArmazenado("prato.usda", "outra.usda");
    sobreposto.dados.setUint16(28, 2, true);
    expect(() => validarUploadUsdz(sobreposto.bytes)).toThrow(/limites/);
    const incompleto = zipArmazenado("prato.usda", "outra.usda");
    incompleto.dados.setUint16(incompleto.fim + 8, 1, true);
    incompleto.dados.setUint16(incompleto.fim + 10, 1, true);
    expect(() => validarUploadUsdz(incompleto.bytes)).toThrow(/limites/);
  });
});
