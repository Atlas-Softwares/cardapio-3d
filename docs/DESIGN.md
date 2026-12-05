# Design — Cardápio 3D

> **Fase 1: proposta para aprovação (05/12/2026).** Nada daqui está implementado em `src/` ainda.
> Fonte visual: Figma **Cardápio 3D** (`b7UHJA6EuWFcj54XwLktpq`), com as páginas Capa, Fundamentos, Componentes, Cliente · celular e Painel · admin.
> Tokens: [`docs/design/tokens.css`](design/tokens.css). Auditoria: [`docs/design/AUDITORIA.md`](design/AUDITORIA.md). Protótipo: [`docs/design/prototipo.html`](design/prototipo.html).
> Tudo é gratuito: a fonte Inter (licença OFL, já carregada pelo `next/font`), os ícones `lucide-react` (ISC, já instalado) e CSS puro. Não há biblioteca paga nem fonte ou CDN externos.

## 1. Para quem

| Pessoa | Onde | Contexto | O que precisa |
|---|---|---|---|
| **Cliente à mesa** | cardápio público, celular de 390 px | uma mão, pouca paciência, luz de restaurante | achar o prato, ver em 3D, tocar em "Ver na minha mesa", voltar e avaliar no Google |
| **Dono ou funcionário** | `/painel`, computador ou celular | não é técnico | cadastrar o prato, enviar o arquivo 3D, entender se o tamanho bate e testar no celular |

## 2. Princípios

1. **Uma ação por tela.** O botão colorido (Primário) é sempre o próximo passo, e só existe um por tela.
2. **Ao alcance do polegar.** A ação principal do celular fica fixa embaixo, com 52 px. Tudo que se toca tem pelo menos 44 px.
3. **Fale como gente.** As telas principais não usam "GLB", "USDZ", "eixo" nem "tolerância". Esses termos ficam em "Ver detalhes técnicos".
4. **Nunca um beco sem saída.** Todo erro diz o que aconteceu e o que fazer. A foto e as medidas continuam visíveis.
5. **A marca é do restaurante, o significado é nosso.** A marca pinta a identidade. As cores de status (sucesso, atenção, erro, informação) não mudam.
6. **Honestidade de AR.** O design nunca diz que a escala foi validada só porque o arquivo confere. "Testado no celular" só aparece depois do teste físico (ESCOPO itens 3 e 9).

## 3. Cores

### 3.1 Psicologia das cores: papel fixo de cada família

| Família | Sensação | Uso |
|---|---|---|
| **Brasa** (laranja-avermelhado, `#B83A0A`) | apetite, calor, convite | ação principal do cliente no tema padrão |
| **Mel** (dourado, `#F2B705`) | recompensa, aprovação | estrela e "Avalie no Google", secundária padrão |
| **Areia** (neutros quentes) | acolhimento, toalha e papel de cardápio | fundos, textos e bordas; evita o cinza frio "de hospital" |
| **Folha** (verde) | frescor, "está certo" | sucesso, tamanho conferido |
| **Tomate** (vermelho) | pare, corrija | erro e excluir, com moderação |
| **Céu** (azul, `#1D4F8A`) | calma, confiança, foco | ação principal do **painel**, que é ferramenta de trabalho e não white-label |

### 3.2 Tokens (coleções do Figma = variáveis CSS)

- **Primitivos:** `--areia-*`, `--brasa-*`, `--mel-*`, `--folha-*`, `--tomate-*`, `--ceu-*`. Não usar direto nas telas.
- **Marca:** 12 tokens `--marca-*` (primaria, sobre-primaria, secundaria, sobre-secundaria, fundo, superficie, superficie-2, texto, texto-suave, borda, borda-campo, foco), com 4 modos:
  - Padrão · Brasa;
  - Cantina Verde (exemplo claro);
  - Bistrô Aurora (exemplo escuro);
  - Painel · ferramenta (`data-marca="painel"`).
