# Mapa do projeto — Cardápio 3D

_Última atualização: 04/12/2026 — estrutura inicial._

Cardápio digital white-label com realidade aumentada. Escopo completo em [`ESCOPO.md`](./ESCOPO.md); registro de testes em [`VALIDACAO.md`](./VALIDACAO.md).

## Stack

- Next.js 16 (App Router, Cache Components, React Compiler), React 19, TypeScript, Tailwind 4.
- `@google/model-viewer`: 3D na página e AR (WebXR, Scene Viewer, Quick Look).
- `@gltf-transform/*` (dev): medir, calibrar e otimizar os GLB.
- `qrcode`: QR Code de avaliação no Google.
- Vitest + Testing Library (jsdom).

## Estrutura

| Caminho | O que é |
|---|---|
| `src/app/` | Rotas. `layout.tsx` (idioma e fonte), `globals.css` (tokens white-label `--marca-*`). |
| `src/features/<feature>/` | MVVM por feature: `models`, `services` (mock), `view-models`, `views`. |
| `src/shared/types/modelo-3d.ts` | Contrato: `DimensoesFisicas`, `Modelo3D`, `ValidacaoEscala`, `OrigemModelo`. |
| `src/test/` | Setup do Vitest e mocks do Next. |
| `public/modelos/<restaurante>/` | GLB/USDZ e capas, separados por restaurante. |
| `docs/` | Escopo, mapa e validação. |

## Fases

1. **Prova funcional** (atual): produto → modelo 3D → "Ver na minha mesa" → AR, com escala travada e prato de teste de 28 cm.
2. Cardápio completo, white-label e QR Code de avaliação sobre o fluxo validado.
3. Painel administrativo (upload de GLB/USDZ, medidas, validação de escala, prévia).

## Pontos de atenção

1. Teste de AR exige HTTPS e um endereço que o celular alcance (Scene Viewer baixa o GLB pela URL).
