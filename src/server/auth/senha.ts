import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derivar = promisify(scrypt);

/** Deriva uma chave de 64 bytes com um salt novo por senha. */
export async function gerarHashSenha(senha: string) {
  const salt = randomBytes(16).toString("hex");
  const chave = await derivar(senha, salt, 64) as Buffer;
  return `scrypt:${salt}:${chave.toString("hex")}`;
}

/** Compara o hash derivado em tempo constante. */
export async function verificarSenha(senha: string, hash: string) {
  const formato = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(hash);
  if (!formato) return false;
  const chave = await derivar(senha, formato[1], 64) as Buffer;
  return timingSafeEqual(chave, Buffer.from(formato[2], "hex"));
}
