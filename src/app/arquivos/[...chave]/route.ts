import type { Entrega } from "../../../server/armazenamento/blob";
import { armazenamento, tiposArquivo } from "../../../server/armazenamento/local";
import { arquivoAdministrado, arquivoPublicado } from "../../../server/armazenamento/publicacao";

/** Resposta de ausência que nunca fica em cache. */
const ausente = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });

/** Adaptadores que entregam em fluxo ou por URL assinada (Vercel Blob privado). */
type ComEntrega = { entregar(chave: string): Promise<Entrega | null> };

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
  if ("entregar" in armazenamento) {
    const entrega = await (armazenamento as ComEntrega).entregar(chave);
    if (!entrega) return ausente();
    if ("urlAssinada" in entrega) {
      // DECISÃO: acima de 4 MB (limite de 4,5 MB da resposta das funções), 307 para a URL
      // assinada de 5 minutos, depois da mesma conferência de acesso. O redirecionamento fica
      // em cache por só 1 minuto (public para versões publicadas, private para prévias), bem
      // dentro da validade, e não vaza a página de origem para o Blob.
      return new Response(null, {
        status: 307,
        headers: {
          Location: entrega.urlAssinada,
          "Cache-Control": publico ? "public, max-age=60" : "private, max-age=60",
          "Referrer-Policy": "no-referrer",
        },
      });
    }
    return new Response(entrega.fluxo, { headers: { ...cabecalhos, "Content-Length": String(entrega.tamanho) } });
  }
  try {
    return new Response(await armazenamento.ler(chave), { headers: cabecalhos });
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== "ENOENT") throw erro;
    return ausente();
  }
}
