import "server-only";
import { BlobNotFoundError, del, get } from "@vercel/blob";
import { ehTemporario, interpretarTemporario, LIMITES_ENVIO, type ArquivoPainel } from "../../features/admin/models/envio";
import type { EdicaoPainel } from "../../features/admin/models/painel";
import { lerFluxo } from "./fluxo";

/** Mensagem única para referência inválida, ausente ou grande demais. */
const RECUSADO = "Envie o arquivo de novo: o envio anterior não foi encontrado ou é inválido.";

/** Baixa uma referência temporária do restaurante e devolve um File comum. */
async function baixar(slug: string, valor: ArquivoPainel | undefined, caminhos: string[], token?: string) {
  if (valor === undefined || valor instanceof Blob) return valor;
  if (!ehTemporario(valor)) throw new Error(RECUSADO);
  // Nunca aceita URL do cliente: só um caminho temporário do próprio restaurante, resolvido com o token.
  const partes = interpretarTemporario(valor.temporario);
  if (!partes || partes.slug !== slug) throw new Error(RECUSADO);
  if (!token) throw new Error("O envio direto de arquivos não está configurado.");
  caminhos.push(valor.temporario);
  const limite = LIMITES_ENVIO[partes.extensao];
  let resultado;
  try {
    resultado = await get(valor.temporario, { access: "private", token, useCache: false });
  } catch (erro) {
    if (erro instanceof BlobNotFoundError) throw new Error(RECUSADO);
    throw erro;
  }
  if (!resultado || resultado.statusCode !== 200 || resultado.blob.size > limite) throw new Error(RECUSADO);
  const bytes = await lerFluxo(resultado.stream, limite).catch(() => { throw new Error(RECUSADO); });
  return new File([bytes], valor.nome.slice(0, 200), { type: valor.tipo.slice(0, 100) });
}

/**
 * Troca as referências do envio direto pelos arquivos, para o resto da ação seguir igual
 * ao modo de disco. Chame depois de conferir a sessão do restaurante.
 */
export async function receberArquivos(slug: string, edicao: EdicaoPainel<ArquivoPainel>, token = process.env.BLOB_READ_WRITE_TOKEN) {
  const caminhos: string[] = [];
  try {
    switch (edicao.tipo) {
      case "identidade":
        return { edicao: { ...edicao, logo: await baixar(slug, edicao.logo, caminhos, token) } as EdicaoPainel, caminhos };
      case "produto": {
        const foto = await baixar(slug, edicao.foto, caminhos, token);
        const modelo = edicao.modelo && {
          ...edicao.modelo,
          glb: await baixar(slug, edicao.modelo.glb, caminhos, token),
          usdz: await baixar(slug, edicao.modelo.usdz, caminhos, token),
        };
        return { edicao: { ...edicao, foto, modelo } as EdicaoPainel, caminhos };
      }
      default:
        return { edicao: edicao as EdicaoPainel, caminhos };
    }
  } catch (erro) {
    await apagarTemporarios(caminhos, token);
    throw erro;
  }
}

/** Apaga os temporários já usados. Falhas ficam para o TTL de 1 dia do próprio envio. */
export async function apagarTemporarios(caminhos: string[], token = process.env.BLOB_READ_WRITE_TOKEN) {
  if (!caminhos.length || !token) return;
  await del(caminhos, { token }).catch(() => undefined);
}
