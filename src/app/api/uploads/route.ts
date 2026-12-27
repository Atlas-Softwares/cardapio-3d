import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { interpretarPayloadEnvio, interpretarTemporario, LIMITES_ENVIO, TIPOS_ENVIO } from "@/features/admin/models/envio";
import { LimiteEnvioError, reservarEnvio } from "@/server/auth/limite-envios";
import { exigirAdminDe } from "@/server/auth/sessao";

/** Validade do token de envio emitido para o navegador. */
const VALIDADE_MS = 10 * 60 * 1000;

/**
 * Emite o token do envio direto ao Vercel Blob, só para um admin do restaurante e só para
 * a pasta temporária dele, com o tipo fixo pela extensão do caminho e o tamanho exato declarado.
 * Cada token conta no limite de envios do admin (quantidade por hora e bytes por dia).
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
      async onBeforeGenerateToken(caminho, payload) {
        const partes = interpretarTemporario(caminho);
        const declarado = interpretarPayloadEnvio(payload);
        if (!partes || !declarado || partes.slug !== declarado.slug || declarado.bytes > LIMITES_ENVIO[partes.extensao]) {
          throw new Error("Envio recusado.");
        }
        const { usuarioId } = await exigirAdminDe(partes.slug);
        await reservarEnvio(usuarioId, declarado.bytes);
        return {
          allowedContentTypes: [TIPOS_ENVIO[partes.extensao]],
          // DECISÃO: o token vale só para o tamanho declarado, que é o que entra na conta do dia.
          maximumSizeInBytes: declarado.bytes,
          addRandomSuffix: false,
          allowOverwrite: false,
          validUntil: Date.now() + VALIDADE_MS,
          // O que não for usado some sozinho em até 1 dia.
          ttlDays: 1,
        };
      },
    });
    return Response.json(resposta);
  } catch (erro) {
    if (erro instanceof LimiteEnvioError) return Response.json({ error: erro.message }, { status: 429 });
    return Response.json({ error: "Envio recusado." }, { status: 400 });
  }
}
