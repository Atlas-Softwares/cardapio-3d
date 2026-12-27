import { upload } from "@vercel/blob/client";
import { caminhoTemporario, extensaoDoArquivo, payloadDoEnvio, TIPOS_ENVIO, type ArquivoPainel, type ArquivoTemporario } from "../models/envio";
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
    // O servidor emite o token só para este tamanho e o soma no limite de envios do admin.
    clientPayload: payloadDoEnvio(slug, arquivo.size),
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

/** Arquivos que a edição vai enviar (logo, foto, GLB e USDZ), para explicar uma recusa. */
export function arquivosDaEdicao(edicao: EdicaoPainel): File[] {
  const candidatos = edicao.tipo === "identidade" ? [edicao.logo]
    : edicao.tipo === "produto" ? [edicao.foto, edicao.modelo?.glb, edicao.modelo?.usdz] : [];
  return candidatos.filter((arquivo): arquivo is File => arquivo instanceof File);
}
