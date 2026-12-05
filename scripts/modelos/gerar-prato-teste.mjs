import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { gerarPratoTeste } from "../../src/features/modelos-3d/models/prato-teste.ts";

const pasta = new URL("../../public/modelos/demo/", import.meta.url);
await mkdir(pasta, { recursive: true });
await new NodeIO().write(fileURLToPath(new URL("prato-teste-28cm.glb", pasta)), await gerarPratoTeste());
