import { armazenamento, tiposArquivo, type ExtensaoArquivo } from "../../../server/armazenamento/local";
import { arquivoAdministrado, arquivoPublicado } from "../../../server/armazenamento/publicacao";

/** Modelos 3D podem passar do limite de resposta das funções da Vercel (4,5 MB). */
const REDIRECIONAR: ReadonlySet<ExtensaoArquivo> = new Set(["glb", "usdz"]);

/** Resposta de ausência que nunca fica em cache. */
const ausente = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** Entrega versões públicas ou prévias privadas de um restaurante administrado. */
export async function GET(_request: Request, contexto: { params: Promise<{ chave: string[] }> }) {
  const { chave: segmentos } = await contexto.params;
  const chave = segmentos.join("/");
  const publico = await arquivoPublicado(chave);
  const arquivo = publico ?? await arquivoAdministrado(chave);
  if (!arquivo) return ausente();
  // DECISÃO: no Vercel Blob, GLB/USDZ seguem por redirecionamento ao endereço do provedor,
  // revelado só depois da conferência acima; imagens continuam passando pela rota.
  if (REDIRECIONAR.has(arquivo.extensao) && "urlDireta" in armazenamento) {
    const destino = await (armazenamento as { urlDireta(chave: string): Promise<string | null> }).urlDireta(chave);
    if (!destino) return ausente();
    return new Response(null, {
      status: 307,
      headers: { Location: destino, "Cache-Control": publico ? "public, max-age=86400" : "private, no-store" },
    });
  }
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
    return ausente();
  }
}
