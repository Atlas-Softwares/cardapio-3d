import { fecharBanco } from "../../src/server/db/cliente.ts";
import { semearDemo } from "./semear-demo.ts";
import { carregarAmbienteBanco } from "./servidor.mjs";

carregarAmbienteBanco();

// Vitrine pública em qualquer banco (inclusive produção): só o restaurante `demo`, categorias e
// pratos de demonstração. Nenhuma conta é criada, então não existe senha conhecida.
try {
  await semearDemo({ administradores: false, estatisticas: false });
  console.log("Vitrine de demonstração aplicada (sem contas de acesso).");
} finally {
  await fecharBanco();
}
