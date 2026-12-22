import { upload } from "@vercel/blob/client";
import { caminhoTemporario, extensaoDoArquivo, TIPOS_ENVIO, type ArquivoPainel, type ArquivoTemporario } from "../models/envio";
import type { EdicaoPainel } from "../models/painel";

/** Acima disso o envio vai em partes paralelas, com nova tentativa por parte. */
const ENVIO_EM_PARTES = 4 * 1024 * 1024;

/** Sobe um arquivo para a pasta temporária do restaurante e devolve a referência. */
async function enviarArquivo(slug: string, arquivo: File): Promise<ArquivoTemporario> {
  const extensao = extensaoDoArquivo(arquivo);
  if (!extensao) throw new Error("Formato de arquivo não aceito.");
  const caminho = caminhoTemporario(slug, crypto.randomUUID(), extensao);
  const enviado = await upload(caminho, arquivo, {
    access: "private",
    handleUploadUrl: "/api/uploads",
    clientPayload: slug,
    contentType: TIPOS_ENVIO[extensao],
    multipart: arquivo.size > ENVIO_EM_PARTES,
  });
  return { temporario: enviado.pathname, nome: arquivo.name, tipo: arquivo.type };
}

/** Troca cada File da edição pela referência do envio direto. Edições sem arquivo passam iguais. */
export async function enviarArquivosDaEdicao(slug: string, edicao: EdicaoPainel): Promise<EdicaoPainel<ArquivoPainel>> {
  /** Envia só quando há arquivo. */
  const enviar = (arquivo?: File) => arquivo && enviarArquivo(slug, arquivo);
  switch (edicao.tipo) {
    case "identidade":
      return { ...edicao, logo: await enviar(edicao.logo) };
    case "produto": {
      const [foto, glb, usdz] = await Promise.all([enviar(edicao.foto), enviar(edicao.modelo?.glb), enviar(edicao.modelo?.usdz)]);
      return { ...edicao, foto, modelo: edicao.modelo && { ...edicao.modelo, glb, usdz } };
    }
    default:
      return edicao;
  }
}
