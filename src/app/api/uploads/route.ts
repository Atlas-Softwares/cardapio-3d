import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { interpretarTemporario, LIMITES_ENVIO, TIPOS_ENVIO } from "@/features/admin/models/envio";
import { exigirAdminDe } from "@/server/auth/sessao";

/** Validade do token de envio emitido para o navegador. */
const VALIDADE_MS = 10 * 60 * 1000;

/**
 * Emite o token do envio direto ao Vercel Blob, só para um admin do restaurante e só para
 * a pasta temporária dele, com tipo e tamanho fixos pela extensão do caminho.
 */
export async function POST(request: Request) {
  const origem = request.headers.get("sec-fetch-site");
  if (origem && origem !== "same-origin") return Response.json({ error: "Envio recusado." }, { status: 403 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({ error: "Envio direto indisponível." }, { status: 404 });
  try {
    const corpo = (await request.json()) as HandleUploadBody;
    // DECISÃO: sem onUploadCompleted. A ação do painel confere o arquivo quando o cadastro é salvo.
    if (corpo?.type !== "blob.generate-client-token") return Response.json({ error: "Envio recusado." }, { status: 400 });
    const resposta = await handleUpload({
      request,
      body: corpo,
      async onBeforeGenerateToken(caminho, restaurante) {
        const partes = interpretarTemporario(caminho);
        if (!partes || partes.slug !== restaurante) throw new Error("Envio recusado.");
        await exigirAdminDe(partes.slug);
        return {
          allowedContentTypes: [TIPOS_ENVIO[partes.extensao]],
          maximumSizeInBytes: LIMITES_ENVIO[partes.extensao],
          addRandomSuffix: false,
          allowOverwrite: false,
          validUntil: Date.now() + VALIDADE_MS,
          // O que não for usado some sozinho em até 1 dia.
          ttlDays: 1,
        };
      },
    });
    return Response.json(resposta);
  } catch {
    return Response.json({ error: "Envio recusado." }, { status: 400 });
  }
}
