import type { ArquivoAberto } from "../../../server/armazenamento/blob";
import { armazenamento, tiposArquivo } from "../../../server/armazenamento/local";
import { arquivoAdministrado, arquivoPublicado } from "../../../server/armazenamento/publicacao";

/** Resposta de ausência que nunca fica em cache. */
const ausente = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** Adaptadores que entregam em fluxo (Vercel Blob privado). */
type ComFluxo = { abrir(chave: string): Promise<ArquivoAberto | null> };

/** Entrega versões públicas ou prévias privadas de um restaurante administrado. */
export async function GET(_request: Request, contexto: { params: Promise<{ chave: string[] }> }) {
  const { chave: segmentos } = await contexto.params;
  const chave = segmentos.join("/");
  const publico = await arquivoPublicado(chave);
  const arquivo = publico ?? await arquivoAdministrado(chave);
  if (!arquivo) return ausente();
  const cabecalhos = {
    "Content-Type": tiposArquivo[arquivo.extensao],
    "Cache-Control": publico ? "public, max-age=31536000, immutable" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
  };
  // No Blob privado o arquivo segue em fluxo, sem montar tudo na memória da função.
  if ("abrir" in armazenamento) {
    const aberto = await (armazenamento as ComFluxo).abrir(chave);
    if (!aberto) return ausente();
    return new Response(aberto.fluxo, { headers: { ...cabecalhos, "Content-Length": String(aberto.tamanho) } });
  }
  try {
    return new Response(await armazenamento.ler(chave), { headers: cabecalhos });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    return ausente();
  }
}
