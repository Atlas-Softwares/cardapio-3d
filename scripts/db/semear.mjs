import { fecharBanco, obterBanco } from "../../src/server/db/cliente.ts";
import { usuarios } from "../../src/server/db/schema.ts";
import { gerarHashSenha } from "../../src/server/auth/senha.ts";
import { semearDemo } from "./semear-demo.ts";
import { carregarAmbienteBanco } from "./servidor.mjs";

carregarAmbienteBanco();

// A senha fixa e os logins .test são exclusivos da semente local.
if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) {
  throw new Error("A semente de demonstração roda apenas no PGlite local.");
}

try {
  await semearDemo();
  await (await obterBanco()).insert(usuarios).values({
    email: "plataforma@cardapio.test",
    nome: "Plataforma de desenvolvimento",
    papel: "plataforma",
    senhaHash: await gerarHashSenha("Cardapio-Plataforma-Dev-2026!"),
  }).onConflictDoNothing({ target: usuarios.email });
  console.log("Semente de demonstração aplicada.");
} finally {
  await fecharBanco();
}
