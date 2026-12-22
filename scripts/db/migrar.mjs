import { carregarAmbienteBanco } from "./servidor.mjs";

carregarAmbienteBanco();
const { obterBanco, fecharBanco } = await import("../../src/server/db/cliente.ts");

try {
  await obterBanco();
  console.log("Migrations aplicadas.");
} finally {
  await fecharBanco();
}
