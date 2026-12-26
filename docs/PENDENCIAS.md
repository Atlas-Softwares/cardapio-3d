# Pendências do escopo

Comparação item por item do `docs/ESCOPO.md` (com foco nos critérios de aceitação, §9) e do `docs/VALIDACAO.md` com o código.

- **Data:** 26/12/2026 (primeira versão em 22/12).
- **Código comparado:** a `develop` (`2b49aa4`, igual à `origin/develop`), 39 commits à frente da `main` (`0513c87`, de 07/12, que é a versão no ar).
- **Já na develop desde a versão de 22/12:** `feat/modelo-otimizar-no-envio` (item 14), `fix/glb-apoiado-na-mesa`, `feat/horario-funcionamento` (migration `0010`), `fix/foto-3d-aproximado` (só no painel). O item 16 (orientações do teste no celular) já estava na `main`.
- **Branches ainda fora da develop:**
  - `fix/teste-instavel-idiomas`: banco modelo do PGlite no `globalSetup` dos testes, pronta para integrar;
  - `fix/segredo-qr-por-restaurante` (migration `0011_versao_qr`): ver item 6 do resumo;
  - `docs/seguranca`: nunca entra (é a entrada do back-end).

**Situações:**
- **Feito:** está no código, com teste automatizado.
- **Parcial:** parte está no código; o que falta vem descrito na linha.
- **Falta:** não existe no código.
- **Só o usuário:** depende de um aparelho, de um prato real ou de uma decisão que não temos daqui.

> Câmera, ancoragem e escala real **não** estão validadas. Nenhum teste físico foi registrado até hoje (tabela "Testes físicos realizados" vazia no `VALIDACAO.md`). Build, testes e navegador de desktop não contam (ESCOPO §9).

## Resumo das lacunas

1. **Teste físico do AR em Android e iPhone (só o usuário).** É o que falta para fechar 6 dos 10 critérios do §9: AR abre, prato apoiado na mesa, ver de vários ângulos, escala travada e real, GLB = USDZ, voltar do visualizador nativo com o QR à mão. O roteiro está na seção "Testes físicos pendentes" do `VALIDACAO.md` e no passo 4 do cadastro ("Testar no celular").
2. **Modelo 3D de um prato real do restaurante (só o usuário).** É dependência da entrega (ESCOPO §4). Hoje existem só o abacate demonstrativo (Khronos, CC0, com crédito) e o prato de teste de 28 cm.
   - O "Criar 3D com uma foto" não resolve: gera um prato redondo com a foto por cima. Desde `fix/foto-3d-aproximado`, o painel avisa que é uma aproximação. No cardápio público ainda não aparece nada; o selo é decisão do usuário (ver §4 na tabela).
3. **USDZ enviado pelo restaurante (parcial).** O servidor não consegue medir o USDZ, então a equivalência com o GLB só se confirma no iPhone. Por isso o AR desse produto fica desligado até o "Sim, bateu" no celular. Sem USDZ, o Quick Look usa o arquivo que o model-viewer gera do próprio GLB (mesma escala por construção, a conferir no aparelho).
4. **Base do prato na mesa para GLB enviado direto (resolvido na develop).** `fix/glb-apoiado-na-mesa` entrou junto com o item 14: o envio direto também põe a base em Y = 0. Falta só o teste físico, e a correção chega ao ar com a atualização da `main`.
5. **Achados A2/A3 do roteiro 5 (resolvidos):** corrigidos em `06d050c` e conferidos no navegador no roteiro 6 do `VALIDACAO.md` (26/12).
6. **Fora do código, mas bloqueia a entrega:**
   - **Repositório que a Vercel publica (conferido em 26/12).** `https://cardapio-3d-atlas.vercel.app/api/saude` responde `versao: "0513c87"`, que é a `origin/main` de Atlas-Softwares/cardapio-3d. A produção sai, portanto, da `main` deste repositório. O endereço `cardapio-3d-theta` do `DEPLOY.md` não existe mais (404 `DEPLOYMENT_NOT_FOUND`). A `main` está 39 commits atrás da develop: nada da onda 9 está no ar.
   - **Banco de produção já tem a migration `0011_versao_qr`.** A mesma `/api/saude` mostra `ultimaMigration: "desconhecida (1797957425308)"`, que é o `when` da `0011_versao_qr` de `fix/segredo-qr-por-restaurante`. Provavelmente um deploy de preview dessa branch rodou contra o Neon de produção (as variáveis de Preview apontam para o mesmo banco). Consequências:
     - a migration rodou, então a trava antiga não está mais impedindo migrations;
     - como o migrator aplica tudo que vem depois da última aplicada, a `0010_horario_funcionamento` deve ter entrado junto. **Confirmar no Neon** (`select hash, created_at from drizzle.__drizzle_migrations order by created_at desc limit 3`) antes de atualizar a `main`: se faltar a `0010`, a develop no ar não a aplicaria sozinha, porque a última aplicada (`0011`) é mais nova;
     - a coluna `versao_qr` tem `DEFAULT 1 NOT NULL`, então o código da develop (que não a conhece) continua gravando sem erro;
     - vale separar o banco de Preview do de Produção na Vercel.
   - **`fix/segredo-qr-por-restaurante`** continua fora da develop. Pela observação acima, a trava antiga já não parece ser o bloqueio; falta o OK do Isaac e a suíte inteira com a branch.