- **Status:** pares `--status-{sucesso,atencao,erro,info}-{fundo,texto,icone}` e `--avaliacao-estrela`. Cada par tem contraste próprio, ≥ 6,9:1, e funciona sobre qualquer marca.
- **Medidas:**
  - espaço: `--espaco-1..10` (4 a 40 px);
  - raio: `--raio-sm/md/lg/xl/pilula` (8, 12, 16, 24 e 999 px);
  - toque: `--toque-minimo` 44 px e `--toque-principal` 52 px;
  - sombra: `--sombra-cartao` e `--sombra-flutuante`.

### 3.3 Cores da marca com contraste garantido

O restaurante escolhe só **4 cores** no painel (primária, secundária, fundo e texto); o código deriva o resto.

| Token | Regra |
|---|---|
| `sobre-primaria` | preto ou branco, o que der mais contraste com a primária. Um dos dois sempre chega a pelo menos 4,58:1, então a primária nunca precisa ser ajustada. |
| `sobre-secundaria` | a mesma regra, aplicada à secundária. |
| `texto` × `fundo` | precisa de ≥ 4,5:1. Se não chegar, o painel bloqueia o salvamento com a mensagem já existente de contraste. |
| `superficie` | fundo claro: `#fff`; fundo escuro: fundo com 6% de texto. |
| `superficie-2` | fundo com 6% de texto (fundo escuro: 11%, um degrau acima da superfície). |
| `texto-suave` | a mistura de texto com fundo com a maior proporção de fundo que ainda dá ≥ 4,5:1 sobre `fundo` e `superficie-2`. |
| `borda` | fundo com 12% de texto: é decorativa e não precisa de 3:1. |
| `borda-campo` | uma mistura com ≥ 3:1 sobre `superficie`: é o limite visível de campos e botões secundários (WCAG 1.4.11). |
| `foco` | a primária, se tiver ≥ 3:1 contra o fundo; senão, o texto. |

**Implementado** em `src/features/cardapio/models/tema-contraste.ts` (`derivarTema`), usado por `variaveisDoTema`. As misturas são em sRGB. Quando o texto escolhido tem pouco contraste, o texto suave e as bordas partem de preto ou branco. Os testes Vitest conferem as garantias nas 3 marcas e numa grade de 216 cores × 4 fundos. O `:root` de `globals.css` é o tema padrão já derivado, e um teste confere que bate com o código.
Os valores à mão de `docs/design/tokens.css` e do Figma são a referência visual; em produção valem os derivados, que diferem por poucos tons (ex.: texto suave da Brasa `#6c6864` em vez de `#6e6357`).
Valores conferidos nas 4 marcas do Figma, onde todo par de texto fica ≥ 4,5:1:

| Marca | primária/sobre | texto/fundo | suave/fundo |
|---|---|---|---|
| Padrão · Brasa | 5,76 | 15,6 | 5,53 |
| Cantina Verde | 8,64 | — | 7,10 |
| Bistrô Aurora (escuro) | 6,65 | 15,7 | 7,72 sobre a superfície |
| Painel | 8,28 | — | — |

## 4. Tipografia, espaço, raio e sombra

- **Fonte:** Inter (`--font-inter`), só ela.
- **Estilos:**

| Estilo | Tamanho/altura de linha | Peso |
|---|---|---|
| Título/Página | 24/30 | Bold |
| Título/Seção | 18/24 | SemiBold |
| Título/Card | 16/22 | SemiBold |
| Texto/Corpo | 16/24 | Regular |
| Texto/Corpo forte | 16/24 | SemiBold |
| Texto/Apoio | 14/20 | Regular |
| Texto/Legenda | 13/18 | Regular |
| Rótulo/Botão | 16/20 | SemiBold |
| Rótulo/Campo | 14/20 | Medium |
| Rótulo/Selo | 12/16 | SemiBold |
| Preço | 18/24 | Bold |
| Medida/Número | 20/24 | Bold |

- **Corpo mínimo de 16 px.** Também evita o zoom automático do iPhone nos campos.
- **Espaço:** escala de 4 px. As telas do celular usam padding de 16 e gap de 16; o painel usa padding de 40/48 e gap de 24.
- **Raio:**
  - pílula para botões, chips, selos e busca;
  - 16 para cartões e o visualizador;
  - 12 para campos, avisos e medidas.
- **Sombra:** `--sombra-cartao` nos cards de produto e `--sombra-flutuante` na barra fixa e nos diálogos.

