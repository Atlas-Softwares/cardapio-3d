import { validarEvento } from "@/features/estatisticas/models/evento";
import { reservarEvento } from "@/server/auth/limite-eventos";
import { registrarEvento } from "@/server/repositorios/estatisticas";

/** Limite em bytes, suficiente para o JSON com os maiores slugs válidos. */
const LIMITE_CORPO = 256;

/** Lê no máximo o limite aceito, inclusive quando o cliente não informa Content-Length. */
async function lerEvento(request: Request) {
  if (Number(request.headers.get("content-length")) > LIMITE_CORPO) return 413;
  const leitor = request.body?.getReader();
  if (!leitor) return 400;
  const decodificador = new TextDecoder("utf-8", { fatal: true });
  let texto = "";
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) return validarEvento(JSON.parse(texto + decodificador.decode())) ?? 400;
      bytes += value.byteLength;
      if (bytes > LIMITE_CORPO) {
        void leitor.cancel().catch(() => undefined);
        return 413;
      }
      texto += decodificador.decode(value, { stream: true });
    }
  } catch {
    return 400;
  } finally {
    leitor.releaseLock();
  }
}

/**
 * Em produção, exige o Sec-Fetch-Site que todo navegador atual manda (Chrome 76+, Firefox 90+,
 * Safari 16.4+), inclusive no sendBeacon.
 * DECISÃO: sem ele, o evento é descartado em silêncio (204), sem contar. Tira o curl e os
 * scripts mais simples; quem forja o cabeçalho esbarra nos limites por IP e por restaurante.
 * Celulares com iOS anterior ao 16.4 deixam de contar, o que só reduz um pouco as estimativas.
 * Fora da produção (dev e testes) a ausência é aceita.
 */
function exigeOrigemDoNavegador(ambiente: Partial<Record<"NODE_ENV", string>> = process.env) {
  return ambiente.NODE_ENV === "production";
}

/** Recebe um beacon de mesma origem e devolve uma resposta vazia. */
export async function POST(request: Request) {
  const origem = request.headers.get("sec-fetch-site");
  if (origem && origem !== "same-origin") return new Response(null, { status: 403 });
  const formato = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (formato !== "text/plain" && formato !== "application/json") return new Response(null, { status: 415 });
  const evento = await lerEvento(request);
  if (typeof evento === "number") return new Response(null, { status: evento });
  // DECISÃO: acima do limite por IP ou por restaurante a resposta é a mesma 204, para não ensinar o limite.
  if ((origem || !exigeOrigemDoNavegador()) && await reservarEvento(evento.restaurante, request.headers)) {
    await registrarEvento(evento);
  }
  // A resposta é igual para produto indisponível, evento registrado, contador no teto e limite estourado.
  return new Response(null, { status: 204 });
}