## Critérios de aceitação (ESCOPO §9)

| Requisito | Situação | Onde está no código | O que falta |
|---|---|---|---|
| O produto abre em 3D no cardápio | Feito | `features/visualizador-3d/views/visualizador-3d.tsx` (model-viewer com capa, "Girar em 3D", progresso e dica de gesto); conferido nos roteiros de navegador 1 a 5 | Nada no código. No celular, entra no roteiro físico |
| O botão de AR inicia a experiência em aparelhos compatíveis | Parcial (só o usuário) | `use-visualizador-3d.ts` (`canActivateAR`, `activateAR`, evento `ar-status` com "failed"); `atributos-ar.ts` (`ar-modes="webxr scene-viewer quick-look"`) | Teste físico em Android (WebXR/Scene Viewer) e iPhone (Quick Look) |
| O prato fica sobre uma superfície horizontal | Parcial (só o usuário) | `ar-placement="floor"` em `atributos-ar.ts`. A base em Y = 0 vem do script (`scripts/modelos/cli.mjs`), da calibração do painel (`escalar-glb.ts`) e, para envio direto, do `otimizar-glb.ts` (`fix/glb-apoiado-na-mesa`) | Teste físico (ancoragem) |
| Dá para observar de vários ângulos movendo o celular | Só o usuário | Feito pelo próprio visualizador do sistema (WebXR, Scene Viewer ou Quick Look) | Teste físico |
| Escala corresponde às medidas e está travada | Parcial (só o usuário) | `ar-scale="fixed"`; conferência do arquivo contra o cadastro com 2% de tolerância (`modelos-3d/models/escala.ts`, `server/modelos/validar-upload.ts`); AR bloqueado com escala reprovada (`podeOferecerAr`, `gravarModeloDaFicha`); aviso acima de 10% na lista (item 14) | Comparar com um prato físico medido (28 cm) em Android e iPhone e registrar no `VALIDACAO.md` |
| GLB e USDZ representam o mesmo tamanho | Parcial (só o usuário) | Com USDZ enviado, a escala fica "pendente" e o AR fica desligado até o "Sim, bateu" (`gravarModeloDaFicha`). Sem USDZ, o model-viewer gera o do Quick Look a partir do GLB | O servidor não mede USDZ (não há leitor de USD no projeto). Confirmar no iPhone |
| Aparelhos incompatíveis acessam o cardápio e o 3D | Feito | Aviso "Este aparelho não abre a câmera em 3D…" e 3D na página (`visualizador-3d.tsx`, `aviso-visualizador.tsx`); produtos sem modelo ficam com foto | Conferir num aparelho real sem AR (item da lista de pendentes físicos) |
| O administrador troca o modelo sem editar código | Feito | Painel, etapa 3 "Modelo 3D" (`admin-modelo-3d/views/editor-modelo-3d.tsx`: "Trocar", "Remover modelo"); servidor em `salvarProdutoComArquivos` | Nada |
| Identidade e arquivos isolados por restaurante | Feito | Chave `<restauranteId>/<produtoId>/<sha256>.<ext>` (`server/armazenamento/local.ts`); `exigirAdminDe` em todo repositório do painel; temporários só do próprio slug (`temporarios.ts`); testes de isolamento | Nada |
| Link e QR de avaliação continuam funcionando | Parcial (só o usuário) | QR no cabeçalho, com diálogo e link `writereview` (`cardapio/views/qr-avaliacao.tsx`, `cabecalho-restaurante.tsx`) | Teste físico: voltar do Quick Look e do Scene Viewer com o QR ainda acessível |

