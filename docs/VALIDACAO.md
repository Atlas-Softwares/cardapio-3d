# Validação

Registro separado por tipo de teste (exigência do `docs/ESCOPO.md`, item 9).
**Câmera, ancoragem e escala real só contam como validadas depois de um teste físico no aparelho.**

## Testes automatizados

| Data | Branch | O que cobre | Resultado |
|---|---|---|---|
| 04/12/2026 | teste/integracao | 92 testes Vitest: medição/calibração/validação de GLB, prato procedural, estados do visualizador (capa, progresso, erro, AR disponível/indisponível/falhou, fim da consulta), cardápio, rotas, isolamento entre restaurantes, QR de avaliação. `modelos:validar`: prato 28,00 × 28,00 × 2,50 cm e abacate 10,00 × 6,77 × 4,39 cm (tolerância 2%), base em Y = 0. tsc, lint e `next build`. | ✅ |
| 05/12/2026 | teste/integracao | 172 testes Vitest: + painel (sessão, autorização por restaurante, store, telas), editor de modelo 3D (leitura e validação de GLB/USDZ, conferência de escala, AR bloqueado), cardápio completo (busca, filtro, cantina, slugs reservados). tsc, lint e `next build`. | ✅ |
| 22/12/2026 | feat/modelo-otimizar-no-envio (base `2d75ab4`) | Suíte inteira: 119 arquivos e 817 testes Vitest (`--maxWorkers=1`), com a otimização do GLB no envio e o aviso de divergência acima de 10%. tsc e eslint. Sem `next build` (regra da RAM). | ✅ |

## Teste de fumaça no navegador (sob demanda)

`npm run test:navegador` (`scripts/navegador/fumaca.mjs`) percorre o site de verdade no Chrome, contra um **build de produção**. Existe porque o #412 passou por todos os testes unitários e só apareceu no `next start`: depois de qualquer edição no painel (`updateTag`), tocar num card levava à tela "This page couldn’t load".

- **Nunca roda** no `npm test`, no `vitest` nem na cobertura. É `.mjs` fora de `src/`.
- **Não sobe servidor nem faz build** (regra da RAM): você sobe o servidor e o roteiro só o usa. No PC de 8 GB, confira antes que nenhum outro servidor ou suíte está rodando.
- Usa o `playwright-core` (devDependency, sem baixar navegador) com o **Chrome instalado**. Para outro navegador, aponte `CARDAPIO_CHROME` para o executável, por exemplo o Edge.

**Como rodar** (Git Bash, na raiz do worktree; use uma pasta de banco **fora do OneDrive**):

```bash
export CARDAPIO_BANCO_LOCAL=1 CARDAPIO_PGLITE_DIR=C:/Users/cicer/cardapio-wt/dados-fumaca/pglite
npm run db:migrar && npm run db:semear      # banco próprio, com o admin admin@demo.test
npx next build
npx next start -p 3003 -H 127.0.0.1         # deixe rodando (outro terminal ou em segundo plano)
CARDAPIO_URL_TESTE=http://127.0.0.1:3003 npm run test:navegador
```

Derrube o servidor ao terminar. Sem `CARDAPIO_URL_TESTE`, o roteiro usa `http://localhost:3000`.

| Variável | Para quê |
|---|---|
| `CARDAPIO_URL_TESTE` | Endereço do servidor já rodando (padrão `http://localhost:3000`). |
| `CARDAPIO_CHROME` | Caminho de outro navegador Chromium; sem ela, usa o Chrome instalado (`channel: "chrome"`). |
| `CARDAPIO_CASOS` | Só alguns casos, por número: `CARDAPIO_CASOS=1,2`. |
| `CARDAPIO_NAVEGADOR_VISIVEL=1` | Abre a janela do navegador, para acompanhar. |
| `CARDAPIO_PRAZO_TESTE` | Espera máxima de cada passo em ms (padrão 15000). |
| `CARDAPIO_SEGREDO_QR` | O mesmo do servidor, para o caso 4 conferir o botão com o token certo. Sem ela, no servidor local vale o segredo de desenvolvimento; num site hospedado, o caso 4 vira teste de segurança. |
| `CARDAPIO_ADMIN_EMAIL`, `CARDAPIO_ADMIN_SENHA` | Admin do caso 2, que **escreve** no banco (e desfaz). No servidor local, sem elas, usa `admin@demo.test`; num site hospedado, sem elas, o caso 2 é **pulado**. |

**Casos** (uma linha `OK`, `FALHA` ou `PULADO` por caso, e `aviso:` quando algo merece atenção sem reprovar; o código de saída é 1 se algum falhar). Contra o site hospedado, sem credenciais, tudo é **somente leitura**:

1. **Cards:** em `/demo`, toca em cada card, confere o `h1` com o nome do prato e volta pelo histórico, sem `pageerror` nem a tela de erro do Next.
2. **Destaque (o #412):**
   1. Entra no painel como `admin@demo.test`, liga o Destaque de um prato e confirma no diálogo.
   2. Abre "Ver cardápio público" e confere o prato na seção Destaques.
   3. Toca em todos os cards de novo.
   4. Desfaz o Destaque, recarrega e navega mais uma vez.
   5. Se algo falhar no meio, o Destaque é desfeito assim mesmo.
3. **Idioma:** `?lang=en` troca a busca e as dietas para o inglês; sem o parâmetro, ficam em português.
4. **Garçom:** `/demo?mesa=3` (sem `t`) não mostra "Chamar garçom". Não chama o garçom de verdade.
   - Com `CARDAPIO_SEGREDO_QR` no ambiente, ou no servidor local: o token gerado com `gerarTokenMesa` mostra o botão.
   - Num site hospedado sem o segredo, é teste de segurança: um token forjado com o segredo de desenvolvimento **não** pode mostrar o botão.
5. **Imagens de compartilhamento:** `/demo/opengraph-image` e `/demo/<prato>/opengraph-image` respondem 200 em `image/png`.
6. **Acesso:** `/painel`, `/plataforma` e `/painel/qr-mesas` sem sessão vão para `/painel/entrar`. Login com e-mail inexistente e senha errada mostra "E-mail ou senha inválidos." e não cria o cookie `cardapio_sessao`.
7. **Saúde:** `/api/saude` responde JSON; a linha mostra versão, banco, migrations, armazenamento e variáveis. Banco ou Blob com erro, migration atrasada e 429 saem como `aviso`, sem reprovar.

Exemplo contra o site hospedado (somente leitura): `CARDAPIO_URL_TESTE=https://cardapio-3d-atlas.vercel.app npm run test:navegador`.

## Testes no navegador (desktop/emulação)

> **Um restaurante de teste** (`chore/um-restaurante`, 06/12/2026). A semente e a vitrine agora gravam só o `demo`. Os roteiros abaixo, até 05/12, usaram três restaurantes: `demo`, `bistro-aurora` e `cantina-da-praca`. Esses dois saíram do código.
>
> Para repetir um passo que pede um segundo restaurante, crie-o pela `/plataforma`: isolamento no painel, tema escuro ou cardápio sem link de avaliação. Nos testes automatizados, o segundo restaurante é a fixture `src/test/restaurante-extra.ts`.

| Data | Navegador | O que foi conferido | Resultado |
|---|---|---|---|
| 04/12/2026 | HTTP (curl em `next start`) | Rotas 200 (`/`, `/demo`, produtos, `/bistro-aurora`, `/prova-ar`); 404 para restaurante inexistente e produto de outro restaurante; GLB como `model/gltf-binary`; Permissions-Policy libera câmera e WebXR; QR de avaliação no HTML. | ✅ |
| 05/12/2026 | HTTP (curl em `next start`) | `/cantina-da-praca` e produto 200; GLB da cantina servido da pasta dela; `/painel` sem sessão e com cookie forjado → 307 para `/painel/entrar`. | ✅ |
| 05/12/2026 | Chromium 152 (portal Maestri), 390 px e 1280 px | Roteiro completo abaixo: cardápio, 3D, painel, isolamento. | ✅ com 4 bugs (corrigidos/em correção, ver abaixo) |
| 05/12/2026 | Chromium (portal Maestri), 390 px | Roteiro 2 abaixo: CSP, 404 reais, back-end e painel reais (login, bloqueio, identidade, upload de foto e GLB, escala, exclusão, logout, isolamento), contraste do tema "Brasa". | ✅ (1 bug achado e corrigido em `4db8d53`) |
| 05/12/2026 | Chromium (portal Maestri), 390 px | Roteiro 3 abaixo: novo design do cardápio nas 3 marcas e do produto (Girar em 3D, progresso, dica, "Ver na minha mesa", folha "Como funciona", aviso sem AR), plataforma (criar, publicar, convidar, senha temporária e troca obrigatória), QR das mesas e CSP. | ✅ com 3 achados e 1 observação, corrigidos em `fix/achados-navegador-3` e conferidos no build `e12cebf` |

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

### Roteiro 2 de 05/12/2026 (`4aff631` e `0a17189`, Claude Code #2)

Ambiente: `CARDAPIO_BANCO_LOCAL=1 npx next start -p 3000` (build de produção, banco local semeado) no repo principal, portal do Maestri em 390×844.
- Parte 1 rodou no build `4aff631`.
- Parte 2 rodou no build `0a17189`, que inclui a correção `4db8d53` e os tokens de design (tema padrão "Brasa").

Com a janela do Maestri escondida, os cliques e envios foram feitos por `evaluate` (`click()`, `requestSubmit()`, arquivos por `DataTransfer`):
- O GLB é `public/modelos/demo/abacate.glb`, lido pelo próprio servidor.
- A foto é um PNG 800×600 gerado em canvas.

As violações de CSP foram lidas com `ReportingObserver` (`buffered: true`). O único relato, um `script-src eval` sem arquivo de origem, vem do `evaluate` do Maestri: os chunks não usam `eval`.
Prints: `C:/Users/cicer/cardapio-wt/validacao-navegador-2/*.png` (relatório completo em `TESTES-NO-NAVEGADOR-2.md`, na mesma pasta).
**Nada aqui valida câmera, AR, ancoragem ou escala real.**

| # | O que | Resultado | Print |
|---|---|---|---|
| 1 | CSP e console em `/`, nos 3 cardápios, nos produtos, nos 404s, em `/prova-ar`, no painel e no "Ver em 3D" (inclusive GLB enviado em `/arquivos/…`); cabeçalhos CSP, HSTS, `X-Frame-Options: DENY` e `Referrer-Policy` presentes | OK: nenhuma violação da aplicação, console e log do servidor limpos | 02–05, 09, 18 |
| 2 | Status: os cardápios e os produtos → 200. Respondem **404**: `/demo/nao-existe`, produto de outro restaurante, `/nao-existe` e `/painel/demo`. `/painel` sem sessão → 307 | OK | 06–08, 13 |
| 3a | Login `admin@demo.test` → `/painel` | No `4aff631`: **500** ("Chave de arquivo inválida.": o painel não resolvia os GLB estáticos da semente). Corrigido em `4db8d53` e OK no `0a17189` | — |
| 3b | Senha errada: o e-mail fica, a senha é limpa, aparece "E-mail ou senha inválidos." | OK | 19 |
| 3c | 6 senhas erradas seguidas (bistrô): a 6ª mostra "Limite de tentativas atingido…", e depois até a senha certa é recusada | OK | 01 |
| 4 | Identidade (demo e bistrô): nome e cor mudam na hora em `/<slug>`, na página de produto e em `/` (cache invalidado) | OK | 18 |
| 5 | Categoria + produto com foto e GLB: o card público mostra "Ver em 3D"; o model-viewer carrega `/arquivos/<uuid>/<uuid>/<sha256>.glb` e mede 10,00 × 6,77 × 4,39 cm | OK | 17, 18 |
| 6 | Largura 28 cm → "Escala reprovada" (64,29%), AR e "Conferi em um celular…" desabilitados. Salvo assim, o produto aparece sem 3D. Com 10 cm o servidor reconfere e libera o AR | OK | 17 |
| 7 | Excluir produto e categoria pede `confirm()`; cancelar mantém; confirmar remove, e a página, o GLB e a foto em `/arquivos/…` dão 404 | OK | — |
| 8 | Sair → `/painel/entrar`; `/painel` volta para a entrada; `localStorage` vazio | OK | — |
| 9 | Isolamento: cada admin só vê as categorias e os produtos do próprio restaurante; `?restaurante=…` na URL é ignorado | OK | — |
| 10 | Tema "Brasa": contraste WCAG medido em todo texto visível das páginas públicas, dos 404s, de `/prova-ar` e de `/painel/entrar`, sem nada abaixo de 4,5:1 (ou 3:1 em texto grande) | OK | 10, 12–15 |

**Achados:**
- O 500 do painel foi corrigido em `4db8d53`.
- O contador de login por IP compartilhado foi registrado em `docs/seguranca` (item 10, `c6bca97`).
- Pequenos, que não bloqueiam:
  - Os títulos do painel usam `font-serif` e caem em Georgia/Times.
  - "Modelo 3D" aparece duplicado no formulário de produto.
  - O título da aba do 404 de restaurante diferia do de produto (corrigido em `feat/design-cardapio`).

### Roteiro 3 de 05/12/2026 (`a4471e0`, Claude Code #2)

- **Ambiente:** `CARDAPIO_BANCO_LOCAL=1 npx next start -p 3000` (build do maestro) no repo principal, portal do Maestri em 390×844. É um navegador de desktop: tem barra de rolagem de cerca de 15 px e não tem AR.
- **Método:** os cliques e envios foram feitos por `evaluate`. O único relato de CSP é o `script-src eval` do próprio `evaluate` do Maestri, que aparece uma vez por chamada.
- **Prints:** `C:/Users/cicer/cardapio-wt/validacao-navegador-3/*.png`. O relatório completo está em `TESTES-NO-NAVEGADOR-3.md`, na mesma pasta.

**Nada aqui valida câmera, AR, ancoragem ou escala real.**

| # | O que | Resultado | Print |
|---|---|---|---|
| 1a | Cardápio nas 3 marcas comparado ao Figma (8:2, 9:425, 9:780) | **FALHA** (A1): a lista estoura a largura (documento de 1151 px em 390). Com a correção aplicada no navegador, bate com o Figma: cabeçalho de 64 px, busca, chips de 44 px, card de 120 px e selo | 01–04 |
| 1b | Diálogo do QR de avaliação | OK: modal com o foco nele, link `writereview` com `rel="noopener noreferrer"`, Esc devolve o foco ao botão "Avalie no Google" | 05 |
| 1c | Estado vazio (tela 8) | OK: "Nenhum prato com “feijoada”" + "Ver cardápio completo" | 06 |
| 1d | Categoria ativa e chips | OK ao abrir e ao tocar num chip (o título para a 136 px do topo). **A2**: no fim da página, a última categoria não fica ativa | 07 |
| 2a | Produto: estrutura da tela 2 e "Girar em 3D" | OK. **A3**: ao tocar, o botão some e o foco cai no `<body>` | 08 |
| 2b | Progresso e dica de gesto | OK: "Preparando o prato em 3D… 0% → 88% → 98%" e depois "Arraste para girar · pince para aproximar" | 09, 10 |
| 2c | Barra "Ver na minha mesa" | OK: fixa no rodapé, botão de 52 px | 08 |
| 2d | Folha "Como funciona" (primeira vez) | OK: 3 passos, progresso e "Agora não"; fecha sozinha no desktop sem AR (previsto) e não marca como vista. **A3**: o foco cai no `<body>` ao fechar | 11 |
| 2e | Aviso de AR indisponível | OK. **O1**: dizia "Este celular…" também no desktop | 10 |
| 3a | `/plataforma`: criar restaurante | OK: nasce em preparação, com 404 no público | 12 |
| 3b | Publicar, despublicar e publicar de novo | OK: 200, 404 e 200, com o status anunciado | — |
| 3c | Convidar admin | OK: a senha temporária aparece uma vez, com o aviso de canal seguro | 13 |
| 3d | Entrar com a senha temporária | OK: toda rota (`/painel`, `/painel/qr-mesas`, `/plataforma`) leva a `/painel/trocar-senha` | 14 |
| 3e | Troca obrigatória | OK: senha curta e senhas diferentes são recusadas com mensagem; a válida leva a `/painel`; a temporária deixa de valer | — |
| 3f | Painel do novo restaurante | OK: isolado, sem categorias nem produtos | 15 |
| 4a | `/painel/qr-mesas`: 1, 2 e 4 por folha | OK: 1, 2 e 4 cartões, com o chip ativo certo | 16 |
| 4b | Link do QR | OK: o SVG é idêntico ao QR de `http://localhost:3000/demo` gerado com `qrcode` e as mesmas opções | — |
| 4c | Impressão | Aproximado: as regras `@media print` aplicadas na tela em A4 (794×1123) fazem os 3 modos caberem numa página, com a interface escondida. O diálogo de impressão real não foi aberto | 17 |
| 5 | CSP, cabeçalhos e console | OK: sem violações da aplicação e console vazio. O título do 404 é igual para restaurante e produto | — |

**Achados:**

| Achado | Severidade | Onde | Status |
|---|---|---|---|
| A1: a lista de cards estoura a largura no celular (a coluna implícita do grid cresce com a descrição `truncate`) | Alta | `cardapio-interativo.tsx` | Corrigido com `grid-cols-1` e teste da classe, em `fix/achados-navegador-3` (`f3a0eb0`). **Conferido** no `e12cebf`: sem rolagem horizontal nas 3 marcas (documento = largura útil; card de 343 px) |
| A2: a última categoria não fica ativa no fim da página | Baixa | `use-categoria-ativa.ts` | Corrigido: no fim da rolagem, a última fica ativa; com testes (`eec2417`). **Conferido** no `e12cebf`: na cantina, "Bebidas" fica ativa no fim (título a 500 px do topo), e "Teste de escala" volta a ser a ativa no topo |
| A3: o foco cai no `<body>` quando "Girar em 3D" ou "Tentar de novo" somem, e quando a folha fecha sem AR | Média | `visualizador-3d.tsx`, `use-ver-na-mesa.ts` | Corrigido: o palco é um grupo focável (`tabIndex -1`) que recebe o foco e é descrito pelo aviso de AR; com testes (`840a5b1`). **Conferido** no `e12cebf`: depois de "Girar em 3D" e depois que a folha fecha no desktop, `activeElement` é o palco ("<prato> em 3D"), com a descrição "Este aparelho não abre a câmera em 3D…" |
| O1: "Este celular não abre a câmera em 3D" também aparece no desktop | Texto | `visualizador-3d.tsx` | Corrigido para "Este aparelho…" (`1ab850d`); `docs/DESIGN.md` e o protótipo atualizados em `3e985ea`. **Conferido** no `e12cebf` |

**Conferência no build `e12cebf` (inclui `feat/design-painel`), com `admin@demo.test` em 1280 e 390 px.** Prints de 20 a 29 na mesma pasta.

| # | O que | Resultado | Print |
|---|---|---|---|
| P1 | Barra lateral (1280) com Produtos, Categorias, Aparência do cardápio, Ver cardápio público, QR das mesas e Sair. Em 390 vira uma faixa rolável no topo; os 5 itens existem, mas só os 3 primeiros cabem na tela | OK. A seção atual usa `aria-pressed` | 23, 27 |
| P2 | Situação de cada produto ("Falta testar no celular", "Só com foto") e o resumo "2 faltam testar" | OK | 23, 27 |
| P3 | Editar com 4 etapas: o indicador marca as feitas com ✓; o foco vai para o título da etapa; em 390 o indicador quebra em 3 linhas, sem estourar a largura | OK. A etapa 4 não é clicável (DECISÃO: o teste no celular ainda mora na etapa 3, até `feat/design-editor-3d`) | 24, 25, 28 |
| P4 | Diálogo de excluir: `<dialog>` modal com o foco em "Cancelar"; "Cancelar" e o evento `cancel` (Esc) fecham sem excluir e devolvem o foco ao botão "Excluir …"; cabe em 390 | OK. A tecla Esc sintética do Maestri não dispara o `cancel` nativo, então o evento foi disparado direto | 26, 29 |
| P5 | Console e CSP no painel e no editor 3D (com "Girar em 3D") | OK | — |

**Observações do painel (não bloqueiam):**
- Em 390 px, a faixa de seções mostra a barra de rolagem horizontal no desktop. No celular a barra é sobreposta; dá para escondê-la com `[scrollbar-width:none]`, como nos chips do cardápio.
- A etapa 3 (Modelo 3D) ainda usa o editor antigo: botões retangulares ("Trocar arquivo GLB", "Remover modelo", "Selecionar USDZ opcional") e um divisor com espaço vazio no topo do cartão. Deve mudar com `feat/design-editor-3d`.
- Se o navegador não der foco ao botão no clique (o Safari no Mac não dá), o foco não tem para onde voltar ao fechar o diálogo de excluir.

**Dados de teste no banco local:** o restaurante `teste-navegador-3` (publicado) e o admin `admin@teste-navegador-3.test`.

### Roteiro 4 de 05/12/2026 (`6ef5eef`, develop, Claude Code to design)

- **Ambiente:** worktree `cardapio-wt/teste4` (branch `docs/validacao-4`), banco local novo (`CARDAPIO_BANCO_LOCAL=1 npm run db:migrar && npm run db:semear`), `next build` e `next start -p 3001`.
- **Método:** Edge headless controlado pelo DevTools Protocol, com um roteiro em Node e sem dependências novas.
  - O viewport foi emulado em 390×844 (móvel, com toque e sem a barra de rolagem de 15 px) e em 1280×900.
  - `prefers-reduced-motion` foi emulado com `Emulation.setEmulatedMedia`.
  - As transições foram medidas interceptando `document.startViewTransition` e lendo `getAnimations()` dos pseudo-elementos.
  - A folha "Como funciona" só aparece com AR, então nela o user agent foi o do Chrome Android: o model-viewer o trata como Scene Viewer.
- **Prints:** `docs/validacao/navegador-4/01–13`. Nenhum print mostra senha.

**Nada aqui valida câmera, AR, ancoragem ou escala real.**

| # | O que | Resultado | Print |
|---|---|---|---|
| 1a | Abrir prato (`/demo` → abacate, com a busca "a") | OK: tipo `abrir-produto`. A foto vai da miniatura para o palco (grupo compartilhado de 280 ms), e a rota sai em 120 ms e entra em 200 ms (`movimento-rota`, 1 rem) | 05 |
| 1b | Voltar ao cardápio | OK: tipo `voltar-cardapio`, a foto volta para a miniatura e a rota desliza para o outro lado. A URL (`/demo?q=a`), a busca "a" e a categoria ativa se mantêm. Ver **O1** (7 px) e **A1** (foco) | 06 |
| 1c | Fade do carregamento | OK: ao abrir `/demo`, o esqueleto sai em 120 ms e o conteúdo entra em 200 ms (`movimento-opacidade`) | — |
| 1d | Toque nos botões | OK: `.movimento-pressionar` tem transição de `scale` de 120 ms (0,98 no `:active`) | — |
| 1e | Folha "Como funciona" | OK: no 1º toque, o botão vira "Preparando o prato…" com progresso, e a folha abre em cerca de 0,6 s, quando o 3D carrega (previsto). Abre com transição de 200 ms; Esc fecha e devolve o foco a "Ver na minha mesa" | 08 |
| 1f | Diálogo do QR de avaliação | OK: aos 40 ms a opacidade está no meio (0,51 em 390 px; 0,19 em 1280 px), com transição de 200 ms | — |
| 1g | `prefers-reduced-motion: reduce` | OK: nada anima. Carregamento, abrir e voltar não criam nenhuma animação nos pseudo-elementos (só o `root` com 0 ms). Botões e diálogos ficam em 0,01 ms; a folha abre já no lugar (`translate: none`, opacidade 1) | 07 |
| 2a | Estatísticas, 7 dias (`admin@demo.test`) | OK: os totais batem com a soma dos pratos (141 visualizações, 37 aberturas do 3D, 21 toques, taxa 37/141 = 26,2%). Abacate: 37/97 = 38,1% | 10 |
| 2b | Estatísticas, 30 dias | OK: 283 / 78 / 40, taxa 27,6% (78/283); abacate 40,6% (78/192). O botão ativo usa `aria-pressed` | 09 |
| 2c | Ordenação | **Não comprovada** (ver **O2**): os 5 critérios mostram a mesma ordem, porque a semente só tem 2 pratos com eventos | — |
| 2d | Estatísticas em 390 px | OK: cartões 2×2, sem rolagem horizontal (documento = 390 px) | 09 |
| 3a | Editor, etapa 3 (Modelo 3D), em 390 px | OK: cartões do Figma 10:193 em coluna única, interruptor liberado com o motivo, prévia no fim, sem rolagem horizontal e todos os alvos com ≥ 44 px. Ver **O5** | 11 |
| 3b | Editor, etapa 4 (Testar no celular), em 390 px | OK: passos, "O tamanho bateu?", QR, endereço e aviso de HTTPS em coluna única; o indicador quebra em 2 linhas; alvos ≥ 44 px | 12 |
| 4a | Plataforma: convidar administrador (Bistrô) | OK: "Acesso liberado para …" e a senha temporária mostrada uma vez | 13 |
| 4b | Reenviar o convite para o mesmo e-mail | OK: "Nova senha provisória gerada para …", com senha diferente. A senha antiga passa a dar "E-mail ou senha inválidos." e a nova leva a `/painel/trocar-senha`. Testado em 1280 e 390 px. Ver **O6** | — |
| 5a | Nova home (`/`) | OK: "Cardápio 3D" e os 3 restaurantes de demonstração como cartões na cor de cada marca, sem rolagem horizontal em 390 e 1280 px. Ver **O8** | 01, 02 |
| 5b | 404 (`/nao-existe-xyz`) | OK: "Cardápio não encontrado", o texto de ajuda e "Ver os restaurantes" → `/` | 03, 04 |
| 6 | Achados do teste 3 no painel | OK: (a) a faixa de seções está com `scrollbar-width: none`, sem barra em 390 px; (b) a etapa 3 está no visual novo; (c) com um clique que não dá foco ao botão (como no Safari), cancelar o diálogo de excluir leva o foco ao título "Produtos" | 11 |
| 7 | Console | OK: nenhuma exceção de JavaScript em nenhum roteiro | — |

**Achados:**

| Achado | Severidade | Onde | Status |
|---|---|---|---|
| A1: o foco cai no `<body>` ao abrir um prato e ao voltar à lista. Quem usa teclado ou leitor de tela perde o lugar e recomeça do topo. Passo a passo: em `/demo`, ative o card "Abacate" (Enter); `document.activeElement` = `BODY`. Ative "Voltar ao cardápio"; de novo `BODY`, e não o card de onde saiu. Sugestão: no produto, focar o `h1`; na volta, focar o card do prato aberto (o caminho já identifica o prato) | Média | `features/cardapio` (navegação lista ↔ produto) | Corrigido (`fix/foco-e-ajustes-teste-4`). **Conferido** no roteiro 5 (2a e 2b) |

**Observações (não bloqueiam):**
- **O1:** na volta, o card fica 7 px acima de onde estava (de 345 para 338 px do topo; `scrollY` de 77 para 84). É imperceptível. Começando de `scrollY` 84, a volta é exata.
- **O2:** a ordenação das estatísticas não dá para comprovar com a semente atual, porque só abacate e suco têm eventos. O abacate lidera em todos os números e também vem antes em ordem alfabética. O código ordena com desempate por nome (`use-estatisticas.ts`, `ordenarPratos`). Sugestão: dar à semente um 3º prato que inverta a ordem (ex.: pão de queijo com mais visualizações e nenhuma abertura do 3D).
- **O3:** pratos sem eventos no período (prato de referência, pão de queijo) não aparecem em "Por prato". Confirmar se é de propósito; o dono pode querer ver o prato com 0.
- **O4 (texto):** "Uso do cardápio e do 3D, por dia em UTC". "UTC" é jargão para o dono do restaurante; sugestão: "por dia (horário UTC, 3 horas à frente de Brasília)".
- **O5:** etapa 3, cartão "Arquivo 3D do prato": sobra um espaço vazio entre "Selecionar USDZ opcional" e "Remover modelo" (o espaçamento do cartão somado à área de toque).
- **O6:** na plataforma, o campo de e-mail se esvazia depois do convite; para reemitir, é preciso digitar o mesmo e-mail de novo. A senha temporária (32 caracteres em fonte monoespaçada) ocupa a largura toda em 390 px; em telas de 320 px, conferir se quebra a linha.
- **O7:** com um user agent de iPhone ou Android, a folha "Como funciona" só abre depois que o 3D carrega (o botão mostra o progresso enquanto isso). É o previsto, e fica registrado para o teste físico.
- **O8 (texto):** na home, "Restaurante Demonstração" não tem "(exemplo)", ao contrário dos outros dois.

**Dados de teste no banco local do worktree `teste4`:** os admins do Bistrô `teste4-1280@bistro.test`, `teste4b-1280@bistro.test` e `teste4b-390@bistro.test`, além das visitas extras ao abacate (somam nas estatísticas).

### Roteiro 5 de 05/12/2026 (`502de64`, develop, Claude Code to design)

- **Ambiente:** worktree `cardapio-wt/teste5`, branch `docs/validacao-5b` em `origin/develop` `502de64`.
  - Banco PGlite novo fora do OneDrive: `CARDAPIO_PGLITE_DIR=C:/Users/cicer/cardapio-wt/dados-teste5/pglite`, com `db:migrar` e `db:semear`.
  - Servidor: `next build` e depois `next start -p 3001`.
- **Método:** o mesmo do roteiro 4 (Edge headless pelo DevTools Protocol, roteiro em Node, sem dependências).
  - Tamanhos: 390×844 móvel com toque e 1280×900; O6 também em 320 px.
  - Teclado: eventos de tecla reais (`rawKeyDown`/`char`/`keyUp`), então Enter ativa links e Shift+Tab move o foco como num teclado físico.
  - Foco: `document.activeElement` e `:focus-visible`.
  - Nomes acessíveis lidos do DOM. Não houve leitor de tela de verdade.
- **Prints:** `docs/validacao/navegador-5/01–15`. A senha temporária aparece borrada.

**Nada aqui valida câmera, AR, ancoragem ou escala real.**

| # | O que | Resultado | Print |
|---|---|---|---|
| 1a | Selos de dieta no card | OK: o abacate mostra "Vegano", "Vegetariano" e "+2". O "+2" tem `aria-hidden` e o leitor ouve "Mais 2 dietas". Quem não tem dieta não mostra selo | 01 |
| 1b | Chips de dieta | OK: grupo "Dietas" com 4 chips de 44 px, depois de "Em 3D" e antes das categorias, todos com `aria-pressed` | 01 |
| 1c | Filtro `?dieta=` com busca e 3D | OK: "Vegano" gera `?dieta=vegano` e anuncia "1 produto encontrado". Somando "Em 3D" e a busca "abac", a URL fica `?dieta=vegano&3d=1&q=abac` e o link do card leva os três filtros | 02 |
| 1d | Estado vazio | OK: "Nenhum prato para as dietas selecionadas" e "Altere os filtros ou veja o cardápio completo.". Os chips continuam à vista; a navegação de categorias some. "Ver cardápio completo" limpa tudo, inclusive a dieta. Ver **A3** (foco) e **O3** | 03 |
| 1e | Seção do produto | OK: "Dietas e alergênicos" com o aviso "Informação do restaurante. Em caso de alergia, confirme com a equipe." em todos os pratos. Mostra "Leite, Ovo" no pão de queijo, as 4 dietas no abacate e "Não informadas" / "Alergênicos não informados" no suco | 04, 05 |
| 1f | Caixas no cadastro (painel) | OK: "Dietas" (4) e "Contém" (8, em 2 colunas), cada rótulo com 44 px e marcadas conforme o cadastro. Marcar "Leite" num prato vegano e salvar dá o alerta "Selecione dietas compatíveis…" e volta à etapa 1 com o foco no título "Foto e dados". Sem rolagem horizontal. Ver **O1** | 11, 12 |
| 2a | A1: abrir pelo card | OK com mouse e teclado, em 390 e 1280: o foco vai para o `h1`. Pelo teclado (Enter no card), o anel de foco aparece; pelo mouse, não, como deve ser. Aberto direto pelo endereço (como pelo QR), o foco fica no `body` | 06 |
| 2b | A1: voltar ao card | OK: do `h1`, Shift+Tab chega a "Voltar ao cardápio" e Enter volta. O foco cai no link do card de origem, com anel no teclado; o nome acessível é o card inteiro (nome, descrição, preço, selos) | 07 |
| 2c | O1: mesma posição | OK: o card volta exatamente ao mesmo lugar, nos dois modos e nas duas larguras (em 390, `scrollY` 108 e topo 314/508 px antes e depois) | 07 |
| 2d | Produto aberto da lista rolada | **FALHA (A2)**: em 390 px, o produto abre rolado, com o link "Cardápio" sob o cabeçalho fixo | 08 |
| 3a | Estatísticas: horário | OK: "Uso do cardápio e do 3D, por dia no horário de Brasília." | 09 |
| 3b | Totais (7 e 30 dias) | OK: a soma dos pratos bate. 7 dias: 176 visualizações, 58 aberturas do 3D, 34 toques, 33% (58/176). 30 dias: 347 / 124 / 76, 35,7%. Os números incluem as visitas deste roteiro (eventos reais) | 09, 10 |
| 3c | Pratos com zero | OK: o pão de queijo aparece com 0 abertura e 0 toque. Não deu para ver um prato com **todas** as colunas em zero, porque as visitas deste roteiro contaram para todos (ver **O2**) | 09 |
| 3d | Ordenação com o 3º prato | OK: os 5 critérios dão ordens diferentes, com desempate por nome. Visualizações: Abacate > Suco > Prato de referência > Pão. Aberturas: Abacate > Prato > Pão = Suco (por nome). Toques e taxa: **Prato de referência (42; 85,2%) > Abacate** > Pão > Suco. Nome: Abacate > Pão > Prato > Suco | — |
| 4 | O5 (etapa 3) | OK: entre "Selecionar USDZ opcional" e "Remover modelo" não sobra espaço além das áreas de toque de 44 px (0 px entre elas), em 390 e 1280 | 13 |
| 5a | O6: e-mail do convite | OK em 320, 390 e 1280: o campo mantém o e-mail depois do envio, e reenviar sem digitar dá "Nova senha provisória gerada para …" | 15 |
| 5b | O6: senha em 320 px | OK: bloco próprio de 214 px, quebra em 2 linhas sem estourar a tela (documento = 320 px) | 15 |
| 5c | O8: nome de exemplo | OK na home (os 3 com "(exemplo)"), no título da aba e para o leitor. No cabeçalho, em 390 e 320 px, o nome é cortado em "Demonstração…" (`line-clamp-2`, DECISÃO da correção). Em 1280 aparece inteiro | 14 |
| 6 | Console | OK: nenhuma exceção de JavaScript | — |

**Achados:**

| Achado | Severidade | Onde | Status |
|---|---|---|---|
| A2: em 390 px, o produto aberto de uma lista rolada até o fim abre com `scrollY` 49, e o link "Cardápio" fica coberto pelo cabeçalho fixo: topo do link em 31 px, cabeçalho até 64 px, e `elementFromPoint` no centro do link devolve o cabeçalho. Quem toca no topo para voltar acerta o link do cabeçalho (vai para `/demo` sem a busca e sem a posição). Acontece na 1ª e na 2ª abertura. **Passo a passo:** em 390×844, abra `/demo`, role até o fim (`scrollY` 108), toque no card "Pão de queijo". O produto (893 px de altura) abre em `scrollY` 49. **Causa provável:** o roteador só rola até a nova página quando o topo dela não está visível; como o produto é curto, a rolagem da lista é limitada a 49 px e o topo do `main` continua visível. Em 1280 não ocorre, porque a lista não rola. **Sugestão:** no `TituloProduto`, quando o foco vem do card (`consumirFoco("produto")`), rolar para o topo (`scrollTo(0, 0)`) antes de focar o `h1` | Média | `features/cardapio/views/titulo-produto.tsx` | Corrigido em `06d050c` (`scrollTo(0, 0)` antes de focar o título, com teste). **Conferido** no roteiro 6 (26/12) |
| A3: "Ver cardápio completo" (no estado vazio) some ao ser ativado, e o foco cai no `<body>`. **Passo a passo:** em `/demo?dieta=vegano`, busque "suco", ative "Ver cardápio completo"; `activeElement` = `BODY`. O "×" da busca já devolve o foco ao campo; sugestão: fazer o mesmo aqui | Baixa | `features/cardapio/views/cardapio-interativo.tsx` | Corrigido em `06d050c` (o foco vai para a busca, com teste). **Conferido** no roteiro 6 (26/12) |

**Observações (não bloqueiam):**
- **O1:** no passo 1 do cadastro não há "Salvar produto" ("Fechar formulário" e "Continuar: medidas"). Para mudar só uma dieta de um prato pronto, é preciso ir até "Medidas do prato" para salvar.
- **O2:** para conferir "prato com tudo zero" numa próxima rodada, rode o roteiro de estatísticas logo depois do `db:semear`, antes de abrir qualquer produto (o pão de queijo começa com 0 em tudo).
- **O3 (texto):** com busca e dieta ligadas ao mesmo tempo, o estado vazio diz só "Nenhum prato para as dietas selecionadas", mesmo quando a busca também é a causa (ex.: "suco" com Vegano e Em 3D). **Corrigida em `fix/observacoes-teste-5`:** com busca e dieta, o título vira "Nenhum prato com “suco” nas dietas selecionadas" e a dica fala de escrita e filtros, em pt, en e es.
- **O4:** em 390 e 320 px, "(exemplo)" não aparece no cabeçalho do demo (o nome é cortado em 2 linhas). Se for importante ali, trocar o nome por um mais curto, como "Demonstração (exemplo)".
- **O5 (já existia):** no produto sem modelo, "Imagem ilustrativa" aparece duas vezes: dentro do próprio SVG de demonstração e na legenda. **Corrigida em `fix/observacoes-teste-5`:** o texto saiu dos 13 SVGs de demonstração; fica só a legenda da página, que é lida pelo leitor de tela e traduzida.

**Dados de teste no banco do `teste5`:** os admins da Cantina `teste5-320@`, `teste5-390@`, `teste5-1280@` e `teste5b-1280@cantina.test`, e as visitas extras somadas às estatísticas.

### Roteiro 6 de 26/12/2026 (`2b49aa4`, develop, maestro)

Conferência só dos achados A2 e A3 do roteiro 5.

- **Ambiente:** repositório principal com o código da `develop` (`2b49aa4`), `next dev -p 3000` e o PGlite local fora do OneDrive (`CARDAPIO_PGLITE_DIR=C:/Users/cicer/cardapio-dados/pglite`).
- **Método:** Edge headless pelo `playwright-core` que já está no projeto (canal `msedge`, sem baixar navegador).
  - A2 em 390×844, móvel e com toque.
  - A3 em 1280×900, com o foco no botão e Enter.
  - Leitura de `scrollY`, `getBoundingClientRect`, `elementFromPoint` e `document.activeElement`.
- Sem prints.

**Nada aqui valida câmera, AR, ancoragem ou escala real.**

| # | O que | Resultado |
|---|---|---|
| 1 | A2: produto aberto da lista rolada até o fim | OK: a lista estava em `scrollY` 489. O "Pão de queijo (porção)" abre em `/demo/pao-de-queijo` com `scrollY` 0. O link "Cardápio" fica com o topo a 80 px, abaixo do cabeçalho, e `elementFromPoint` no centro dele devolve o próprio link. O foco vai para o `h1` |
| 2 | A3: "Ver cardápio completo" no estado vazio | OK: em `/demo?dieta=vegano` com a busca "suco", o estado vazio aparece. Ativado pelo teclado, ele limpa tudo (URL `/demo`, busca vazia), e o foco vai para o campo "Buscar prato ou bebida" (`input type=search`), não para o `body` |

**Achados:** nenhum.

## Testes físicos realizados

| Data | Aparelho / SO / navegador | Modo de AR (WebXR, Scene Viewer, Quick Look) | Modelo | Medida real × virtual | Ancorado? | Observações |
|---|---|---|---|---|---|---|

## Testes físicos pendentes

- [ ] Android com ARCore (Chrome): "Ver na minha mesa" abre, detecta a mesa, prato ancorado, escala travada.
- [ ] iPhone (Safari, Quick Look): mesmo roteiro, com o USDZ.
- [ ] Prato de teste de 28 cm comparado a um prato físico medido (Android e iPhone).
- [ ] Aparelho sem suporte a AR: cardápio e 3D na página funcionam, aviso de AR indisponível aparece.
- [ ] Voltar do visualizador nativo para o cardápio: QR Code de avaliação continua acessível.
