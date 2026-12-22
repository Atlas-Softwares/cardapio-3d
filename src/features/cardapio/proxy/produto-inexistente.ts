// Resposta 404 de verdade para produto inexistente (bug do teste no navegador).
// Com Cache Components, um notFound() na página roda depois que o shell já foi
// enviado com status 200 (docs: loading.md, "Status codes"; streaming.md). A
// documentação manda checar no Proxy. O status de um rewrite do Proxy não chega à
// resposta: o 404 vem da rota de destino. Por isso reescrevemos para um caminho
// que nenhuma rota atende, e o Next responde 404 com src/app/not-found.tsx.
//
// DECISÃO: o 404 mostra a tela geral (src/app/not-found.tsx, tema neutro, "Cardápio
// não encontrado"), não a "Produto não encontrado" com o tema do restaurante: um
// rewrite para dentro de /[restaurante] cairia de novo na rota do produto (200).
// O loading.tsx e o [restaurante]/not-found.tsx continuam valendo para produtos
// que existem e para o caso raro de o produto sumir entre o proxy e a página.
import { NextResponse, type NextRequest } from "next/server";

import { produtoPublicadoExiste } from "@/server/repositorios/existencia";

import { extrairRotaProduto } from "../models/rota-produto";

/** Caminho sem rota no app (três segmentos fora de /painel e /plataforma): sempre 404. */
export const CAMINHO_NAO_ENCONTRADO = "/__nao-encontrado/produto/inexistente";

/** Consulta de existência; injetável nos testes. */
type ConsultaProduto = (restauranteSlug: string, produtoSlug: string) => Promise<boolean>;

/**
 * Para /<restaurante>/<produto> inexistente (ou de outro restaurante), devolve o
 * rewrite para o 404; para qualquer outro caminho, ou produto existente, `null`
 * (o proxy segue com NextResponse.next()). A URL no navegador não muda.
 */
export async function respostaProdutoInexistente(
  request: NextRequest,
  existe: ConsultaProduto = produtoPublicadoExiste,
): Promise<NextResponse | null> {
  const rota = extrairRotaProduto(request.nextUrl.pathname);
  if (!rota) return null;
  if (await existe(rota.restauranteSlug, rota.produtoSlug)) return null;
  return NextResponse.rewrite(new URL(CAMINHO_NAO_ENCONTRADO, request.url));
}
