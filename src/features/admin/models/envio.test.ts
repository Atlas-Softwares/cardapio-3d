import { describe, expect, it } from "vitest";
import { caminhoTemporario, ehTemporario, extensaoDoArquivo, interpretarTemporario } from "./envio";

const id = "11111111-1111-4111-8111-111111111111";

describe("envio direto: modelo", () => {
  it("monta e lê o caminho temporário do restaurante", () => {
    const caminho = caminhoTemporario("casa-a", id, "glb");
    expect(caminho).toBe(`temporarios/casa-a/${id}.glb`);
    expect(interpretarTemporario(caminho)).toEqual({ slug: "casa-a", extensao: "glb" });
  });

  it("recusa caminhos fora da pasta, com subpastas, URLs ou extensões estranhas", () => {
    for (const caminho of [
      `casa-a/${id}.glb`, `temporarios/casa-a/../casa-b/${id}.glb`, `temporarios/Casa/${id}.glb`,
      `temporarios/casa-a/${id}.exe`, `temporarios/casa-a/nao-uuid.glb`,
      `https://x.public.blob.vercel-storage.com/temporarios/casa-a/${id}.glb`, 42, null, "a".repeat(300),
    ]) expect(interpretarTemporario(caminho)).toBeNull();
  });

  it("descobre a extensão: imagens pelo tipo, modelos pelo nome", () => {
    expect(extensaoDoArquivo({ name: "x", type: "image/png" })).toBe("png");
    expect(extensaoDoArquivo({ name: "x", type: "image/jpeg" })).toBe("jpg");
    expect(extensaoDoArquivo({ name: "x", type: "image/webp" })).toBe("webp");
    expect(extensaoDoArquivo({ name: "Prato.GLB", type: "" })).toBe("glb");
    expect(extensaoDoArquivo({ name: "prato.usdz", type: "model/vnd.usdz+zip" })).toBe("usdz");
    expect(extensaoDoArquivo({ name: "foto.gif", type: "image/gif" })).toBeNull();
  });

  it("diferencia a referência de um File", () => {
    expect(ehTemporario({ temporario: "t", nome: "n", tipo: "" })).toBe(true);
    expect(ehTemporario(new File(["x"], "x.png"))).toBe(false);
    expect(ehTemporario({ temporario: 1, nome: "n", tipo: "" })).toBe(false);
    expect(ehTemporario(null)).toBe(false);
  });
});