## 5. Componentes (página "Componentes" do Figma)

| Componente | Variantes/props | Regras |
|---|---|---|
| **Botão** | Tipo: Primário / Secundário / Texto; Tamanho: Principal 52 / Padrão 44; Estado: Padrão / Pressionado / Desabilitado. Props: Rótulo, Mostrar ícone, Ícone. | Um Primário por tela. O rótulo é um verbo. Desabilitado vem sempre com o motivo em texto ao lado. Foco: `outline 2px var(--marca-foco)` com offset de 2 px. |
| **Cabeçalho do restaurante** | Com QR / Sem QR | Fixo, com 64 px. Logo de 40 px e **nome em até 2 linhas** (não trunca em 1). À direita, "★ Avalie no Google" e o QR de 48 px clicável, que abre em nova aba com `noopener noreferrer`. |
| **Chip de categoria** | Padrão / Ativo | 44 px de altura, em rolagem horizontal. O ativo usa `aria-current="true"`. O primeiro chip é o filtro "Em 3D" (`aria-pressed`). |
| **Card de produto** | Com 3D / Sem 3D | O card inteiro é o link, com 120 px de altura. Foto de 112 px, nome em 2 linhas, descrição em 1, preço e o selo **"Disponível em 3D"** (não é botão; auditoria C2). |
| **Medida** | — | Rótulo e valor ("Largura · 28 cm"), três lado a lado dentro de um `<dl>`. |
| **Progresso do 3D** | — | "Preparando o prato em 3D…" e o percentual, numa barra com `role="progressbar"`. |
| **Aviso** | Info / Sucesso / Atenção / Erro | Título (o que aconteceu) e descrição (o que fazer). `role="status"` para info e sucesso, `role="alert"` para erro. Ícone e texto, nunca só cor. |
| **Situação do produto** | Testado no celular / Falta testar no celular / Revise a escala / Arquivo com problema / Falta o modelo 3D / Só com foto | Usada na lista do painel, sempre com ícone e texto. |
| **Campo** | Padrão / Foco / Erro. Props: Rótulo, Mostrar unidade ("cm"), Ajuda. | Rótulo sempre visível, entrada de 48 px. O erro diz como corrigir; usar `aria-invalid` e `aria-describedby`. |
| **Etapa** | Feita / Atual / Pendente | Cadastro em 4 passos. A etapa feita mostra ✓; a atual usa `aria-current="step"`. |
| **Interruptor** | Ligado / Desligado / Bloqueado | `role="switch"`. Bloqueado vem com cadeado e o motivo escrito. |
| **Envio de arquivo** | Vazio / Enviado | A área inteira é clicável e aceita arrastar. Enviado mostra o nome, o tamanho e "Trocar". |
| **Esqueleto do card** | — | `aria-busy` na lista e sem pulsar quando o usuário pede movimento reduzido. |

## 6. Fluxo do cliente (página "Cliente · celular", 8 telas × 3 marcas)

| # | Tela | O que muda em relação a hoje | Textos exatos |
|---|---|---|---|
| 1 | **Cardápio** | O nome quebra em 2 linhas. A busca é uma pílula de 48 px. O chip "Em 3D" vem primeiro. O selo passa a "Disponível em 3D". | busca: "Buscar prato ou bebida" |
| 2 | **Produto** | A barra fixa inferior traz **"Ver na minha mesa"** (52 px, largura total) e a legenda "Abre a câmera e mostra o prato no tamanho real". O visualizador mostra a capa com o botão "Girar em 3D" por cima. As medidas ficam logo abaixo, sob "Tamanho real do prato". | "Cardápio" (voltar), "Girar em 3D", "Ver na minha mesa" |
| 3 | **3D carregando** | O progresso aparece dentro do visualizador e a barra continua disponível. | "Preparando o prato em 3D… 64%" |
| 4 | **3D pronto** | Aparece uma dica de gesto, que some depois de 4 s ou no primeiro toque. | "Arraste para girar · pince para aproximar" |
| 5 | **Antes da câmera** | Uma folha "Como funciona", **só na primeira vez** (lembrada no `localStorage`). | título "Ver o prato na sua mesa"; passos "1. Permita a câmera · O celular vai pedir. É só para mostrar o prato." / "2. Aponte para a mesa · Mova o celular devagar até aparecer a marcação." / "3. Toque para colocar o prato · Ele aparece no tamanho real. Ande em volta para ver."; botões "Abrir a câmera" e "Agora não" |
| 6 | **AR indisponível** | A barra some, o 3D continua e aparece um aviso Info. | "Este aparelho não abre a câmera em 3D" / "Tudo bem: gire o prato aqui com o dedo e veja o tamanho real abaixo." |
| — | **AR falhou ao abrir** | Mesmo layout da tela 6. | "Não foi possível abrir a câmera" / "Gire o prato aqui com o dedo. Você pode tentar de novo depois." |
| 7 | **Erro ao carregar** | Aviso de erro e o botão secundário de 52 px. A foto e as medidas continuam. | "Não foi possível carregar o 3D" / "Pode ser a internet. A foto e as medidas continuam aqui." / "Tentar de novo" |
| 8 | **Busca sem resultado** | Estado vazio com uma saída. | "Nenhum prato com “{busca}”" / "Confira a escrita ou veja o cardápio completo." / "Ver cardápio completo" |

