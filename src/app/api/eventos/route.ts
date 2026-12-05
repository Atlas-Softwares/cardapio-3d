import { validarEvento } from "@/features/estatisticas/models/evento";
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

/** Recebe um beacon de mesma origem e devolve uma resposta vazia. */
export async function POST(request: Request) {
  const origem = request.headers.get("sec-fetch-site");
  if (origem && origem !== "same-origin") return new Response(null, { status: 403 });
  const formato = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (formato !== "text/plain" && formato !== "application/json") return new Response(null, { status: 415 });
  const evento = await lerEvento(request);
  if (typeof evento === "number") return new Response(null, { status: evento });
  await registrarEvento(evento);
  // A resposta é igual para produto indisponível, evento registrado e contador no teto.
  return new Response(null, { status: 204 });
}
