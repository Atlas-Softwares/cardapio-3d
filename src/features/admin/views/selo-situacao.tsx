// Selo de situação do produto (componente "Situação" do Figma): ícone + texto,
// nunca só cor, com os pares de status dos tokens (contraste ≥ 4,5:1).
import { Box, CircleCheck, CircleX, Image as ImageIcon, Smartphone, TriangleAlert, type LucideIcon } from "lucide-react";

import { SITUACOES, type SituacaoProduto, type TomSituacao } from "../models/situacao-produto";

/** Props do selo. */
type SeloSituacaoProps = {
  /** Situação calculada por situacaoDoProduto. */
  situacao: SituacaoProduto;
};

/** Ícone de cada situação. */
const ICONES: Record<SituacaoProduto, LucideIcon> = {
  "testado-no-celular": CircleCheck,
  "falta-testar": Smartphone,
  "revise-a-escala": TriangleAlert,
  "arquivo-com-problema": CircleX,
  "falta-o-modelo": Box,
  "so-com-foto": ImageIcon,
};

/** Cores de cada tom. */
const CORES: Record<TomSituacao, string> = {
  sucesso: "bg-status-sucesso-fundo text-status-sucesso-texto",
  info: "bg-status-info-fundo text-status-info-texto",
  atencao: "bg-status-atencao-fundo text-status-atencao-texto",
  erro: "bg-status-erro-fundo text-status-erro-texto",
  neutro: "bg-marca-superficie-2 text-marca-texto-suave",
};

/** Mostra a situação em uma pílula pequena. */
export function SeloSituacao({ situacao }: SeloSituacaoProps) {
  const { texto, tom } = SITUACOES[situacao];
  const Icone = ICONES[situacao];
  return (
    <span className={`movimento-aparecer inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${CORES[tom]}`}>
      <Icone aria-hidden="true" className="size-4" />
      {texto}
    </span>
  );
}
