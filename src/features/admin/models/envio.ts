// Envio direto de arquivos ao Vercel Blob: o navegador sobe o arquivo para uma pasta
// temporária do restaurante e a ação do painel recebe só a referência.

/** Arquivo já enviado à pasta temporária, no lugar do File original. */
export type ArquivoTemporario = {
  /** Caminho no provedor, no formato de {@link caminhoTemporario}. */
  temporario: string;
  /** Nome original, só para mensagens. */
  nome: string;
  /** Tipo MIME informado pelo navegador. */
  tipo: string;
};

/** Um arquivo do painel: o próprio File (disco local) ou a referência do envio direto. */
export type ArquivoPainel = File | ArquivoTemporario;

/** Tipos aceitos no envio, pela extensão gravada no caminho. */
export const TIPOS_ENVIO = {
  glb: "model/gltf-binary",
  usdz: "model/vnd.usdz+zip",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
} as const;

/** Extensão aceita no envio direto. */
export type ExtensaoEnvio = keyof typeof TIPOS_ENVIO;

/** Limites iguais aos da validação do servidor: 15 MB por modelo, 5 MB por imagem. */
export const LIMITES_ENVIO: Record<ExtensaoEnvio, number> = {
  glb: 15 * 1024 * 1024, usdz: 15 * 1024 * 1024, png: 5 * 1024 * 1024, jpg: 5 * 1024 * 1024, webp: 5 * 1024 * 1024,
};

const formatoTemporario =
  /^temporarios\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.(glb|usdz|png|jpg|webp)$/;

/** Caminho temporário de um envio do restaurante. */
export function caminhoTemporario(slug: string, id: string, extensao: ExtensaoEnvio) {
  return `temporarios/${slug}/${id}.${extensao}`;
}

/** Lê restaurante e extensão de um caminho temporário válido, ou null. */
export function interpretarTemporario(caminho: unknown) {
  if (typeof caminho !== "string" || caminho.length > 200) return null;
  const partes = formatoTemporario.exec(caminho);
  return partes ? { slug: partes[1], extensao: partes[3] as ExtensaoEnvio } : null;
}

/** Extensão de envio do arquivo escolhido: imagens pelo tipo, modelos pelo nome. */
export function extensaoDoArquivo(arquivo: { name: string; type: string }): ExtensaoEnvio | null {
  if (arquivo.type === "image/png") return "png";
  if (arquivo.type === "image/jpeg") return "jpg";
  if (arquivo.type === "image/webp") return "webp";
  const nome = arquivo.name.toLowerCase();
  if (nome.endsWith(".glb")) return "glb";
  if (nome.endsWith(".usdz")) return "usdz";
  return null;
}

/** Diferencia a referência temporária de um File, inclusive vinda do cliente. */
export function ehTemporario(valor: unknown): valor is ArquivoTemporario {
  return typeof valor === "object" && valor !== null && !(valor instanceof Blob) &&
    typeof (valor as ArquivoTemporario).temporario === "string" &&
    typeof (valor as ArquivoTemporario).nome === "string" && typeof (valor as ArquivoTemporario).tipo === "string";
}

/** O que o navegador declara ao pedir o token do envio: o restaurante e o tamanho exato do arquivo. */
export type PedidoEnvio = { slug: string; bytes: number };

/** Monta o clientPayload do pedido de token. */
export function payloadDoEnvio(slug: string, bytes: number) {
  return JSON.stringify({ slug, bytes } satisfies PedidoEnvio);
}

/** Lê o clientPayload do pedido de token, ou null se vier fora do formato. */
export function interpretarPayloadEnvio(texto: string | null): PedidoEnvio | null {
  if (!texto || texto.length > 200) return null;
  try {
    const { slug, bytes } = JSON.parse(texto) as Partial<PedidoEnvio>;
    return typeof slug === "string" && Number.isInteger(bytes) && (bytes as number) > 0 ? { slug, bytes: bytes as number } : null;
  } catch {
    return null;
  }
}
