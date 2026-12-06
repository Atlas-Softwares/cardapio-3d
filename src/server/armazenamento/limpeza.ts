import "server-only";
import { inArray, like, or } from "drizzle-orm";
import { obterBanco } from "../db/cliente";
import { modelos3d, produtos, restaurantes } from "../db/schema";
import { armazenamento, interpretarChave, type Armazenamento } from "./local";

/** Referência possível a um arquivo: chave, URL de entrega ou valor vazio. */
export type ReferenciaArquivo = string | null | undefined;

/** Extrai a chave versionada de uma chave ou de uma URL /arquivos/<chave>; o resto não é do armazenamento. */
export function chaveDoArquivo(valor: ReferenciaArquivo) {
  if (!valor) return null;
  const chave = valor.startsWith("/arquivos/") ? valor.slice("/arquivos/".length).split(/[?#]/)[0] : valor;
  return interpretarChave(chave) ? chave : null;
}

/**
 * Filtra as chaves que alguma linha ainda referencia, em qualquer restaurante.
 * DECISÃO: as colunas de imagem são comparadas por "contém a chave" (o hash de 64 caracteres
 * torna a chave única), para que uma URL com ?consulta ou #fragmento também segure o arquivo.
 */
async function chavesEmUso(chaves: string[]) {
  const banco = await obterBanco();
  /** Condição "a coluna contém alguma das chaves". */
  const contem = (coluna: typeof produtos.fotoUrl | typeof modelos3d.posterUrl | typeof restaurantes.logoUrl) =>
    or(...chaves.map((chave) => like(coluna, `%${chave}%`)));
  const [fotos, modelos, logos] = await Promise.all([
    banco.select({ valor: produtos.fotoUrl }).from(produtos).where(contem(produtos.fotoUrl)),
    banco.select({ glb: modelos3d.glbChave, usdz: modelos3d.usdzChave, poster: modelos3d.posterUrl }).from(modelos3d)
      .where(or(inArray(modelos3d.glbChave, chaves), inArray(modelos3d.usdzChave, chaves), contem(modelos3d.posterUrl))),
    banco.select({ valor: restaurantes.logoUrl }).from(restaurantes).where(contem(restaurantes.logoUrl)),
  ]);
  const valores = [...fotos.map(({ valor }) => valor), ...modelos.flatMap(({ glb, usdz, poster }) => [glb, usdz ?? "", poster]),
    ...logos.map(({ valor }) => valor)];
  return new Set(chaves.filter((chave) => valores.some((valor) => valor.includes(chave))));
}

/**
 * Apaga do armazenamento os arquivos que deixaram de ser referenciados.
 * Chame DEPOIS de a gravação ser confirmada (ou desfeita, para os arquivos novos dela).
 * Nunca lança: uma falha aqui só deixa um arquivo órfão, e o salvamento já está feito.
 * DECISÃO: a conferência e a remoção não travam o banco; um reenvio simultâneo do mesmo
 * arquivo entre as duas etapas (janela de milissegundos) pode perder o arquivo e pedir novo envio.
 */
export async function descartarArquivos(referencias: Iterable<ReferenciaArquivo>, destino: Armazenamento = armazenamento) {
  const candidatas = [...new Set(Array.from(referencias, chaveDoArquivo).filter((chave) => chave !== null))];
  if (!candidatas.length) return;
  try {
    const emUso = await chavesEmUso(candidatas);
    const livres = candidatas.filter((chave) => !emUso.has(chave));
    if (livres.length) await destino.remover(livres);
  } catch (erro) {
    console.error("[armazenamento] Não foi possível apagar arquivos sem uso:", candidatas, erro);
  }
}

/** Arquivos tocados por uma gravação: os que ela soltou e os que ela acabou de salvar. */
export type Descarte = {
  /** Referências antigas que a gravação substituiu ou removeu. */
  anteriores: ReferenciaArquivo[];
  /** Chaves salvas durante a gravação; viram órfãs se ela for desfeita. */
  novas: string[];
};

/** Cria a lista de arquivos de uma gravação. */
export function novoDescarte(): Descarte {
  return { anteriores: [], novas: [] };
}

/** Executa a gravação; se ela falhar, apaga os arquivos novos que ficaram sem referência e repassa o erro. */
export async function gravarComDescarte<T>(descarte: Descarte, gravar: () => Promise<T>) {
  try {
    return await gravar();
  } catch (erro) {
    await descartarArquivos(descarte.novas);
    throw erro;
  }
}
