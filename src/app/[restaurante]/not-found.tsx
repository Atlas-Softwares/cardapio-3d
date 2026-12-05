// Produto inexistente (ou de outro restaurante) dentro de um restaurante que existe.
// Fica dentro do layout do restaurante: o cabeçalho com o QR continua disponível,
// mas a mensagem usa o tema neutro. Restaurante inexistente cai em src/app/not-found.tsx.
import { ProdutoNaoEncontradoView } from "@/features/cardapio/views/produto-nao-encontrado-view";

/** Tela de produto não encontrado. */
export default function ProdutoNaoEncontrado() {
  return <ProdutoNaoEncontradoView />;
}
