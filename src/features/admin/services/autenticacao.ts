import { createHmac, timingSafeEqual } from "node:crypto";
import type { UsuarioPainel } from "../models/painel";

/** Contas fictícias disponíveis apenas no serviço de autenticação do painel. */
const contas = [
  { restauranteSlug: "demo", email: "admin@demo.example", senha: "Demo-Mock-2026!" },
  { restauranteSlug: "bistro-aurora", email: "admin@bistro-aurora.example", senha: "Aurora-Mock-2026!" },
  { restauranteSlug: "cantina-da-praca", email: "admin@cantina-da-praca.example", senha: "Cantina-Mock-2026!" },
];
export const COOKIE_PAINEL = "cardapio-painel";
export const DURACAO_SESSAO = 8 * 60 * 60;

/** Autentica uma conta fictícia e devolve apenas sua associação ao restaurante. */
export function autenticar(email: string, senha: string): UsuarioPainel | null {
  const conta = contas.find((item) => item.email === email.trim().toLowerCase() && item.senha === senha);
  return conta ? { restauranteSlug: conta.restauranteSlug } : null;
}

/** Assina o conteúdo da sessão usando a mesma chave no proxy e nas rotas. */
function assinar(conteudo: string): string | null {
  // DECISÃO: chave de demonstração para desenvolvimento e testes locais.
  const segredo = process.env.ADMIN_SESSION_SECRET ??
    (process.env.NODE_ENV === "production" ? "" : "cardapio-painel-desenvolvimento-apenas");
  return segredo.length >= 32 ? createHmac("sha256", segredo).update(conteudo).digest("base64url") : null;
}

/** Cria um token assinado com o restaurante e o prazo de validade. */
export function criarSessao(usuario: UsuarioPainel, agora = Date.now()): string | null {
  const expiraEm = agora + DURACAO_SESSAO * 1000;
  const conteudo = `${usuario.restauranteSlug}.${expiraEm}`;
  const assinatura = assinar(conteudo);
  return assinatura ? `${conteudo}.${assinatura}` : null;
}

/** Confere assinatura, expiração e associação a uma conta antes de aceitar o cookie. */
export function lerSessao(token: string | undefined, agora = Date.now()): UsuarioPainel | null {
  const partes = token?.split(".");
  if (partes?.length !== 3) return null;
  const [restauranteSlug, expiraEm, assinatura] = partes;
  const expira = Number(expiraEm);
  if (!Number.isSafeInteger(expira) || expira <= agora || !contas.some((conta) => conta.restauranteSlug === restauranteSlug)) {
    return null;
  }
  const esperada = assinar(`${restauranteSlug}.${expiraEm}`);
  if (!esperada) return null;
  const proposta = Buffer.from(assinatura);
  const original = Buffer.from(esperada);
  return proposta.length === original.length && timingSafeEqual(proposta, original) ? { restauranteSlug } : null;
}
