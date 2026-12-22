# Design — Cardápio 3D

> **Fase 1:** proposta de 05/12/2026. **Fase 2:** implementação integrada até `562d08d`, com as decisões e os commits registrados nas seções 6 a 10. Os testes físicos de AR estão registrados separadamente em [VALIDACAO.md](VALIDACAO.md).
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

- **Fonte:** Inter (`--font-inter`), também nos títulos do painel, da plataforma e dos cartões de QR das mesas. O layout raiz carrega Inter via `next/font`, e as superfícies administrativas usam `font-sans` do tema compartilhado.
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
| **Cabeçalho do restaurante** | Com QR / Sem QR | Fixo, com 64 px. Logo de 40 px e **nome em até 2 linhas**. À direita, "★ Avalie no Google" e o QR de 48 px abrem um diálogo com o código ampliado e a ação "Abrir avaliação no Google", que abre em nova aba com `noopener noreferrer`. |
| **Chip de categoria** | Padrão / Ativo | 44 px de altura, em rolagem horizontal. O ativo usa `aria-current="true"`. O primeiro chip é o filtro "Em 3D" (`aria-pressed`). |
| **Card de produto** | Com 3D / Sem 3D | O card inteiro é o link, com 120 px de altura. Foto de 112 px, nome em 2 linhas, descrição em 1, preço e o selo **"Disponível em 3D"** (não é botão; auditoria C2). |
| **Medida** | — | Rótulo e valor ("Largura · 28 cm"), três lado a lado dentro de um `<dl>`. |
| **Progresso do 3D** | — | "Preparando o prato em 3D…" e o percentual aparecem no palco. Um `<progress>` nativo com o mesmo valor fica disponível a leitores de tela. |
| **Aviso** | Info / Sucesso / Atenção / Erro | Título (o que aconteceu) e descrição (o que fazer). `role="status"` para info e sucesso, `role="alert"` para erro. Ícone e texto, nunca só cor. |
| **Situação do produto** | Testado no celular / Falta testar no celular / Revise a escala / Arquivo com problema / Falta o modelo 3D / Só com foto | Usada na lista do painel, sempre com ícone e texto. |
| **Campo** | Padrão / Foco / Erro. Props: Rótulo, Mostrar unidade ("cm"), Ajuda. | Rótulo sempre visível, entrada de 48 px. O erro diz como corrigir; usar `aria-invalid` e `aria-describedby`. |
| **Etapa** | Feita / Atual / Pendente | Cadastro em 4 passos. A etapa feita mostra ✓; a atual usa `aria-current="step"`. |
| **Interruptor** | Ligado / Desligado / Bloqueado | `role="switch"`. Bloqueado vem com cadeado e o motivo escrito. |
| **Envio de arquivo** | Vazio / Enviado | A seleção usa o controle nativo de arquivos pelas ações “Selecionar arquivo” e “Trocar”. O arquivo selecionado aparece no cartão com identificação e tamanho quando disponível. |
| **Esqueleto do card** | — | `aria-busy` na lista e sem pulsar quando o usuário pede movimento reduzido. |

## 6. Fluxo do cliente (página "Cliente · celular", 8 telas × 3 marcas)

