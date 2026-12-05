# Validação

Registro separado por tipo de teste (exigência do `docs/ESCOPO.md`, item 9).
**Câmera, ancoragem e escala real só contam como validadas depois de um teste físico no aparelho.**

## Testes automatizados

| Data | Branch | O que cobre | Resultado |
|---|---|---|---|
| 04/12/2026 | teste/integracao | 92 testes Vitest: medição/calibração/validação de GLB, prato procedural, estados do visualizador (capa, progresso, erro, AR disponível/indisponível/falhou, fim da consulta), cardápio, rotas, isolamento entre restaurantes, QR de avaliação. `modelos:validar`: prato 28,00 × 28,00 × 2,50 cm e abacate 10,00 × 6,77 × 4,39 cm (tolerância 2%), base em Y = 0. tsc, lint e `next build`. | ✅ |
| 05/12/2026 | teste/integracao | 172 testes Vitest: + painel (sessão, autorização por restaurante, store, telas), editor de modelo 3D (leitura e validação de GLB/USDZ, conferência de escala, AR bloqueado), cardápio completo (busca, filtro, cantina, slugs reservados). tsc, lint e `next build`. | ✅ |

## Testes no navegador (desktop/emulação)

| Data | Navegador | O que foi conferido | Resultado |
|---|---|---|---|
| 04/12/2026 | HTTP (curl em `next start`) | Rotas 200 (`/`, `/demo`, produtos, `/bistro-aurora`, `/prova-ar`); 404 para restaurante inexistente e produto de outro restaurante; GLB como `model/gltf-binary`; Permissions-Policy libera câmera e WebXR; QR de avaliação no HTML. | ✅ |
| 05/12/2026 | HTTP (curl em `next start`) | `/cantina-da-praca` e produto 200; GLB da cantina servido da pasta dela; `/painel` sem sessão e com cookie forjado → 307 para `/painel/entrar`. | ✅ |
| — | Chrome/Safari desktop | Carregar o 3D, girar, progresso, tentar novamente. | ⏳ pendente |

## Testes físicos realizados

| Data | Aparelho / SO / navegador | Modo de AR (WebXR, Scene Viewer, Quick Look) | Modelo | Medida real × virtual | Ancorado? | Observações |
|---|---|---|---|---|---|---|

## Testes físicos pendentes

- [ ] Android com ARCore (Chrome): "Ver na minha mesa" abre, detecta a mesa, prato ancorado, escala travada.
- [ ] iPhone (Safari, Quick Look): mesmo roteiro, com o USDZ.
- [ ] Prato de teste de 28 cm comparado a um prato físico medido (Android e iPhone).
- [ ] Aparelho sem suporte a AR: cardápio e 3D na página funcionam, aviso de AR indisponível aparece.
- [ ] Voltar do visualizador nativo para o cardápio: QR Code de avaliação continua acessível.
