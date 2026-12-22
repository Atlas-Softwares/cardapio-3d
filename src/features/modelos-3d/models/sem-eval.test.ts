import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// O site roda com CSP sem 'unsafe-eval'. @gltf-transform/functions traz o ndarray-ops, que usa
// Function(...) ao carregar, e derrubava a ficha do produto. Esses módulos vão para o navegador.
const NO_NAVEGADOR = [
  "src/features/modelos-3d/models/escala.ts",
  "src/features/admin-modelo-3d/services/escalar-glb.ts",
  "src/features/admin-modelo-3d/services/leitor-modelo.ts",
  "src/features/admin-modelo-3d/services/prato-da-foto.ts",
];

describe("código do navegador sem eval", () => {
  it.each(NO_NAVEGADOR)("%s não importa @gltf-transform/functions", (caminho) => {
    expect(readFileSync(caminho, "utf8")).not.toMatch(/from "@gltf-transform\/functions"/);
  });
});