| # | Tela | Comportamento | Textos exatos |
|---|---|---|---|
| 1 | **Cardápio** | O nome quebra em 2 linhas. A busca é uma pílula de 48 px. O chip "Em 3D" vem primeiro. O selo passa a "Disponível em 3D". | busca: "Buscar prato ou bebida" |
| 2 | **Produto** | A barra fixa inferior traz **"Ver na minha mesa"** (52 px, largura total) e a legenda "Abre a câmera e mostra o prato no tamanho real". O visualizador mostra a capa com o botão "Girar em 3D" por cima. As medidas ficam logo abaixo, sob "Tamanho real do prato". | "Cardápio" (voltar), "Girar em 3D", "Ver na minha mesa" |
| 3 | **3D carregando** | O progresso aparece dentro do visualizador. A barra continua visível e o botão fica desabilitado enquanto o modelo carrega ou o suporte à AR está sendo conferido. | "Preparando o prato em 3D… 64%" no progresso / "Preparando o prato…" na barra |
| 4 | **3D pronto** | Aparece uma dica de gesto, que some depois de 4 s ou no primeiro toque. | "Arraste para girar · pince para aproximar" |
| 5 | **Antes da câmera** | A folha "Como funciona" aparece até a primeira confirmação em "Abrir a câmera", lembrada no `localStorage`. | título "Ver o prato na sua mesa"; passos "1. Permita a câmera · O celular vai pedir. É só para mostrar o prato." / "2. Aponte para a mesa · Mova o celular devagar até aparecer a marcação." / "3. Toque para colocar o prato · Ele aparece no tamanho real. Ande em volta para ver."; botões "Abrir a câmera" e "Agora não" |
| 6 | **AR indisponível** | A barra some, o 3D continua e aparece um aviso Info. | "Este aparelho não abre a câmera em 3D" / "Tudo bem: gire o prato aqui com o dedo e veja o tamanho real abaixo." |
| — | **AR falhou ao abrir** | Mesmo layout da tela 6. | "Não foi possível abrir a câmera" / "Gire o prato aqui com o dedo. Você pode tentar de novo depois." |
| 7 | **Erro ao carregar** | Aviso de erro e o botão secundário de 52 px. A foto e as medidas continuam. | "Não foi possível carregar o 3D" / "Pode ser a internet. A foto e as medidas continuam aqui." / "Tentar de novo". Carga parada por 30 s sem avanço: "A internet está lenta e o 3D parou de carregar. A foto e as medidas continuam aqui." Sem conexão: "Você está sem internet" / "O 3D carrega sozinho quando a conexão voltar. A foto e as medidas continuam aqui.", e a carga recomeça sozinha quando a internet volta (o foco só vai ao palco se estava no botão). O percentual fica em no máximo 99% até o prato aparecer. |
| 8 | **Busca sem resultado** | Estado vazio com uma saída. | "Nenhum prato com “{busca}”" / "Confira a escrita ou veja o cardápio completo." / "Ver cardápio completo" |

### 6.1 Decisões da implementação

- **Dois toques quando o prato ainda está na capa.** O primeiro toque em “Ver na minha mesa” inicia a carga do modelo. Com a folha ainda inédita, esse mesmo toque abre as instruções, e o segundo gesto é “Abrir a câmera”, habilitado quando o 3D e a AR estiverem prontos. Com a folha já confirmada, o segundo gesto é na própria barra. Se o 3D já estiver pronto e a folha tiver sido confirmada, basta um toque na barra. A abertura sempre depende de um novo gesto do usuário após o carregamento.
- **Quando a folha volta a aparecer.** “Agora não”, Esc e toque no fundo fecham a folha e devolvem o foco ao botão. A confirmação em “Abrir a câmera” é salva por navegador e origem, compartilhada entre os restaurantes do mesmo site. Se o armazenamento estiver indisponível, a folha pode aparecer novamente.
- **AR indisponível ou com falha.** “Este aparelho não abre a câmera em 3D” também serve para desktop. Após a carga, a verificação permite até cinco segundos para que o suporte à AR fique disponível. Se a folha fechar porque o botão sumiu, o foco vai ao palco, que referencia o aviso. “Girar em 3D” e “Tentar de novo” também encaminham o foco ao palco quando seus controles desaparecem. A nova tentativa usa um fragmento na URL para evitar reaproveitar a falha no cache do visualizador.
- **Selo e filtro 3D.** “Disponível em 3D” e “Em 3D” seguem a mesma regra de modelo utilizável, inclusive com AR desligada ou escala pendente. Com modelo ausente ou reprovado, o produto aparece com foto, descrição e preço. A própria foto serve de capa quando o modelo não tem uma. O prato de referência de 28 cm é um recurso de teste, com preço de venda zero.
- **Busca e categorias.** A busca ignora acentos e maiúsculas. Categorias sem resultados saem da lista e da navegação. A categoria ativa acompanha a rolagem, com uma linha de referência de 140 px, e a última fica ativa no fim da página. Quando só “Em 3D” estiver ligado e não houver resultado, aparece “Nenhum prato em 3D” e “Veja o cardápio completo.”.
- **Avaliação e retorno.** O cabeçalho mantém a avaliação acessível ao voltar ao cardápio. O QR só aparece quando há um link válido do Google. O Bistrô Aurora demonstra o estado sem QR. O botão “Avalie no Google” abre um `<dialog>` nativo, que mantém o foco dentro dele enquanto estiver aberto. A volta dos visualizadores nativos em aparelhos reais segue no roteiro de [validação](VALIDACAO.md).
- **Home, carregamento e endereços inválidos.** A lista inicial mantém o tema próprio de cada card. As rotas de carregamento usam esqueletos com `aria-busy` e pulsam somente quando a preferência de movimento permite. A tela geral “Cardápio não encontrado” usa o tema neutro e volta à lista de restaurantes, inclusive no 404 de produto tratado pelo proxy. O fallback “Produto não encontrado” do segmento também é neutro e oferece volta ao cardápio quando conhece o restaurante. As prévias de compartilhamento ficam sem imagem enquanto as fotos e os logos disponíveis forem SVG.

