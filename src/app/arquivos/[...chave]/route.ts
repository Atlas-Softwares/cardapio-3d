import { armazenamento, tiposArquivo } from "../../../server/armazenamento/local";
import { arquivoAdministrado, arquivoPublicado } from "../../../server/armazenamento/publicacao";

/** Entrega versões públicas ou prévias privadas de um restaurante administrado. */
export async function GET(_request: Request, contexto: { params: Promise<{ chave: string[] }> }) {
  const { chave: segmentos } = await contexto.params;
  const chave = segmentos.join("/");
  const publico = await arquivoPublicado(chave);
  const arquivo = publico ?? await arquivoAdministrado(chave);
  if (!arquivo) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const bytes = await armazenamento.ler(chave);
    return new Response(bytes, {
      headers: {
        "Content-Type": tiposArquivo[arquivo.extensao],
        "Cache-Control": publico ? "public, max-age=31536000, immutable" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
}
