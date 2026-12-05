// Carregamento do cardápio: esqueleto dentro do layout do restaurante (o
// cabeçalho com o QR de avaliação continua visível).
import { EsqueletoCardapio } from "@/features/cardapio/views/esqueletos";

/** Esqueleto mostrado enquanto o cardápio carrega. */
export default function CarregandoCardapio() {
  return <EsqueletoCardapio />;
}