## 7. Fluxo do painel (página "Painel · admin", 1280 px)

1. **Entrar:** título "Entrar no painel", campos "E-mail" e "Senha", botão "Entrar". Se a senha estiver errada, aparece "E-mail ou senha inválidos." e **o e-mail continua preenchido** (bug 3, auditoria A1).
2. **Produtos:**
   - resumo "2 testados no celular · 1 falta testar · 1 precisa de atenção";
   - botão "Novo produto";
   - cada linha mostra a foto, o nome, "categoria · preço", a **situação** e "Editar".
   - “Produtos” é a primeira seção do painel. A edição da identidade aparece no menu como “Aparência do cardápio”.
3. **Produto em 4 etapas** (auditoria A3): Foto e dados → Medidas do prato → Modelo 3D → Testar no celular. Os valores são guardados ao trocar de etapa, e o produto pode ficar **só com foto** (salvar na etapa 2).
   - **Medidas:** os campos "Largura do prato", "Profundidade" e "Altura", em cm, com a ajuda "Meça de uma borda à outra do prato." O erro diz "Digite um número maior que zero."
   - **Modelo 3D:**
     - "Arquivo 3D do prato" (envio). Abaixo: "Para iPhone (opcional): se você não enviar um arquivo .usdz, o iPhone usa um gerado a partir deste."
     - "O tamanho do arquivo confere?"
       - Se confere: aviso de sucesso "O tamanho do arquivo confere · O arquivo 3D tem o mesmo tamanho do prato que você cadastrou: 10 × 6,8 × 4,4 cm. Falta testar no celular (etapa 4)." e o link "Ver detalhes técnicos", que abre a tabela atual por eixo.
       - Se não confere: aviso de atenção "O modelo está maior que o prato · O arquivo mede 28 cm de largura, mas você cadastrou 10 cm. Confira a medida ou peça um arquivo corrigido a quem fez o modelo." Em seguida, a tabela "Medida | Você cadastrou | O arquivo tem | ✓ igual / ✕ diferente" e os botões "Corrigir as medidas" e "Trocar o arquivo".
     - Interruptor "Mostrar “Ver na minha mesa” no cardápio":
       - liberado quando há modelo utilizável, medidas válidas e nenhuma reprovação ou arquivo de iPhone local indisponível. A conferência positiva do GLB recomenda o teste no celular, que continua sendo uma etapa própria;
       - bloqueado no outro caso, com "Bloqueado até o tamanho conferir. O prato continua no cardápio com a foto."
     - Ação do rodapé: "Salvar e testar no celular".
   - **Testar no celular:**
     - título "Teste com um prato de verdade", com os 3 passos;
     - o QR do produto e o aviso "Precisa de HTTPS";
     - a pergunta "O tamanho bateu com o prato real?". "Sim, bateu" registra a confirmação no rascunho, e "Salvar produto" persiste **Testado no celular**. "Não, ficou diferente" desliga "Ver na minha mesa" e mantém a foto disponível no cardápio.
4. **Excluir:** diálogo "Excluir “{nome}”?" / "Ele sai do cardápio na hora, junto com a foto e o modelo 3D. Não dá para desfazer." e os botões "Cancelar" (foco inicial) e "Excluir prato" (vermelho). Vale também para categorias (auditoria A2).

### 7.1 Situação do produto

| Situação exibida | Regra na implementação |
|---|---|
| **Testado no celular** | O modelo tem a confirmação no aparelho salva (`validada-aparelho`). |
| **Falta testar no celular** | Há modelo com GLB informado e sem reprovação, com escala pendente ou conferida apenas no arquivo. Inclui USDZ sem medição. |
| **Revise a escala** | A escala do modelo está reprovada. |
| **Arquivo com problema** | Existe um cadastro de modelo com endereço do GLB vazio. |
| **Falta o modelo 3D** | Sem modelo e com as três medidas cadastradas, todas maiores que zero. |
| **Só com foto** | Sem modelo e sem o conjunto completo de medidas válidas. |

O resumo conta testados, pendentes de teste e casos que precisam de atenção (escala reprovada ou arquivo com problema). Grupos com contagem zero ficam de fora.

