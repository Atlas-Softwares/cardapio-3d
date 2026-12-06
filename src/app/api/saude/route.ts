// GET /api/saude: diagnóstico do deploy (versão, banco, armazenamento e variáveis), sem segredos.
// Como conferir e o que cada campo significa: docs/DEPLOY.md, seção "Conferir o deploy".
import { connection } from "next/server";
import { statusDaSaude } from "@/features/saude/models/saude";
import { montarRelatorio } from "@/features/saude/services/verificacoes";

/**
 * Responde o relatório na hora de cada pedido.
 * DECISÃO: com Cache Components o Next 16 não aceita `export const dynamic`; `connection()`
 * impede o prerender no build, e o `Cache-Control: no-store` impede CDN e navegador de guardar.
 */
export async function GET() {
  await connection();
  const relatorio = await montarRelatorio();
  return Response.json(relatorio, { status: statusDaSaude(relatorio), headers: { "Cache-Control": "no-store" } });
}
