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
| 05/12/2026 | Chromium 152 (portal Maestri), 390 px e 1280 px | Roteiro completo abaixo: cardápio, 3D, painel, isolamento. | ✅ com 4 bugs (corrigidos/em correção, ver abaixo) |

### Roteiro de 05/12/2026 (`345a2c4`, Claude Code #2)

Ambiente: `next start -p 3000` (build de produção) no repo principal, aberto num portal do Maestri
(Chromium 152 / Electron 44, Windows 11, desktop). Viewport 390×844 (celular) na maior parte; 1280×900 em /prova-ar.
Servidor reiniciado com `ADMIN_SESSION_SECRET` temporário (sem ele o login do painel não funciona em produção, ver bug 2).
Prints: `C:\Users\cicer\cardapio-wt\validacao-navegador\*.png`.
**Nada aqui valida câmera, AR, ancoragem ou escala real: o desktop não tem AR.**

| # | O que | Resultado | Print |
|---|---|---|---|
| 1 | `/` lista os 3 restaurantes, cada card com as cores do restaurante | OK | 01 |
| 2a | `/demo`, `/bistro-aurora`, `/cantina-da-praca`: tema de cada um (verde claro, escuro, azul/creme) | OK | 02, 05, 06 |
| 2b | QR de avaliação no canto superior direito (demo e cantina); some no bistro (sem link) | OK | 02, 06, 05 |
| 2c | Clique no QR abre nova aba; na aba nova `window.opener = null` e `document.referrer` vazio | OK | — |
| 2d | Busca "PAO" encontra "Pão de queijo" (sem acento/maiúscula); "feijoada" → aviso + "Limpar busca e filtro" | OK | — |
| 2e | Filtro "Com visualização 3D" (aria-pressed) deixa só prato de teste e abacate; desligar volta tudo | OK | 03 |
| 2f | Navegação de categorias: âncoras funcionam; ao rolar, cabeçalho fica em top 0 e a navegação em top 72 px | OK | 04, 07 |
| 3a | `/demo/abacate-demonstrativo`: capa antes, "Ver em 3D" carrega com progresso (0% → 98% → pronto) | OK | 08, 09 |
| 3b | Girar (setas do teclado mudam a órbita) e zoom (roda: raio 0,214 → 0,116) | OK (eventos simulados, sem mouse físico) | 10 |
| 3c | Mensagem "Realidade aumentada indisponível neste aparelho. Gire o prato em 3D aqui." | OK (esperado no desktop) | 09 |
| 3d | `ar-scale="fixed"`, `ar-modes="webxr scene-viewer quick-look"`, `ar-placement="floor"` no model-viewer | OK (atributos; AR não testado) | — |
| 3e | "Voltar ao cardápio" e o botão voltar do navegador: QR continua no cabeçalho | OK | — |
| 3f | Cantina: prato com GLB próprio (`/modelos/cantina-da-praca/…`) mede 28,00 × 28,00 × 2,50 cm no `getDimensions()` | OK (medida do arquivo no navegador) | — |
| 4 | `/prova-ar`: os 2 modelos carregam; prato 28,00 × 28,00 × 2,50 cm, abacate 10,00 × 6,77 × 4,39 cm | OK | 11, 12 |
| 5a | `/painel` sem sessão → 307 para `/painel/entrar`; cookie forjado → 307 | OK | — |
| 5b | Login com senha errada → "E-mail ou senha inválidos." | OK, mas o e-mail é apagado (bug 3) | — |
| 5c | Login `admin@demo.example` → `/painel`; cookie de sessão não aparece em `document.cookie` (httpOnly) | OK | — |
| 5d | Telas do painel com estilo | **FALHA** (bug 1) | 13, 14 |
| 5e | Identidade: cor e link mudam a prévia; link `http:` → "Use um endereço HTTPS do Google." e QR some; texto ≈ fundo → aviso de contraste 4,5:1; salvar grava em `localStorage` (`cardapio3d:painel:v1:demo`) | OK | 15 |
| 5f | Categorias: criar "Sobremesas", subir, excluir | OK (excluir sem confirmação) | — |
| 5g | Produto novo com medidas 10 × 6,8 × 4,4 cm + GLB do abacate → "Escala conferida no arquivo 3D" (erros 0% / 0,48% / 0,2%), interruptor de AR liberado | OK | 16 |
| 5h | Largura 28 cm → "Escala reprovada" (64,29%), AR desabilitado com "Corrija a escala do GLB para habilitar AR."; "Conferi em um celular…" também desabilitado | OK | 17 |
| 5i | Salvar produto (exige foto de capa) → aparece na lista e no `localStorage`; não aparece no `/demo` público (DECISÃO da onda) | OK | 18 |
| 6a | Logado como demo: `/painel?restaurante=bistro-aurora` e `?slug=cantina-da-praca` continuam no demo; `/painel/bistro-aurora` → 404 | OK | — |
| 6b | Logado como bistro-aurora: não vê o produto criado no demo; painel mostra só os produtos do bistro | OK | — |
| 7 | Console do navegador | Só 1 aviso do model-viewer: `rAF timed out in updateSource` (portal em segundo plano); nenhum erro | — |
| 8 | HTTP: `/nao-existe` 404; `/demo/nao-existe` **200** com `noindex` e a tela "Produto não encontrado" | Atenção (bug 4) | — |

