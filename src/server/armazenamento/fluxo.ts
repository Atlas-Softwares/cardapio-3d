import "server-only";

/** Lê um fluxo inteiro, parando com erro se passar do limite. */
export async function lerFluxo(fluxo: ReadableStream<Uint8Array>, limite = Number.POSITIVE_INFINITY) {
  const leitor = fluxo.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > limite) {
        await leitor.cancel().catch(() => undefined);
        throw new Error("Arquivo maior que o limite.");
      }
      partes.push(value);
    }
  } finally {
    leitor.releaseLock();
  }
  const bytes = new Uint8Array(new ArrayBuffer(total));
  let posicao = 0;
  for (const parte of partes) {
    bytes.set(parte, posicao);
    posicao += parte.byteLength;
  }
  return bytes;
}
