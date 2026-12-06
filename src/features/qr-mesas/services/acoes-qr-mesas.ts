"use server";

import { renovarQrsDasMesas } from "@/server/repositorios/chamados";

/** Gera novos QRs das mesas do restaurante (só admin dele): os cartões impressos deixam de chamar. */
export async function gerarNovosQrs(slug: string) {
  return renovarQrsDasMesas(slug);
}