#### Bugs

1. **CSS do painel não é aplicado (todas as telas do painel sem estilo; no login os campos ficam invisíveis).**
   Passos: `next build` + `next start`, abrir `/painel/entrar`.
   Causa provável: a regra `turbopack.rules["*.css"]` do `next.config.ts` (loader `@tailwindcss/turbopack`, `as: "*.css"`) também pega `painel.module.css`, que sai como CSS global (`.page{…}` sem hash no `.next/static/chunks/*.css`) e `css.page` fica `undefined` no JS (`className=""`). Os testes não pegam porque o Vitest roda com `css: false`.
   Correção possível: restringir a regra para não pegar `*.module.css` ou trocar o módulo por classes Tailwind. O editor de modelo 3D, que usa Tailwind, aparece com estilo.
2. **Login do painel em produção exige `ADMIN_SESSION_SECRET`.** Sem ela: "A sessão do painel precisa ser configurada." Documentar a variável, por exemplo em `.env.example` e na Vercel.
3. **Login com senha errada apaga o e-mail digitado.** Passos: errar a senha e enviar; o campo e-mail volta vazio, porque o form action do React 19 reseta o formulário. Correção: manter o valor (`defaultValue` vindo do estado da action).
4. **Produto inexistente responde HTTP 200, não 404, em `/demo/nao-existe`.** A tela e o `noindex` estão certos. Causa provável: com `loading.tsx`, o streaming começa antes do `notFound()`. O restaurante inexistente (`/nao-existe`) dá 404.

#### Pequenas observações (não bloqueiam)
- Nome do restaurante truncado no cabeçalho em 390 px ("Restaurante De…").
- Botão "Ver em 3D" do visualizador tem 40 px de altura (meta: 44 px).
- `/prova-ar` chama o prato de teste de "Modelo demonstrativo" (é recurso de teste).
- Excluir categoria/produto no painel não pede confirmação.
- Após "Sair", os dados do painel do restaurante anterior continuam no `localStorage` do navegador. O mock não mostra esses dados a outro admin, mas o back-end real não deve guardar dados sensíveis no navegador.

**Situação dos bugs (maestro):** 1 corrigido em `fix/painel-tailwind` (95f354a, conferido no build); 2 e 3 vão junto com a ligação do painel ao back-end (`feat/painel-backend`); 4 e as observações do cardápio/visualizador entram na fila do Claude Code #2. A CSP (`fix/csp`) entrou depois deste roteiro: precisa de nova passada no navegador.

## Testes físicos realizados

| Data | Aparelho / SO / navegador | Modo de AR (WebXR, Scene Viewer, Quick Look) | Modelo | Medida real × virtual | Ancorado? | Observações |
|---|---|---|---|---|---|---|

## Testes físicos pendentes

- [ ] Android com ARCore (Chrome): "Ver na minha mesa" abre, detecta a mesa, prato ancorado, escala travada.
- [ ] iPhone (Safari, Quick Look): mesmo roteiro, com o USDZ.
- [ ] Prato de teste de 28 cm comparado a um prato físico medido (Android e iPhone).
- [ ] Aparelho sem suporte a AR: cardápio e 3D na página funcionam, aviso de AR indisponível aparece.
- [ ] Voltar do visualizador nativo para o cardápio: QR Code de avaliação continua acessível.