### 7.2 Arquivos e teste físico

- Na etapa 3, a prévia é 3D. A tabela técnica fica recolhida quando a conferência passa e visível quando há divergência. A leitura de dimensões do GLB usa uma tolerância de 2% por medida.
- A troca do GLB desliga AR e desvincula o USDZ anterior. A assinatura ZIP de um novo USDZ só verifica o contêiner do arquivo. A escala fica pendente, ou continua reprovada se já estava assim. As URLs dos arquivos locais duram até a página descarregar, permitindo reabrir ou cancelar a edição durante a sessão.
- “Salvar e testar no celular” grava o cadastro e reabre na etapa 4. O celular usa a página pública via QR ou link. A resposta exige GLB informado, medidas válidas, escala sem reprovação e produto já salvo, sem arquivos locais pendentes de gravação. O roteiro pede HTTPS e a comparação com o prato servido.
- Em 390 px, o indicador de etapas usa duas colunas e as ações de rodapé empilham. Os cartões acomodam a tabela e nomes longos. Cada passo da etapa 4 usa um ícone de 20 px em caixa de 40 px, com `shrink-0` e alinhamento ao topo do texto.

### 7.3 Plataforma e QR das mesas

- **Plataforma.** Cadastro, publicação e convites usam o tema azul do painel, com Inter e componentes compartilhados. As ações identificam o restaurante, e seus resultados são anunciados. O reenvio ao mesmo endereço permite emitir nova senha provisória enquanto o administrador ainda não ativou a conta.
- **QR das mesas.** A tela identifica o restaurante e oferece o endereço do cardápio público e 1, 2 ou 4 cartões por folha. Os controles da página ficam ocultos na impressão. Esse código leva ao cardápio e tem uma finalidade distinta do QR de avaliação. Para gerar o endereço, uma `NEXT_PUBLIC_SITE_URL` válida tem prioridade. Em produção, na ausência dela, o endereço usa HTTPS e o cabeçalho `Host`. Fora de produção, pode usar os cabeçalhos do proxy local.

## 8. Acessibilidade (meta: WCAG 2.2 AA)

- **Toque:** ≥ 44 × 44 px (WCAG 2.5.8 pede 24; usamos 44); a ação principal tem 52 px.
- **Foco:** sempre visível (`:focus-visible`, 2 px `--marca-foco` com offset de 2 px) e nunca escondido atrás do cabeçalho ou da barra fixa (`scroll-padding-top: 64px; scroll-padding-bottom: 96px`).
- **Contraste:** texto ≥ 4,5:1 e limites de componente ≥ 3:1. A regra está na seção 3.3 e é testada.
- **Leitores de tela:**
  - landmarks `header`, `nav` (categorias) e `main`;
  - o botão do QR tem nome acessível “Avalie no Google” e abre um diálogo. A ação “Abrir avaliação no Google” anuncia a nova aba;
  - o progresso de carga tem nome e valor acessíveis. Quando o botão acionado some nos casos descritos na seção 6.1, o foco vai para o palco do visualizador.
- **Movimento reduzido:** sem pulsação nos esqueletos, sem `auto-rotate` no model-viewer e sem transição na folha.
- **Cor:** status sempre com ícone e texto.
- **Idioma:** `lang="pt-BR"`. Preço e medidas usam vírgula decimal.

### 8.1 Movimento

- **Tokens.** `--duracao-rapida` (120 ms) para resposta ao toque e saída, `--duracao-media` (200 ms) para entrada e `--duracao-lenta` (280 ms) para o deslocamento da foto. `--ease-saida` desacelera na chegada e `--ease-entrada` acelera na saída dos diálogos.
- **Cardápio e produto.** A miniatura e a capa ou o palco têm a mesma identidade de transição, formada pelos slugs do restaurante e do produto. O conteúdo desliza em direções opostas ao abrir um prato e ao voltar pelo link “Cardápio”. O cabeçalho fica fixo. Quando aparece um esqueleto, ele cede lugar ao conteúdo com fade. A animação da foto depende de card e capa estarem disponíveis na mesma navegação. O botão Voltar do navegador pode fazer a transição da foto, sem deslize direcional.
- **Resposta visual.** Botões e chips encolhem levemente durante o toque, a faixa sob a categoria ativa desliza e selos e avisos aparecem com fade. A barra “Ver na minha mesa” sobe alguns pixels. Os diálogos nativos e seus fundos entram e saem com transições discretas quando o navegador oferece suporte. As linhas do painel entram e saem com fade, e os controles de um item excluído ficam inertes enquanto a lista atualiza.
- **Acesso durante as animações.** A camada de transição não captura cliques. A navegação, os estados e o foco seguem os mesmos controles com ou sem suporte. Com movimento reduzido, as transições de rota, a pulsação, o deslocamento e o efeito de pressionar são suprimidos.

