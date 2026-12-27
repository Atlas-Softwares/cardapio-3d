/** Monta os cabeçalhos de segurança do site para o ambiente informado. */
export function montarCabecalhosSeguranca(ambiente: string | undefined) {
  const producao = ambiente === "production";
  const desenvolvimento = ambiente === "development";
  const diretivas = [
    "default-src 'self'",
    // O Next injeta scripts de hidratação. O visualizador pode compilar WebAssembly.
    // DECISÃO (onda 10, fix/csp-nonce): 'unsafe-inline' fica. Os dados do RSC saem em <script>
    // inline (use-flight-response.js) e só um nonce os liberaria; nonce exige renderizar
    // toda página por requisição, o que desliga o shell estático do Cache Components (PPR)
    // e o cache do cardápio público. Hash não serve: o conteúdo muda a cada página.
    // unsafe-eval é exclusivo do modo de desenvolvimento para depuração do Next/React.
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${desenvolvimento ? " 'unsafe-eval'" : ""}`,
    // Atributos de evento (onclick=, onerror=...) nunca são usados: React, Next e model-viewer
    // ligam eventos por JavaScript. Bloqueá-los corta o XSS mais comum (<img onerror>) sem
    // afetar o estático. Navegadores sem suporte a script-src-attr usam o script-src.
    "script-src-attr 'none'",
    // O model-viewer e os temas por restaurante usam estilos inline.
    "style-src 'self' 'unsafe-inline'",
    // QR Codes, texturas embutidas e prévias de arquivos usam data: ou blob:.
    // Imagens acima de 4 MB chegam por redirecionamento de /arquivos para a URL assinada
    // do Blob privado (`<storeId>.private.blob.vercel-storage.com`).
    "img-src 'self' blob: data: https://*.private.blob.vercel-storage.com",
    "font-src 'self'",
    // Prévias de GLB e recursos embutidos são lidos localmente pelo visualizador.
    // Draco/KTX2 buscariam bytes em www.gstatic.com, mas o preparo e o painel recusam
    // essas extensões e meshopt. O cardápio deixa a URL externa de meshopt sem
    // configuração e também dispensa o loader Lottie do jsDelivr.
    // Em produção o painel envia arquivos direto para a API do Vercel Blob
    // (o limite das funções é 4,5 MB por requisição). Modelos acima de 4 MB são lidos
    // depois do redirecionamento de /arquivos para a URL assinada do Blob privado; só esse
    // host é liberado, não o domínio inteiro do Blob (que inclui os stores públicos).
    "connect-src 'self' blob: data: https://vercel.com/api/blob https://*.private.blob.vercel-storage.com",
    // Workers locais podem ser montados a partir de um Blob.
    "worker-src 'self' blob:",
    // Restringe mídias a arquivos locais e URLs de objeto criadas na página.
    "media-src 'self' blob:",
    // Quick Look usa um link rel=ar, inclusive para USDZ gerado como blob:.
    // O intent:// do Scene Viewer também é navegação por link. Nenhum exige
    // liberação de objetos, frames ou conexões aos aplicativos nativos.
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(producao ? ["upgrade-insecure-requests"] : []),
  ];
  return [
    { key: "Content-Security-Policy", value: diretivas.join("; ") },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    // Câmera e WebXR são necessários no cardápio para AR na página.
    { key: "Permissions-Policy", value: "camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()" },
    // DECISÃO: um ano de HSTS para o host da aplicação, sem incluir subdomínios.
    ...(producao ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}
