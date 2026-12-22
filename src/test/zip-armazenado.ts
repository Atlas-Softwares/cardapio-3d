/** Monta um ZIP armazenado em memória e expõe os offsets dos seus campos. */
export function zipArmazenado(...nomes: string[]) {
  const entradas = nomes.map((nome) => new TextEncoder().encode(nome));
  const inicio = entradas.reduce((total, nome) => total + 31 + nome.length, 0);
  const fim = inicio + entradas.reduce((total, nome) => total + 46 + nome.length, 0);
  const bytes = new Uint8Array(fim + 22);
  const dados = new DataView(bytes.buffer);
  let local = 0;
  let central = inicio;
  for (const nome of entradas) {
    dados.setUint32(local, 0x04034b50, true);
    dados.setUint32(local + 18, 1, true);
    dados.setUint32(local + 22, 1, true);
    dados.setUint16(local + 26, nome.length, true);
    bytes.set(nome, local + 30);
    dados.setUint32(central, 0x02014b50, true);
    dados.setUint32(central + 20, 1, true);
    dados.setUint32(central + 24, 1, true);
    dados.setUint16(central + 28, nome.length, true);
    dados.setUint32(central + 42, local, true);
    bytes.set(nome, central + 46);
    local += 31 + nome.length;
    central += 46 + nome.length;
  }
  dados.setUint32(fim, 0x06054b50, true);
  dados.setUint16(fim + 8, entradas.length, true);
  dados.setUint16(fim + 10, entradas.length, true);
  dados.setUint32(fim + 12, fim - inicio, true);
  dados.setUint32(fim + 16, inicio, true);
  return { bytes, dados, inicio, fim };
}