## Demais requisitos do escopo

| § | Requisito | Situação | Onde está no código | O que falta |
|---|---|---|---|---|
| 1 | Fluxo cardápio → produto → foto, descrição, preço e 3D → "Ver na minha mesa" → voltar | Feito (no navegador) | `features/cardapio`, `visualizador-3d`; folha "Como funciona" (`folha-como-funciona.tsx`) | Teste físico do trecho com câmera |
| 1 | Prato ancorado enquanto o celular se move | Só o usuário | Responsabilidade do visualizador nativo / WebXR | Teste físico |
| 2 | model-viewer com WebXR, Scene Viewer e Quick Look | Feito | `atributos-ar.ts`, `@google/model-viewer` 4.x | — |
| 2 | HTTPS no teste de AR e em produção | Feito | Produção na Vercel (`cardapio-3d-atlas.vercel.app`); o passo 4 do painel avisa quando o endereço não é HTTPS | Confirmar qual repositório a Vercel publica (resumo, item 6) |
| 2 | Detectar suporte e tratar falha de abertura | Feito | `canActivateAR`, `ar-status` "failed" e `activateAR().catch` em `use-visualizador-3d.ts`, com aviso na tela | — |
| 3 | Registrar largura, profundidade e altura reais | Feito | Etapa 2 do cadastro; colunas `largura_cm`, `profundidade_cm`, `altura_cm` | — |
| 3 | Conferir o modelo contra as medidas | Feito | `conferirDimensoes` no navegador e no servidor; tabela "O tamanho do arquivo confere?" no editor | — |
| 3 | Padronizar unidades e escala na preparação | Feito | `scripts/modelos/cli.mjs` (medir, calibrar, validar); calibração "Aplicar tamanho real" no painel | — |
| 3 | Posicionar e girar sem mudar o tamanho | Parcial (só o usuário) | `ar-scale="fixed"` | Teste físico |
| 3 | Origem do modelo apoiada na mesa | Feito | Script, calibração e envio direto (`otimizar-glb.ts`, `fix/glb-apoiado-na-mesa`) | Teste físico |
| 4 | Receber modelos de fotogrametria, modelagem ou do restaurante | Feito | Campo "origem" do modelo; guia "Escanear o prato" (`guia-escanear.tsx`); envio de GLB/USDZ | — |
| 4 | Não tratar uma foto como reconstrução fiel do prato | Parcial (decisão do usuário) | "Criar 3D com uma foto" (`foto-para-3d.tsx`, `prato-da-foto.ts`) gera um prato redondo com a foto por cima. **Painel (`fix/foto-3d-aproximado`):** o GLB sai marcado (`modelos-3d/models/leitura-arquivo.ts`), o servidor guarda a marca em `medidas_arquivo.pratoDaFoto` (sem migration) e o painel avisa na folha da foto, no editor ("Este 3D é uma aproximação", com o caminho para o escaneamento) e na lista | Decidir com o usuário o selo "3D aproximado" no cardápio público. A marca já está no banco; o selo pede só levá-la ao cardápio e o texto (a origem do modelo continua "restaurante", sem migration) |
| 4 | Modelo demonstrativo com licença e origem | Feito | Abacate Khronos (CC0), com selo "demonstrativo" e crédito na ficha (`produto-view.tsx`) | — |
| 4 | Modelo de um prato real | Só o usuário | — | Produzir ou escanear um prato real do restaurante |
| 5 | Foto de capa, GLB, USDZ, medidas, situação da escala, liga/desliga AR, prévia 3D | Feito | Cadastro em 4 etapas (`admin/views/produtos-view.tsx`, `admin-modelo-3d`) | — |
| 5 | Orientações para testar no celular | Feito | Etapa 4 "Testar no celular" (`teste-no-celular.tsx`: passos, QR do produto, aviso de HTTPS, "O tamanho bateu?") e passo a passo na etapa 3 (item 16, já na `main`) | — |
| 5 | Atualizar modelos sem código; arquivos separados por restaurante com a mesma autorização | Feito | Ver §9 | — |
| 5 | Validar tamanho, formato e carregamento dos arquivos | Feito | Limites de 15 MB, GLB v2 autocontido, sem Draco/meshopt/KTX2, texturas (`arquivo.ts`, `leitor-modelo.ts`, `validar-upload.ts`), USDZ como ZIP armazenado; o servidor carrega o GLB inteiro para medir | — |
| 5 | Não ligar AR público sem modelo utilizável; prato sem modelo continua com foto | Feito | `temModeloUtilizavel`, `podeOferecerAr`; `arHabilitado` só com escala conferida no servidor | — |
| 6 | Capa antes do modelo | Feito | `poster` e capa sobre o palco até o modelo carregar | — |
| 6 | Modelos sob demanda | Feito | O model-viewer só monta depois de "Girar em 3D" ou "Ver na minha mesa"; a antecipação do GLB começa só com a intenção no botão (`use-antecipar-glb.ts`) | — |
| 6 | Progresso e "Tentar de novo" | Feito | `carga-3d.ts`, `use-visualizador-3d.ts` (`feat/carregamento-modelo`) | Chega ao ar com a atualização da `main` |
| 6 | Otimizar geometria e texturas preservando a aparência | Parcial | Script de preparo (texturas, JPEG opcional); no envio pelo painel, `feat/modelo-otimizar-no-envio` (dedup, prune, texturas ≤ 2048 px). Sem compressão de geometria (decisão: Draco/meshopt dependeriam de CDN bloqueada pela CSP) | Se a geometria pesar, avaliar hospedar o decodificador meshopt no próprio site (pede o pacote `meshoptimizer`) |
| 6 | Otimizações compatíveis com os visualizadores | Parcial (só o usuário) | Só formatos que todos leem (sem Draco, meshopt nem KTX2) | Confirmar no teste físico |
| 6 | Nada flutuando, atravessando a mesa ou com escala errada | Parcial | Escala: conferência e bloqueio do AR. Base: ver §3 | Teste físico |
| 7 | QR clicável no canto superior direito, independente do AR | Feito | Cabeçalho do cardápio; aparece com ou sem AR | — |
| 7 | Avaliação acessível ao voltar do visualizador nativo | Parcial (só o usuário) | O cardápio não depende do visualizador nativo para o cabeçalho | Teste físico |
| 8 | Prova funcional antes do painel | Feito | `/prova-ar` e onda 1 (histórico no plano) | Falta a parte física da prova |
| 9 | Registrar testes automatizados, de navegador e físicos | Parcial | `docs/VALIDACAO.md` | Registrar os testes físicos quando acontecerem |

## Achados abertos no `VALIDACAO.md`

| Achado | Situação | Onde | O que falta |
|---|---|---|---|
| Roteiro 4, A1: foco no `<body>` ao abrir e voltar do prato | Corrigido e conferido no roteiro 5 (2a, 2b) | `titulo-produto.tsx`, `foco-navegacao.ts` | Nada (status atualizado nesta branch) |
| Roteiro 5, A2: produto aberto de lista rolada fica sob o cabeçalho | Corrigido em `06d050c` (`scrollTo(0, 0)` antes de focar o título); conferido no roteiro 6 (26/12) | `titulo-produto.tsx` | Nada |
| Roteiro 5, A3: "Ver cardápio completo" deixa o foco no `<body>` | Corrigido em `06d050c` (foco vai para a busca); conferido no roteiro 6 (26/12) | `busca-sem-resultado.tsx`, `cardapio-interativo.tsx` | Nada |
