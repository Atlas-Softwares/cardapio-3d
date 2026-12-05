import { fecharBanco } from "../../src/server/db/cliente.ts";
import { semearDemo } from "./semear-demo.ts";

// A senha fixa e os logins .test são exclusivos da semente local.
if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) {
  throw new Error("A semente de demonstração roda apenas no PGlite local.");
}

try {
  await semearDemo();
  console.log("Semente de demonstração aplicada.");
} finally {
  await fecharBanco();
}
