import { randomBytes } from "node:crypto";
import { fecharBanco, obterBanco } from "../../src/server/db/cliente.ts";
import { usuarios } from "../../src/server/db/schema.ts";
import { gerarHashSenha } from "../../src/server/auth/senha.ts";
import { carregarAmbienteBanco } from "./servidor.mjs";

carregarAmbienteBanco();

const email = process.argv[2]?.trim().toLowerCase() ?? "";
if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
  console.error("Uso: npm run db:criar-plataforma -- voce@exemplo.com");
  process.exit(1);
}

// DECISÃO: a senha é gerada aqui e mostrada uma única vez. Ela nunca é digitada em
// linha de comando nem salva em arquivo, e o banco guarda só o hash scrypt.
const senha = randomBytes(18).toString("base64url");

try {
  const [criado] = await (await obterBanco()).insert(usuarios).values({
    email,
    nome: "Plataforma",
    papel: "plataforma",
    senhaHash: await gerarHashSenha(senha),
  }).onConflictDoNothing({ target: usuarios.email }).returning({ id: usuarios.id });
  if (!criado) {
    console.error(`Já existe uma conta com ${email}. Nada foi alterado.`);
    process.exitCode = 1;
  } else {
    console.log(`Conta da plataforma criada para ${email}.`);
    console.log(`Senha (aparece só agora, guarde num gerenciador de senhas): ${senha}`);
    console.log("Entre em /painel/entrar.");
  }
} finally {
  await fecharBanco();
}
