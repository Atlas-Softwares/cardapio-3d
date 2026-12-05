import { armazenamento, tiposArquivo } from "../../../server/armazenamento/local";
import { arquivoPublicado } from "../../../server/armazenamento/publicacao";

/** Entrega apenas versões referenciadas pelo cardápio publicado. */
export async function GET(_request: Request, contexto: { params: Promise<{ chave: string[] }> }) {
  const { chave: segmentos } = await contexto.params;
  const chave = segmentos.join("/");
  const arquivo = await arquivoPublicado(chave);
  if (!arquivo) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const bytes = await armazenamento.ler(chave);
    return new Response(bytes, {
      headers: {
        "Content-Type": tiposArquivo[arquivo.extensao],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
}