## 9. Decisões da proposta adotadas na implementação

1. **Paleta:** padrão Brasa (apetite) para o cardápio e azul Céu (confiança) para o painel, que não muda com a marca do restaurante.
2. **Barra fixa "Ver na minha mesa"** na página do produto, ao alcance do polegar. Quando o modelo ainda precisa carregar, o primeiro toque inicia a carga e a abertura da câmera exige outro gesto.
3. **Folha "Como funciona"** antes da câmera, até a primeira confirmação em “Abrir a câmera”.
4. **Selo "Disponível em 3D"** no card para produtos com modelo utilizável.
5. **Painel em 4 etapas**, com a escala em linguagem simples e os detalhes técnicos recolhidos.
6. **"Testado no celular"** registra a confirmação salva na etapa 4. O teste físico é recomendado antes de habilitar AR e o interruptor segue as condições da seção 7.
7. **Confirmação para excluir** produto e categoria.
8. **Só Inter** na tipografia do cardápio, painel, plataforma e QR das mesas.

## 10. Implementação da Fase 2

| Branch | Entrega implementada | Commits principais | Merge em `teste/integracao` |
|---|---|---|---|
| `feat/design-tokens` | Tokens no `globals.css` com `@theme inline` e derivação de contraste white-label com testes | `a7f68a3`, `5ad8df9` | `0a17189` |
| `feat/qr-avaliacao-ampliado` | Diálogo nativo com QR ampliado e link da avaliação | `b237127` | `214dbbc` |
| `feat/design-cardapio` | Cabeçalho de 64 px, rótulo do QR, busca, chips de 44 px, card com selo, estado vazio e esqueleto | `ac2a733`, `e024eaa` | `a4471e0` |
| `feat/design-produto-ar` | Produto, visualizador, barra fixa, folha “Como funciona”, carregamento e avisos | `0900743` | `da8f0d8` |
| `feat/plataforma` e `feat/qr-mesas` | Cadastro, publicação e convite no painel de plataforma. Cartões do cardápio para imprimir | `009b820`, `66aaf20` | `f0c4598`, `ca4ded3` |
| `feat/design-painel` | Login preservando o e-mail, situações, cadastro em etapas, exclusão com confirmação e tema compartilhado com plataforma e QR das mesas | `39b65d7`, `aaf6293` | `dd6bdea` |
| `fix/achados-navegador-3` | Largura do cardápio, categoria ativa no fim da rolagem, foco no palco e texto “Este aparelho” | `f3a0eb0`, `eec2417`, `840a5b1`, `1ab850d` | `97d3728` |
| `feat/design-editor-3d` | Conferência em linguagem simples, detalhes técnicos recolhidos, prévia e teste no celular com QR | `b6b0f4a` | `82f2a58` |
| `fix/editor-3d-390` | Layout das etapas 3 e 4 em tela estreita e ícones com tamanho fixo | `94cee17` | `aadbea6` |
| `fix/seguranca-plataforma`, `fix/acessibilidade` e `fix/reemitir-convite` | Origem pública do QR das mesas, rótulos e anúncios nas duas telas administrativas, reemissão de senha provisória | `3a66589`, `79878d3`, `83fb591`, `82dc1dc` | `3bd06a5`, `3cf8e15`, `562d08d` |
| `feat/design-inicio` | Home com cartões por marca, 404 neutros e ajuste dos esqueletos compartilhados | `94d2133` | `7e784ba` |

A tabela registra código integrado. O roteiro e as evidências de testes no navegador e em aparelhos ficam em [VALIDACAO.md](VALIDACAO.md). A comparação de escala real e a ancoragem ainda precisam ser verificadas fisicamente em Android e iPhone.

**Nós do Figma (para conferir fidelidade):**
- Componentes: `3:3`.
- Cliente:
  - Brasa: `8:2` a `8:577`;
  - Cantina Verde: `9:425` a `9:743`;
  - Bistrô Aurora: `9:780` a `9:1098`.
- Painel: `10:2` (entrar), `10:28` (produtos), `10:193`/`10:329` (modelo 3D: confere/não confere), `11:249` (testar no celular), `11:437` (excluir).
- Fundamentos: `13:2`.
