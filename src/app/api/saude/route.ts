// GET /api/saude: diagnóstico do deploy (versão, banco, armazenamento e variáveis), sem segredos.
// Como conferir e o que cada campo significa: docs/DEPLOY.md, seção "Conferir o deploy".
import { connection } from "next/server";
import { statusDaSaude } from "@/features/saude/models/saude";
import { montarRelatorio } from "@/features/saude/services/verificacoes";
import { reservarSaude } from "@/server/auth/limite-saude";

/**
 * Responde o relatório na hora de cada pedido, dentro do limite por IP e total.
 * DECISÃO: com Cache Components o Next 16 não aceita `export const dynamic`; `connection()`
 * impede o prerender no build, e o `Cache-Control: no-store` impede CDN e navegador de guardar.
 * DECISÃO: acima do limite, 429 com Retry-After e corpo mínimo, sem rodar as verificações
 * (nem a consulta ao banco nem o head no Blob, que é cobrado).
 */
export async function GET(request: Request) {
  await connection();
  const reserva = await reservarSaude(request.headers);
  if (!reserva.liberado) {
    return Response.json({ ok: false }, {
      status: 429,
      headers: { "Cache-Control": "no-store", "Retry-After": String(Math.ceil(reserva.espera / 1000)) },
    });
  }
  const relatorio = await montarRelatorio();
  return Response.json(relatorio, { status: statusDaSaude(relatorio), headers: { "Cache-Control": "no-store" } });
}
