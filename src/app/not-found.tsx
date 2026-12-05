// 404 geral, no tema neutro: endereço que não existe ou restaurante inexistente
// (o layout de /[restaurante] chama notFound() antes de aplicar qualquer tema).
import type { Metadata } from "next";

import { TITULO_NAO_ENCONTRADO } from "@/features/cardapio/view-models/metadados-view-model";
import { NaoEncontradoView } from "@/features/cardapio/views/nao-encontrado-view";

/** Título da aba da página não encontrada. */
export const metadata: Metadata = { title: TITULO_NAO_ENCONTRADO };

/** Tela de página ou restaurante não encontrado, com volta à lista de restaurantes. */
export default function NaoEncontrado() {
  return (
    <NaoEncontradoView
      titulo="Cardápio não encontrado"
      mensagem="Não encontramos este endereço. Confira o link ou o QR Code do restaurante."
      href="/"
      rotuloLink="Ver os restaurantes"
    />
  );
}
