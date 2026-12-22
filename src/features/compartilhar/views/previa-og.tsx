// Desenho da imagem de prévia (1200×630) gerada pelo `ImageResponse` do Next.
// O gerador (Satori) só entende flexbox e estilos inline: nada de classes nem grid.
import type { ReactElement } from "react";
import { LADO_LOGO, LARGURA_FOTO, TAMANHO_PREVIA, type PreviaViewModel } from "../view-models/previa-view-model";

/** Selo arredondado do rodapé (ex.: "Veja em 3D na sua mesa"). */
function selo(texto: string, cores: PreviaViewModel["cores"]): ReactElement {
  return (
    <div style={{ display: "flex", alignSelf: "flex-start", borderRadius: 999, padding: "12px 28px", fontSize: 30, background: cores.selo, color: cores.sobreSelo }}>
      {texto}
    </div>
  );
}

/**
 * Prévia do prato: foto à esquerda (quando houver), restaurante em cima, nome grande,
 * preço em destaque e o selo de 3D. Faixa da cor primária na base.
 */
export function previaProduto(previa: PreviaViewModel): ReactElement {
  const { cores } = previa;
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", background: cores.fundo, color: cores.texto }}>
      {previa.imagem && (
        // eslint-disable-next-line @next/next/no-img-element -- o gerador da prévia só aceita <img>.
        <img src={previa.imagem} alt="" width={LARGURA_FOTO} height={TAMANHO_PREVIA.height} style={{ objectFit: "cover" }} />
      )}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, borderBottom: `16px solid ${cores.faixa}` }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "56px 64px" }}>
          <div style={{ display: "flex", fontSize: 32, color: cores.textoSuave }}>{previa.restaurante}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", fontSize: previa.titulo.length > 40 ? 60 : 72, lineHeight: 1.1, letterSpacing: -1 }}>{previa.titulo}</div>
            {previa.detalhe && <div style={{ display: "flex", fontSize: 56, color: cores.destaque }}>{previa.detalhe}</div>}
          </div>
          {previa.selo ? selo(previa.selo, cores) : <div style={{ display: "flex" }} />}
        </div>
      </div>
    </div>
  );
}

/** Prévia do cardápio: logo num quadro claro, nome do restaurante e a descrição. */
export function previaRestaurante(previa: PreviaViewModel): ReactElement {
  const { cores } = previa;
  return (
    <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", gap: 56, padding: "0 80px", background: cores.fundo, color: cores.texto, borderBottom: `16px solid ${cores.faixa}` }}>
      {previa.imagem && (
        <div style={{ display: "flex", flexShrink: 0, padding: 20, borderRadius: 40, background: cores.superficie }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- o gerador da prévia só aceita <img>. */}
          <img src={previa.imagem} alt="" width={LADO_LOGO} height={LADO_LOGO} style={{ borderRadius: 24 }} />
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 24, flex: 1 }}>
        <div style={{ display: "flex", fontSize: previa.titulo.length > 30 ? 64 : 80, lineHeight: 1.1, letterSpacing: -1 }}>{previa.titulo}</div>
        {previa.detalhe && <div style={{ display: "flex", fontSize: 32, lineHeight: 1.35, color: cores.textoSuave }}>{previa.detalhe}</div>}
        {previa.selo && selo(previa.selo, cores)}
      </div>
    </div>
  );
}