**Volta do AR:** o Scene Viewer e o Quick Look devolvem a página onde ela estava. O cabeçalho fixo mantém o QR de avaliação no canto superior direito (ESCOPO item 7).
**Prato sem 3D:** a página não tem visualizador nem barra, só foto, descrição e preço (ESCOPO item 5).

## 7. Fluxo do painel (página "Painel · admin", 1280 px)

1. **Entrar:** título "Entrar no painel", campos "E-mail" e "Senha", botão "Entrar". Se a senha estiver errada, aparece "E-mail ou senha inválidos." e **o e-mail continua preenchido** (bug 3, auditoria A1).
2. **Produtos:**
   - resumo "2 testados no celular · 1 falta testar · 1 precisa de atenção";
   - botão "Novo produto";
   - cada linha mostra a foto, o nome, "categoria · preço", a **situação** e "Editar".
3. **Produto em 4 etapas** (auditoria A3): Foto e dados → Medidas do prato → Modelo 3D → Testar no celular. Os valores são guardados ao trocar de etapa, e o produto pode ficar **só com foto** (salvar na etapa 2).
   - **Medidas:** os campos "Largura do prato", "Profundidade" e "Altura", em cm, com a ajuda "Meça de uma borda à outra do prato." O erro diz "Digite um número maior que zero."
   - **Modelo 3D:**
     - "Arquivo 3D do prato" (envio). Abaixo: "Para iPhone (opcional): se você não enviar um arquivo .usdz, o iPhone usa um gerado a partir deste."
     - "O tamanho do arquivo confere?"
       - Se confere: aviso de sucesso "O tamanho do arquivo confere · O arquivo 3D tem o mesmo tamanho do prato que você cadastrou: 10 × 6,8 × 4,4 cm. Falta testar no celular (etapa 4)." e o link "Ver detalhes técnicos", que abre a tabela atual por eixo.
       - Se não confere: aviso de atenção "O modelo está maior que o prato · O arquivo mede 28 cm de largura, mas você cadastrou 10 cm. Confira a medida ou peça um arquivo corrigido a quem fez o modelo." Em seguida, a tabela "Medida | Você cadastrou | O arquivo tem | ✓ igual / ✕ diferente" e os botões "Corrigir as medidas" e "Trocar o arquivo".
     - Interruptor "Mostrar “Ver na minha mesa” no cardápio":
       - liberado quando o arquivo confere, com "Liberado: o tamanho confere. Recomendamos testar no celular antes (etapa 4).";
       - bloqueado no outro caso, com "Bloqueado até o tamanho conferir. O prato continua no cardápio com a foto."
     - Ação do rodapé: "Salvar e testar no celular".
   - **Testar no celular:**
     - título "Teste com um prato de verdade", com os 3 passos;
     - o QR do produto e o aviso "Precisa de HTTPS";
     - a pergunta "O tamanho bateu com o prato real?", com "Sim, bateu", que muda a situação para **Testado no celular**, e "Não, ficou diferente".
4. **Excluir:** diálogo "Excluir “{nome}”?" / "Ele sai do cardápio na hora, junto com a foto e o modelo 3D. Não dá para desfazer." e os botões "Cancelar" (foco inicial) e "Excluir prato" (vermelho). Vale também para categorias (auditoria A2).

## 8. Acessibilidade (meta: WCAG 2.2 AA)

- **Toque:** ≥ 44 × 44 px (WCAG 2.5.8 pede 24; usamos 44); a ação principal tem 52 px.
- **Foco:** sempre visível (`:focus-visible`, 2 px `--marca-foco` com offset de 2 px) e nunca escondido atrás do cabeçalho ou da barra fixa (`scroll-padding-top: 64px; scroll-padding-bottom: 96px`).
- **Contraste:** texto ≥ 4,5:1 e limites de componente ≥ 3:1. A regra está na seção 3.3 e é testada.
- **Leitores de tela:**
  - landmarks `header`, `nav` (categorias) e `main`;
  - o QR com `aria-label="Avaliar {restaurante} no Google (abre em nova aba)"`;
  - progresso anunciado no início e no fim ("Prato pronto em 3D"). Quando o botão acionado some, o foco vai para o título do visualizador (auditoria P4).
- **Movimento reduzido:** sem pulsação nos esqueletos, sem `auto-rotate` no model-viewer e sem transição na folha.
- **Cor:** status sempre com ícone e texto.
- **Idioma:** `lang="pt-BR"`. Preço e medidas usam vírgula decimal.

## 9. Decisões que o usuário precisa aprovar

1. **Paleta:** padrão Brasa (apetite) para o cardápio e azul Céu (confiança) para o painel, que não muda com a marca do restaurante.
2. **Barra fixa "Ver na minha mesa"** na página do produto, ao alcance do polegar, no lugar do botão no canto do visualizador. O toque carrega o modelo, se preciso, e abre o AR.
3. **Folha "Como funciona"** antes da câmera, só na primeira vez. Custa um toque a mais uma única vez.
4. **Selo "Disponível em 3D"** no card, em vez de "Ver em 3D".
5. **Painel em 4 etapas**, com a escala em linguagem simples e os detalhes técnicos recolhidos.
6. **"Testado no celular"** só depois de "Sim, bateu". O interruptor de AR é **liberado quando o arquivo confere**, sem exigir o teste físico, que fica recomendado.
   - Alternativa mais rígida: exigir o teste no celular para liberar o AR.
7. **Confirmação para excluir** produto e categoria.
8. **Só Inter** (sem fonte de título extra), para manter tudo gratuito, leve e já instalado.

## 10. Como implementar (Fase 2, depois da aprovação, coordenada pelo maestro)

| Branch sugerida | Escopo | Arquivos |
|---|---|---|
| `feat/design-tokens` | `tokens.css` em `globals.css` (`@theme inline`) e a derivação de contraste com testes | `src/app/globals.css`, `features/cardapio/models/tema*.ts` (com o maestro, por ser compartilhado) |
| `feat/design-cardapio` | cabeçalho em 2 linhas com o rótulo do QR, busca, chips de 44 px, card e selo, estado vazio | `src/features/cardapio/views/*` |
| `feat/design-produto-ar` | barra fixa, botões de 52/44 px com tokens, folha "Como funciona", textos de indisponível e falha, foco | `src/features/visualizador-3d/views/*`, `produto-view.tsx` |
| `feat/design-painel` | login preservando o e-mail, lista com situação, etapas, confirmação de exclusão | `src/features/admin/views/*` |
| `feat/design-editor-3d` | escala em linguagem simples, detalhes técnicos recolhidos, etapa de teste no celular com QR | `src/features/admin-modelo-3d/views/*` |

**Nós do Figma (para conferir fidelidade):**
- Componentes: `3:3`.
- Cliente:
  - Brasa: `8:2` a `8:577`;
  - Cantina Verde: `9:425` a `9:743`;
  - Bistrô Aurora: `9:780` a `9:1098`.
- Painel: `10:2` (entrar), `10:28` (produtos), `10:193`/`10:329` (modelo 3D: confere/não confere), `11:249` (testar no celular), `11:437` (excluir).
- Fundamentos: `13:2`.
