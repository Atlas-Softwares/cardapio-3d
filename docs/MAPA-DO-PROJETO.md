# Mapa do projeto — Cardápio 3D

_Última atualização: 22/12/2026, com a onda 9 (planilha das estatísticas, carga do 3D, página de privacidade e limites por mesa e por rede IPv6). Antes dela: `develop` (`0efce8f`) com as ondas 5, 6 e 7 (estatísticas, alergênicos e dietas, mesa com "Chamar garçom", esgotado e destaques, compartilhar, idiomas e diagnóstico do deploy). O maestro integra direto em `develop`, e `develop` vai para `main`, que é a produção (`cardapio-3d-atlas.vercel.app`). Deploy e conferência: [`DEPLOY.md`](./DEPLOY.md)._

Cardápio digital white-label com realidade aumentada. Outros documentos:

- Escopo: [`ESCOPO.md`](./ESCOPO.md).
- Registro de testes: [`VALIDACAO.md`](./VALIDACAO.md).
- Pendências do escopo (o que falta para os critérios de aceitação): [`PENDENCIAS.md`](./PENDENCIAS.md).
- Preparo dos arquivos 3D: [`MODELOS.md`](./MODELOS.md).
- Guia para o restaurante (painel, 3D, teste no celular, mesas, horário de funcionamento, estatísticas e privacidade): [`GUIA-DO-RESTAURANTE.md`](./GUIA-DO-RESTAURANTE.md).
- Design (Figma, tokens, telas): [`DESIGN.md`](./DESIGN.md).

## Stack

- Next.js 16: App Router, Cache Components (`use cache` + `cacheTag`/`updateTag`), `partialPrefetching` (ligado junto com Cache Components: sem ele, depois de um `updateTag` a navegação do card até o prato quebrava com React #412), React Compiler, Proxy em `src/proxy.ts`.
- React 19, TypeScript e Tailwind 4, com tokens em `globals.css`.
- **Banco:** Drizzle ORM. Usa Postgres (`pg`) quando há `DATABASE_URL`, senão PGlite no diretório `CARDAPIO_PGLITE_DIR` (padrão `.dados/pglite`). As migrations ficam em `drizzle/` e são aplicadas ao conectar.
- `@google/model-viewer`: 3D na página e AR (WebXR, Scene Viewer, Quick Look).
- **Imagens e modelos:**
  - `@gltf-transform/*` mede, calibra, otimiza e valida os GLB (scripts e upload).
  - `sharp` reencoda fotos e logos para WebP.
- `qrcode`: QR de avaliação no Google e QR das mesas, os dois em SVG gerado no servidor.
- `next/og` (`ImageResponse`): imagens de prévia do cardápio e do prato ao compartilhar o link.
- `@vercel/blob`: armazenamento de arquivos em produção, com envio direto do navegador.
- Vitest + Testing Library (jsdom; `node` com PGlite nas rotas e repositórios): 122 arquivos e 835 testes com a onda 9 (`docs/mapa-onda-9`, 22/12; a última cobertura medida foi 95,18 / 92,28 / 95,17 / 96,75, na `0efce8f`). Os pisos de cobertura ficam no `vitest.config` (instruções 93, ramos 89, funções 94 e linhas 95), e `npm run test:coverage` falha abaixo deles.

## Rotas

| Rota | O que mostra |
|---|---|
| `/` | Lista de restaurantes **publicados**, com cartões, logos e cores de cada marca, foco visível e mensagem quando a lista está vazia. |
| `/[restaurante]` | **Cardápio:**<br>• Cabeçalho fixo de 64 px com logo, nome em até 2 linhas, **seletor de idioma** (sigla PT/EN/ES, só com inglês ou espanhol ligados), **mesa e "Chamar garçom"** (com `?mesa=N&t=<assinatura>`) e o botão "★ Avalie no Google" (QR de 48 px), que abre um **diálogo** com o QR grande.<br>• Busca em pílula; barra presa com o chip "Em 3D", chips de dieta e chips de categoria de 44 px, com a categoria visível marcada (`aria-current`).<br>• Seção **Destaques** no topo (até 3 pratos; some com busca ou filtro).<br>• Card de 120 px com foto, nome, descrição de 1 linha, preço e o selo "Disponível em 3D" ou **"Esgotado hoje"** (foto esmaecida, no fim da categoria).<br>• `?lang=en\|es` abre já no idioma; estado vazio "Nenhum prato com “…”".<br>• Rodapé com o link "Privacidade e uso de dados" (também na página do produto).<br>• Restaurante inexistente, não publicado ou slug reservado → 404. |
| `/[restaurante]/[produto]` | **Produto:**<br>• Foto, preço, aviso **"Esgotado hoje"** quando for o caso, descrição e o botão **Compartilhar** (folha do sistema; sem ela, copia o link e anuncia "Link copiado").<br>• Palco 3D com "Girar em 3D", progresso no palco e dica de gesto; carga que trava ou fica sem internet mostra o aviso com "Tentar de novo" e recomeça sozinha quando a conexão volta; medidas reais e situação da escala.<br>• Seção "Dietas e alergênicos".<br>• Barra fixa "Ver na minha mesa" e a folha "Como funciona" na primeira vez; aviso "Este aparelho não abre a câmera em 3D" sem AR.<br>• Textos no idioma escolhido.<br>• Produto inexistente ou de outro restaurante → **404 de verdade**, pelo Proxy. |
| `/[restaurante]/opengraph-image`, `/[restaurante]/[produto]/opengraph-image` | **Prévia ao compartilhar** (`next/og`, 1200 × 630): logo, nome e descrição do restaurante; foto, nome, preço e restaurante do prato, nas cores da marca. A foto é lida pelo servidor (`compartilhar/services/imagem-previa.ts`), sem expor o Blob. |
| `/privacidade` | **Política de privacidade (LGPD)** em linguagem simples: câmera do AR (a imagem fica no aparelho), estatísticas anônimas, chamados da mesa, IP só em hash diário, cookie de sessão do painel, dados no navegador e direitos (ANPD). O responsável é o restaurante do banco: com um só, o nome e o tema dele e a volta para o cardápio dele; com vários, texto genérico e volta para `/`. `privacidade` está em `SLUGS_RESERVADOS`. |
| `/painel/entrar` | Login do restaurante e da plataforma (sessão no banco, com limite de tentativas). |
| `/painel/trocar-senha` | Troca obrigatória no primeiro acesso do administrador de restaurante, enquanto a senha provisória estiver vigente. A sessão provisória libera apenas o fluxo de troca. |
| `/painel` | **Painel do restaurante da sessão.**<br>• Barra lateral: Produtos, Categorias, Aparência do cardápio, Estatísticas, **Chamados** (com o total de abertos), Ver cardápio público, QR das mesas e Sair.<br>• Estatísticas de 7 ou 30 dias por prato: visualizações, aberturas do 3D, toques em "Ver na minha mesa" e AR indisponível ou com falha, com o botão **"Baixar planilha (CSV)"**.<br>• Lista de produtos com a situação de cada um e os botões **"Esgotado hoje"** (com confirmação; volta sozinho no dia seguinte) e **"Destaque"** (até 3).<br>• Cadastro em 4 etapas: Foto e dados (com dietas, alergênicos e as traduções), Medidas do prato, Modelo 3D, Testar no celular.<br>• **Chamados:** número de mesas (1 a 999), ligar ou desligar os chamados e a fila, que se atualiza a cada 7 s e anuncia os novos.<br>• **Aparência:** inclui os idiomas do cardápio (inglês e espanhol).<br>• Diálogo de confirmação antes de excluir.<br>• Tudo gravado por server actions. |
| `/painel/qr-mesas` | Página imprimível com **um cartão por mesa**: QR e endereço do cardápio com `?mesa=N&t=<assinatura>` (HMAC da mesa). 1, 2 ou 4 cartões por folha (`?copias=`), link "Ver cardápio público" e "Imprimir". Sem `CARDAPIO_SEGREDO_QR` em produção, os QRs saem sem assinatura e a página avisa que o "Chamar garçom" fica desligado. |
| `/plataforma` | **Operação da plataforma** (papel `plataforma`):<br>• Criar restaurante em preparação, publicar e despublicar o cardápio.<br>• Convidar administrador. A senha provisória é exibida uma vez por emissão e vale por 72 h.<br>• Reenviar o convite para o mesmo e-mail no mesmo restaurante gera outra senha enquanto a conta ainda exige a troca. |
| `/arquivos/[...chave]` | Arquivos enviados pelo painel (fotos, logos, GLB, USDZ). Serve só o que está referenciado e publicado, ou o que é do restaurante do admin logado, como prévia. Com o Vercel Blob (store **privado**), a rota lê com o token do servidor e entrega em fluxo, com `Content-Length`. **Acima de 4 MB** (o limite de resposta das funções é 4,5 MB), responde **307 para uma URL assinada de 5 min**, depois da mesma conferência de acesso, com cache de 1 min no redirecionamento e `Referrer-Policy: no-referrer`. |
| `POST /api/uploads` | Emite o token do envio direto ao Vercel Blob. Só para admin do restaurante e só para `temporarios/<slug>/`, com tipo fixo pela extensão e o tamanho exato declarado pelo navegador (até o teto do tipo), validade de 10 min e TTL de 1 dia. Cada token conta no limite de envios do admin (`limite-envios.ts`: 120 arquivos por hora e 2 GB por dia); acima dele responde 429, e o painel pergunta o motivo a `motivoDoEnvioRecusado` (o SDK do Blob esconde a resposta). Os arquivos que vêm no próprio formulário da ficha contam no mesmo limite. Sem `BLOB_READ_WRITE_TOKEN`, responde 404. |
| `POST /api/eventos` | Beacon anônimo das estatísticas (`ver-produto`, `abrir-3d`, `abrir-ar`, `ar-indisponivel`, `ar-falhou`). Corpo de até 256 bytes e sempre 204. Em produção, sem `Sec-Fetch-Site` o evento é descartado em silêncio. Limites por minuto: 60 por IP (com `LOGIN_IP_HEADER`) e 600 por restaurante (`limite-eventos.ts`). |
| `GET /api/saude` | **Diagnóstico do deploy** (sem segredos nem dados de restaurante, `no-store`): commit no ar, banco (última migration aplicada × a do código), armazenamento (`blob` ou `local` e se o Blob responde) e se `CARDAPIO_SEGREDO_QR` e `NEXT_PUBLIC_SITE_URL` estão configurados. 503 só quando o banco falha. Campos explicados em [`DEPLOY.md`](./DEPLOY.md), seção 5. |
| `/prova-ar` | Prova funcional: o prato de teste de 28 cm e o abacate demonstrativo lado a lado. |

## Estrutura

| Caminho | O que é |
|---|---|
| `src/proxy.ts` | **Proxy de acesso e 404:**<br>• `/painel/**` e `/plataforma/**` exigem sessão vigente no banco, e cada papel vai para a sua área.<br>• Com senha temporária, só `/painel/trocar-senha` abre.<br>• Em `/<restaurante>/<produto>`, um produto inexistente é reescrito para um 404 real (`features/cardapio/proxy/produto-inexistente.ts`, `models/rota-produto.ts` e `server/repositorios/existencia.ts`), porque com Cache Components um `notFound()` em tempo de pedido ficaria com status 200.<br>• **Exceção:** os arquivos de metadata do restaurante (`opengraph-image`, `twitter-image`, `icon`, `apple-icon`) não são pratos e passam direto (`ARQUIVOS_DO_RESTAURANTE` em `models/rota-produto.ts`). |
| `src/server/db/` | **Banco** (`cliente.ts`, `schema.ts`):<br>• Driver: Postgres com `DATABASE_URL`; PGlite local em dev/teste ou com `CARDAPIO_BANCO_LOCAL=1`. Em produção, sem nenhum dos dois, dá erro.<br>• As migrations são aplicadas sob `pg_advisory_lock`. No preview da Vercel, só com `CARDAPIO_BANCO_PREVIEW=1` (banco só do preview); sem ela, migration pendente vira erro.<br>• Tabelas: `restaurantes` (tema jsonb, `publicado`, descrição, `quantidade_mesas`, `chamados_habilitados`, `idiomas`, `horarios`), `usuarios` (papel `restaurante` ou `plataforma`, `troca_obrigatoria`), `membros`, `sessoes`, `tentativas_login` (também guarda os contadores dos limites públicos), `categorias` (`traducoes`), `produtos` (`dietas`, `alergenos`, `esgotado_em`, `destaque`, `traducoes`), `modelos_3d`, `estatisticas_diarias` e `chamados_mesa`. |
| `drizzle/` | Migrations:<br>• `0000`: base.<br>• `0001`: descrição do restaurante.<br>• `0002`: limite de tentativas de login.<br>• `0003`: papel `plataforma` e troca obrigatória de senha.<br>• `0004_validade_senha_temporaria.sql`: adiciona `usuarios.senha_temporaria_expira_em` e dá às contas provisórias existentes 72 h a partir da migração.<br>• `0005_estatisticas_diarias.sql`: contadores agregados por restaurante, prato, dia (horário de Brasília) e tipo de evento.<br>• `0006_alergenos_dietas.sql`: listas `dietas` e `alergenos` (enums) em `produtos`.<br>• `0007_mesa_garcom.sql`: tabela `chamados_mesa` (mesa 1–999, motivo `garcom` ou `conta`, um chamado aberto por mesa e motivo) e, em `restaurantes`, `quantidade_mesas` e `chamados_habilitados`.<br>• `0008_esgotado_destaque.sql`: `produtos.esgotado_em` (date, dia de Brasília) e `produtos.destaque`.<br>• `0009_idiomas.sql`: `restaurantes.idiomas` (text[], só `en`/`es`) e `traducoes` jsonb em `categorias` e `produtos`.<br>• `0010_horario_funcionamento.sql`: `restaurantes.horarios` (jsonb com 7 dias, domingo primeiro; null = sem horário), com check de lista de 7. |
| `src/server/auth/` | **Autenticação:**<br>• Sessão: token aleatório em cookie `HttpOnly`/`SameSite=Lax` (`Secure` em produção), com só o hash no banco; dura 7 dias, limitada pela validade da credencial nas contas provisórias.<br>• Senha com hash; destino por papel (`destino.ts`).<br>• `exigirAdminDe(slug)` para as ações do painel.<br>• A validade da senha provisória é conferida no login, na leitura da sessão e na troca. A troca é exclusiva do papel `restaurante` e revoga as sessões anteriores (`sessao.ts`, `senha-temporaria.ts`).<br>• **Limite de login** (`limite-login.ts`): 5 por e-mail e 30 por IP em 15 min, reservados antes de conferir a senha. E-mail e IP ficam com hash. O IP vem só de `LOGIN_IP_HEADER`; sem ele, todos dividem o contador "desconhecido".<br>• **Token da mesa** (`token-mesa.ts`): HMAC-SHA256 de `slug:mesa` com `CARDAPIO_SEGREDO_QR` (32+ caracteres), cortado em 128 bits. Na produção real, sem segredo válido, nenhum token vale e o "Chamar garçom" não aparece; em dev e testes usa um segredo de desenvolvimento.<br>• **Limites públicos** em janela fixa (`limite-janela.ts`, contadores em `tentativas_login`; o IP vira HMAC com sal diário, sem ser guardado): `limite-chamados.ts` (por minuto, 3 por mesa, 6 por IP e 30 por restaurante; sem IP confiável, valem os da mesa e do restaurante). IPv6 conta pela rede /64 (`origemDoIp`, onda 9), em chamados, eventos e saúde e `limite-eventos.ts` (por minuto, 60 por IP e 600 por restaurante). |
| `src/server/repositorios/` | **Repositórios:**<br>• `cardapio.ts`: leitura pública com `use cache` + `cacheTag("restaurantes" \| "restaurante:<slug>")`.<br>• `painel.ts`: CRUD com `updateTag`, produto com arquivos, modelo, AR e confirmação no aparelho.<br>• `plataforma.ts`: exige o papel `plataforma` e valida ID e estado de publicação. Limita convites em `tentativas_login` a 5 tentativas por operador por minuto, incluindo as reemissões e recusas no banco. A reemissão substitui a senha, renova as 72 h e revoga as sessões na mesma transação. Contas que já ativaram a própria senha ficam fora da reemissão.<br>• `existencia.ts`: consulta sem cache, para o Proxy.<br>• `chamados.ts`: recusa slug fora do formato público (Server Actions `consultarMesa` e `enviarChamado`), confere a mesa e o token, registra o chamado (intervalo de 60 s por mesa, um aberto por mesa e motivo, mais os limites públicos), lê e salva a configuração das mesas e a fila do painel e marca como atendido; fora do horário de funcionamento (`features/horario`) recusa antes de gastar os limites.<br>• `painel.ts` também marca **esgotado hoje** (grava o dia de Brasília) e **destaque** (até `LIMITE_DESTAQUES` = 3), e valida idiomas e traduções. |
| `src/server/armazenamento/` | **Arquivos:**<br>• `local.ts`: escolhe o provedor (Vercel Blob quando existe `BLOB_READ_WRITE_TOKEN`, disco no resto) e define o adaptador de disco em `.dados/arquivos`, com chave `<restauranteId>/<produtoId>/<sha256>.<ext>`.<br>• `blob.ts`: adaptador do Vercel Blob **privado** (`put`/`get` com `access: "private"`). `entregar` devolve o fluxo (`fluxo.ts`) até `LIMITE_FLUXO_BYTES` (4 MB) e, acima disso, uma URL assinada (`presignUrl`) válida por 5 min.<br>• `limpeza.ts`: apaga, em lote no disco ou no Blob, os arquivos trocados ou de produtos excluídos que ficaram sem uso.<br>• `temporarios.ts`: baixa os envios diretos de `temporarios/<slug>/`, só do próprio restaurante e com o limite de tamanho, e apaga os já usados.<br>• `imagem.ts`: sharp, até 5 MB, 2048 px, saída WebP.<br>• `publicacao.ts`: decide o que `/arquivos` pode servir.<br>• `url-modelo.ts`: resolve tanto o caminho estático da semente (`/modelos/<slug>/…`, só da pasta do próprio restaurante) quanto a chave de upload. |
| `src/server/modelos/validar-upload.ts` | Revalida no servidor o GLB enviado (medidas × arquivo) e o USDZ (ZIP sem compressão, até 1.024 entradas e 15 MB). |
| `src/server/modelos/otimizar-glb.ts` | Otimiza no servidor o GLB enviado pelo painel, antes de medir e publicar: `dedup`, `prune` e texturas reduzidas para até 2048 px (o painel aceita até 4096 px no envio). Não mexe na geometria (a escala não muda); publica o original se a otimização não o deixar menor. Sem Draco/meshopt: o model-viewer buscaria os decodificadores em CDN, bloqueada pela CSP. |
| `src/features/cardapio/` | **Cardápio público:**<br>• Models: restaurante, tema e **`tema-contraste.ts`**; `alimentacao.ts` com as listas de dietas e alergênicos (DECISÃO: "sem lactose" não exclui "contém leite") (deriva as variáveis `--marca-*` de 4 cores, com contraste garantido); produto, preço, link de avaliação e rota de produto.<br>• Service sobre os repositórios.<br>• View-models: busca, filtro, categoria ativa (`use-categoria-ativa.ts`) e metadados (404 com o título "Página não encontrada — Cardápio 3D").<br>• **Disponibilidade** (`models/disponibilidade.ts`, `view-models/use-hoje-no-brasil.ts`, `views/aviso-esgotado.tsx`): o esgotado vale só no dia de Brasília gravado, conferido de novo no navegador, então some sozinho no dia seguinte mesmo com página em cache. `aplicarDisponibilidade` leva os esgotados ao fim da categoria e monta os Destaques (sem esgotados).<br>• `traduzirSecoes` aplica o idioma antes da busca e dos Destaques; `ProdutoView` e `CardapioView` são componentes de cliente por causa do idioma.<br>• Views: cabeçalho, diálogo do QR (`qr-avaliacao.tsx`), card, busca sem resultado, esqueletos e `aviso-carregando.tsx`. |
| `src/features/visualizador-3d/` | **Visualizador 3D e AR** (`Visualizador3D`):<br>• A capa vem primeiro e o GLB só baixa no toque, com progresso no palco.<br>• "Ver na minha mesa" (`use-ver-na-mesa.ts`) abre a folha "Como funciona" na primeira vez e a câmera sempre num toque.<br>• Avisos de AR indisponível, de falha e de erro de carga.<br>• Carga (`models/carga-3d.ts`, onda 9): desiste após 30 s sem progresso (aviso de internet lenta), diz quando está sem internet e recomeça sozinha na volta da conexão (`use-ao-reconectar.ts`); percentual até 99% antes do `load`.<br>• Foco: quando o botão tocado some, o foco vai para o palco.<br>• No model-viewer: `ar-scale="fixed"`, `ar-placement="floor"`.<br>• `use-antecipar-glb.ts` (onda 5) baixa o GLB por antecipação quando há intenção no botão, com espera para descartar rolagem. Respeita a economia de dados; o card e a página parada não baixam nada. |
| `src/features/admin/` | **Painel:**<br>• Server actions (`services/acoes-*.ts`) e store do painel.<br>• `situacao-produto.ts`: "Testado no celular", "Falta testar no celular", "Revise a escala", "Arquivo com problema", "Falta o modelo" ou "Só com foto"; `avisoDeDivergencia` explica na lista quando o arquivo salvo diverge mais de 10% do cadastro (medidas lidas pelo servidor, `modelo.medidasArquivo`).<br>• Telas: entrar, trocar senha, barra lateral, produtos em 4 etapas (com esgotado e destaque na lista), categorias (com tradução do nome), aparência (prévia, aviso de contraste e idiomas) e diálogo de confirmação. |
| `src/features/admin-modelo-3d/` | **Etapa 3:** envio e leitura do GLB no navegador, tabela cadastro × arquivo, USDZ opcional, prévia 3D e AR bloqueado sem escala conferida. **Etapa 4:** QR da página do produto e passos para comparar o modelo com o prato físico. Em 390 px, as duas etapas usam uma coluna, com tabela, nomes de arquivos e botões adaptados à largura disponível. |
| `src/features/plataforma/` | Tela, ações e convite (`use-convite.ts`). O formulário orienta a reenviar para o mesmo e-mail para reemitir a senha e anuncia o resultado da operação. |
| `src/features/qr-mesas/` | **QR das mesas:**<br>• Origem pública definida por `NEXT_PUBLIC_SITE_URL` válida (HTTP ou HTTPS). Sem ela, a produção monta HTTPS com o `Host` validado e ignora `X-Forwarded-Host` e `X-Forwarded-Proto`. Fora de produção, aceita os cabeçalhos do proxy local. Host inválido no fallback resulta em `http://localhost:3000`.<br>• `urlDaMesa` monta `/<slug>?mesa=N&t=<token>`; `numerosDasMesas` e `agruparEmFolhas` montam um cartão por mesa em folhas de 1, 2 ou 4, com estilos `print:` e quebra de página por folha.<br>• Gera o QR no servidor (correção "M"). |
| `src/features/mesa-garcom/` | **Mesa e "Chamar garçom":**<br>• `mesa-no-cardapio.tsx`: mostra "Mesa N" e o botão quando a mesa e o token são aceitos; a mesa fica guardada na aba (`use-mesa-na-aba.ts`). A folha oferece "Chamar o garçom" e "Pedir a conta", e o botão fica travado por 60 s após um chamado (`use-chamar-garcom.ts`).<br>• `chamados-view.tsx` (painel): configuração das mesas e fila com "Atendido"; `use-fila-chamados.ts` consulta a cada 7 s com a aba visível e anuncia os novos em `aria-live`.<br>• Server actions em `services/acoes-chamados.ts`; regras e textos em `models/chamados.ts`. |
| `src/features/compartilhar/` | **Compartilhar:**<br>• `botao-compartilhar.tsx` + `use-compartilhar.ts`: `navigator.share`; sem ele, copia o link e anuncia "Link copiado"; se nem copiar, mostra o endereço para copiar à mão.<br>• `models/compartilhamento.ts`: link canônico do prato (sem busca, filtros ou âncora) e origem de `NEXT_PUBLIC_SITE_URL`.<br>• `metadados-compartilhamento.ts`: `metadataBase`, canônico, Open Graph e cartão grande do X nas páginas do restaurante.<br>• `previa-view-model.ts`, `views/previa-og.tsx` e `services/imagem-previa.ts`: desenho das imagens de prévia. |
| `src/features/horario/` | **Horário de funcionamento** (horário de Brasília, fuso fixo −3 como as estatísticas):<br>• `models/horario.ts`: um turno por dia (`abre`/`fecha` em HH:MM; fechar antes de abrir atravessa a meia-noite; abrir = fechar vale 24 h), `validarHorarios`, `situacaoDoHorario` (aberto e hora de fechar, ou quando abre), `abertoParaChamados` e os textos do selo.<br>• `views/horario-campos.tsx`: campos na Aparência do painel (ligar, dia aberto, horas).<br>• `views/selo-horario.tsx` + `view-models/use-minuto-atual.ts`: selo "Aberto agora · fecha às 23:00" / "Fechado · abre amanhã às 11:00" no topo do cardápio, só no navegador (não entra no HTML em cache) e atualizado a cada 30 s.<br>• Fora do horário, `mesaAceitaChamados` e `registrarChamado` recusam (o botão do garçom some), sem gastar os limites. Sem horário, ou com todos os dias fechados, nada muda. |
| `src/features/idiomas/` | **Idiomas (pt, en, es), hoje desligados:** `IDIOMAS_LIGADOS = false` (MVP só em português; `idiomasAtivos()` devolve nenhum extra; ver Pontos de atenção).<br>• `models/idiomas.ts`: idiomas, escolha (`?lang=` > aba > `navigator.languages` > pt, só os ligados), `traduzirCampo` e validação das traduções (mesmos limites do português).<br>• `models/dicionario.ts`: textos fixos do cardápio público num dicionário tipado; o tsc exige as mesmas chaves nos três idiomas.<br>• `view-models/contexto-idioma.tsx`: `ProvedorIdioma`/`useIdioma` (no layout do restaurante). O HTML pré-renderizado sai em português, com as traduções no mesmo payload (uma entrada de cache por restaurante), e o idioma é trocado no cliente após a hidratação (`useSyncExternalStore`); marca `lang` no conteúdo e no `<html>`.<br>• `views/seletor-idioma.tsx` (cabeçalho) e `views/campos-traducao.tsx` (painel).<br>• Metadados, prévias e o texto do Compartilhar ficam em português. |
| `src/features/saude/` | **Diagnóstico do deploy** (`GET /api/saude`): `models/saude.ts` (versão, migration pela data do diário, status) e `services/verificacoes.ts` (banco, head no Blob numa chave inexistente, prazo de 8 s, motivo só no log com a URL do banco mascarada). |
| `src/features/modelos-3d/models/` | Medição, conferência por eixo (tolerância de 2%), escala uniforme, base em Y = 0, validação do arquivo e prato procedural. `leitura-arquivo.ts`: reconhece o GLB do "Criar 3D com uma foto" (marca nos extras da cena ou textura `foto-do-prato`), no navegador e no servidor; a marca fica em `medidas_arquivo.pratoDaFoto` (sem migration) e o painel avisa, no editor, na folha da foto e na lista, que o 3D é uma aproximação. O selo no cardápio público depende de decisão do usuário. |
| `scripts/navegador/fumaca.mjs` | **Teste de fumaça no navegador, sob demanda** (`npm run test:navegador`). Fica fora do `npm test` e não sobe servidor: roda no Chrome instalado (`playwright-core`) contra um `next start` em `CARDAPIO_URL_TESTE`. São 7 casos: cards, Destaque no painel e navegação de novo (o #412, só com credenciais ou no servidor local), `?lang=en`, QR da mesa (com o segredo, ou como teste de segurança no site hospedado), imagens de compartilhamento, acesso sem sessão e login errado, e `/api/saude`. Sem credenciais, contra o site hospedado, é somente leitura. Como rodar: `docs/VALIDACAO.md`. |
| `scripts/modelos/`, `scripts/db/` | **Scripts:**<br>• `npm run modelos:*`.<br>• `npm run db:gerar`, `db:migrar` e `db:semear`. A semente é só local: recusa rodar com `DATABASE_URL` ou em produção.<br>• `db:vitrine`: o restaurante `demo` e os pratos dele em qualquer banco, sem criar contas.<br>• `db:criar-plataforma -- <email>`: primeira conta da plataforma; a senha é gerada e mostrada uma vez.<br>• Todos leem os `.env*` como o Next. |
| `src/features/estatisticas/` | **Estatísticas (onda 6):**<br>• Eventos anônimos enviados por `sendBeacon` (`enviar-evento.ts`, `use-eventos-produto.ts`, `evento-de-vista.tsx`).<br>• `models/evento.ts` valida o evento e calcula o dia no horário de Brasília.<br>• Tela "Estatísticas" do painel; pratos sem uso aparecem com zero.<br>• Repositório `server/repositorios/estatisticas.ts` com upsert e teto diário de 2.000 por prato e tipo (DECISÃO).<br>• **Planilha (onda 9):** `models/csv-estatisticas.ts` gera no navegador, com os números já carregados, um CSV com ponto e vírgula e BOM (Excel em português), taxa com vírgula e nome com a data de Brasília; nome de prato que parece fórmula (`=`, `+`, `-`, `@`) ganha apóstrofo. |
| `src/features/privacidade/` | **Privacidade (onda 9):** `models/politica.ts` monta o texto da política com o nome do restaurante (`nomeResponsavel`, `deResponsavel`); `privacidade-view.tsx` (página) e `rodape-cardapio.tsx` (link no layout do restaurante). O texto descreve só o que o código faz: dado novo coletado exige atualizar a página. |
| `src/shared/config/seguranca.ts` | Cabeçalhos aplicados pelo `next.config.ts`: CSP (sem `eval`, `wasm-unsafe-eval` para o 3D), HSTS, `X-Frame-Options: DENY`, `Permissions-Policy` (câmera e `xr-spatial-tracking` só em `self`). |
| `src/shared/types/modelo-3d.ts` | Contrato `Modelo3D`, `DimensoesFisicas`, `ValidacaoEscala`, `OrigemModelo`. |
| `public/modelos/demo/` | GLB, capas, logo e fotos da semente (só o restaurante `demo`). |
| `docs/design/`, `docs/validacao/` | Protótipo e referências do design; material dos testes no navegador. |

## Dados de demonstração (banco local)

**MVP com um restaurante de teste** (`chore/um-restaurante`): `npm run db:semear` e `npm run db:vitrine` gravam só o `demo`. Ele vem publicado, com:

- os modelos do prato de teste e do abacate;
- **12 mesas com chamados ligados**;
- **inglês e espanhol**: categorias e 4 pratos traduzidos; o pão de queijo só tem o nome traduzido.

O admin local é `admin@demo.test`. O usuário da plataforma é `plataforma@cardapio.test`. As senhas de desenvolvimento estão em `scripts/db/`.

Para um segundo restaurante no navegador, crie-o pela `/plataforma`.

Nos testes, quem precisa de um segundo restaurante usa a fixture `src/test/restaurante-extra.ts`:

- `casa-noturna`, com tema escuro, sem link de avaliação e sem 3D;
- `src/test/semear-restaurante-extra.ts` grava e apaga essa fixture no PGlite do arquivo de teste.

Cada arquivo de teste tem o seu PGlite em memória, mas não cria o banco do zero. O globalSetup `src/test/pglite-modelo.ts` migra um banco uma vez por execução e grava uma cópia numa pasta temporária, que é apagada no fim. `obterBanco()` carrega essa cópia (`CARDAPIO_PGLITE_MODELO`, só com `NODE_ENV=test`) e roda as migrations por cima, sem nada a aplicar. O motivo: o initdb custava cerca de 1,6 s por arquivo e, com a máquina carregada, o `beforeAll` passava dos 10 s do `hookTimeout` (falha intermitente de `painel-idiomas.test.ts`). Carregar a cópia leva cerca de 0,25 s.

O Bistrô Aurora e a Cantina da Praça saíram da semente e de `public/modelos`. Para tirá-los de um banco que já os tem: `docs/DEPLOY.md`, seção "Tirar do ar os exemplos antigos".

| Arquivo | Medidas (L × P × A) | Tamanho | Situação |
|---|---|---|---|
| `prato-teste-28cm.glb` | 28 × 28 × 2,5 cm | 128 KB | Recurso de teste procedural, com marcas a cada 5 cm. Escala conferida no arquivo. |
| `abacate.glb` | 10 × 6,8 × 4,4 cm | 1,2 MB | Demonstrativo (CC0), não reproduz prato real. Escala conferida no arquivo. |

## Fases

1. **Prova funcional:** produto → modelo 3D → "Ver na minha mesa" → AR. **Falta o teste físico** (Android e iPhone) em HTTPS.
2. ✅ Cardápio completo e white-label, com painel administrativo mocado (onda 2).
3. ✅ **Onda 3**, integrada em `teste/integracao`:
   - **Back-end:** no próprio app (`src/server`), com cardápio e painel ligados ao banco.
   - **Segurança:** limite de login e CSP.
   - **Plataforma:** criar, publicar, convidar e troca obrigatória de senha.
   - **QR:** QR das mesas e QR de avaliação em diálogo.
   - **Design (Fase 2):** tokens e tema com contraste; cardápio, produto/AR e painel redesenhados.
   - **Correções:** 404 via Proxy; restaurante publicado sem produtos não quebra o build.
4. ✅ **Onda 4**, integrada em `teste/integracao` (`562d08d`):
   - **Editor 3D:** etapas de modelo e teste no celular ajustadas para 390 px, com ações reorganizadas e alvo de toque de 44 px no controle de AR.
   - **Segurança da plataforma:** validação de publicação, limite de convites, expiração de credenciais provisórias e origem do QR das mesas protegida contra cabeçalhos encaminhados em produção.
   - **Reemissão de convite:** novo prazo de 72 h para a conta ainda provisória, com revogação das sessões anteriores e exibição única da nova senha.
   - **Acessibilidade:** regiões persistentes de anúncio, erros associados aos campos com `aria-describedby`, rótulos que identificam cada ação e foco restaurado após fechar credenciais, voltar à lista ou excluir registros. Login e troca mantêm os valores de `autocomplete` apropriados. As páginas de QR e prova de AR têm títulos e nomes acessíveis.
   - **Páginas públicas:** início com estado vazio, tela 404 com tema neutro e ação de retorno, e esqueletos alinhados ao cardápio e à ficha do produto. A pulsação respeita a preferência por movimento reduzido.
5. ✅ **Onda 5** (pedido do usuário: otimizar o uso, mais testes e animações), concluída em `ff2a9b6`:
   - **Animações** (`feat/animacoes`):
     - Tokens de movimento no `globals.css` (`--duracao-rapida`, `--duracao-media` e `--duracao-lenta`; `--ease-saida` e `--ease-entrada`).
     - Transições de rota com `<ViewTransition>` (`transicoes-cardapio.tsx`, lista e categorias do painel).
     - Microinterações em botões, chips, diálogos e na folha "Como funciona".
     - Tudo desligado com movimento reduzido.
   - **Desempenho e atrito** (`perf/otimizar-uso`):
     - Partes pesadas carregadas sob demanda.
     - GLB baixado por antecipação quando há intenção no botão (`use-antecipar-glb.ts`).
     - Busca e filtro "Em 3D" na URL; ao voltar do produto, o cardápio volta ao card de onde saiu.
     - Rascunho do painel guardado na aba.
   - **Cobertura** (`test/cobertura-onda-5` e `-5b`): 438 testes, com pisos no `vitest.config`. `fix/categoria-nome-vazio`: o servidor recusa nome e descrição vazios.
6. ✅ **Onda 6** (estatísticas, mesa + chamar garçom, alergênicos e dietas):
   - **Estatísticas** (`feat/estatisticas` e `fix/estatisticas-ajustes`): eventos anônimos agregados por dia, tela no painel e migration `0005`.
   - **Produção** (`feat/producao`):
     - Vercel Blob com envio direto (`/api/uploads`, `temporarios/`, TTL de 1 dia).
     - Store privado (`fix/blob-privado`): tudo passa pela rota `/arquivos`.
     - `db:vitrine` e `db:criar-plataforma`.
     - `main` = `develop` publicada na Vercel (passo a passo em [`DEPLOY.md`](./DEPLOY.md)).
   - **Alergênicos e dietas** (`feat/alergenos-dietas`, migration `0006`):
     - Dietas: vegano, vegetariano, sem glúten, sem lactose.
     - Alergênicos: glúten, leite, ovo, amendoim, castanhas, soja, peixe e crustáceos.
     - Caixas em "Foto e dados" no cadastro, validadas no servidor; selos no card (até 2 + "+N"); seção "Dietas e alergênicos" no produto; filtro `?dieta=`, que combina com a busca e com "Em 3D".
   - **Limpeza de arquivos** (`fix/limpeza-arquivos`): remoção em lote no disco e no Blob dos arquivos que ficaram sem uso.
   - Ajustes dos testes de navegador 4 e 5 (`fix/foco-e-ajustes-teste-4`, `fix/achados-teste-5`, `docs/validacao-5b`).
7. ✅ **Onda 7** (todos os agentes de volta), integrada em `develop` `0efce8f`:
   - **Mesa e "Chamar garçom"** (`feat/mesa-garcom`, migration `0007`): mesa no cabeçalho, folha com garçom ou conta e trava de 60 s; seção Chamados no painel; um QR por mesa. **Contra abuso** (`fix/chamados-abuso`): token HMAC por mesa no QR (`CARDAPIO_SEGREDO_QR`) e limites por IP e por restaurante.
   - **Esgotado hoje e Destaques** (`feat/esgotado-destaque`, migration `0008`): esgotado pelo dia de Brasília, que volta sozinho; até 3 destaques no topo.
   - **Compartilhar** (`feat/compartilhar-prato`, `fix/og-restaurante`): botão no prato, metadados Open Graph e do X, imagens `opengraph-image` e a exceção no Proxy.
   - **Idiomas** (`feat/idiomas`, migration `0009`): cardápio em pt, en e es, com seletor, `?lang=` e traduções no painel.
   - **Limite de envios por admin** (`fix/limite-envio-admin`): 120 arquivos por hora e 2 GB por dia, em `tentativas_login` (`envio:arquivos:` e `envio:bytes:`), sem migration. Temporários esquecidos somem pelo TTL de 1 dia do Blob.
   - **Estatísticas contra abuso** (`fix/estatisticas-abuso`): `Sec-Fetch-Site` em produção e limites por IP e por restaurante, sobre o limite de janela genérico (`limite-janela.ts`).
   - **GLB grande** (`fix/glb-grande`): arquivos acima de 4 MB por URL assinada.
   - **Diagnóstico** (`feat/saude`): `GET /api/saude`.
   - **Navegação** (`fix/navegacao-apos-edicao`): `partialPrefetching` ligado.
   - Ajustes do teste de navegador 5 (`fix/observacoes-teste-5`).
8. **Onda 9** (22/12, pente fino):
   - **Planilha das estatísticas** (`feat/exportar-estatisticas`): "Baixar planilha (CSV)" por período.
   - **Carga do 3D** (`feat/carregamento-modelo`): `carga-3d.ts` desiste após 30 s sem progresso, avisa sem internet e `use-ao-reconectar.ts` recomeça na volta da conexão.
   - **Privacidade** (`docs/privacidade-lgpd`): página `/privacidade` e link no rodapé do cardápio.
   - **Segurança** (`fix/seguranca-onda-7`): teto de 3 chamados/min por mesa, IPv6 por /64 (`origemDoIp`) e slug validado em `consultarMesa`/`enviarChamado`.
   - **Mapa e acessibilidade** (`docs/mapa-onda-9`): este mapa e a auditoria das telas novas.
9. Próximos passos:
   - Teste físico de AR em HTTPS (a Vercel já dá o HTTPS).
   - Conferir o deploy de produção por `/api/saude` (versão no ar × último commit da `main`).
   - Conferência visual das animações e dos idiomas no navegador.

## Pontos de atenção

1. **AR:** o teste exige HTTPS e um endereço que o celular alcance (o Scene Viewer baixa o GLB pela URL). Câmera, ancoragem e escala real **não estão validadas**: só houve testes automatizados e no navegador de desktop.
2. **iPhone:** sem `ios-src`, o model-viewer gera o USDZ a partir do GLB. A equivalência de escala só vale depois do teste no Quick Look.
3. **Build:**
   - O build consulta o banco em `generateStaticParams`. Aplique a semente (local) ou o catálogo (produção) antes.
   - Com Cache Components, uma lista vazia é erro de build. Por isso entra o slug `-`, que nunca é válido e responde 404: no layout, quando não há restaurante publicado; na página do produto, quando o restaurante publicado ainda não tem produtos.
4. **Arquivos enviados:** vão para o Vercel Blob quando há `BLOB_READ_WRITE_TOKEN` (produção) e para `.dados/arquivos` no computador.
   - O store é **privado**, e a CSP só libera `https://vercel.com/api/blob` (envio).
   - Arquivos acima de 4 MB saem por URL assinada de 5 min (o limite de resposta das funções é 4,5 MB); a CSP libera `https://*.private.blob.vercel-storage.com` em `img-src` e `connect-src` para isso. **A confirmar em produção** com um GLB grande no celular.
   - Arquivos trocados ou de produtos excluídos são apagados (`limpeza.ts`).
5. **Origem e proxy em produção:** configure `NEXT_PUBLIC_SITE_URL` com o domínio público definitivo para os QRs impressos. Se usar o fallback, o proxy deve aceitar apenas o `Host` público esperado. O proxy também precisa sobrescrever `X-Forwarded-Host` (server actions) e o cabeçalho de `LOGIN_IP_HEADER`. Sem o cabeçalho de IP configurado, o limite por IP vira um contador compartilhado (`docs/seguranca`, item 10), e os limites de chamados e eventos ficam só por restaurante.
6. **Chamados de mesa:** em produção, exigem `CARDAPIO_SEGREDO_QR` com 32+ caracteres. Trocar o segredo invalida os QRs já impressos.
7. **Decisões provisórias** (`// DECISÃO:` no código):
   - Arquivos 3D: tolerância de 2%; aviso destacado acima de 10%; limites de 15 MB e 2048 px publicados (até 4096 px no envio, reduzidos no servidor); sem Draco, meshopt nem KTX2.
   - Login: janela e bloqueio de 15 min.
   - Selo "Disponível em 3D" pelo modelo utilizável.
   - Categoria ativa a 140 px do topo.
   - Restaurante novo nasce em preparação; senha temporária mostrada uma única vez.
   - Estatísticas: teto diário de 2.000 por prato e tipo, sem identificar visitantes.
   - Envio direto: o arquivo só é conferido quando o cadastro é salvo (sem `onUploadCompleted`).
   - Chamados: 60 s entre chamados da mesma mesa; limites por minuto de 3 por mesa, 6 por IP e 30 por restaurante.
   - Limites públicos: IPv6 conta pela rede /64 inteira (uma casa ou um celular controla a /64).
   - Privacidade: com mais de um restaurante publicado, a página usa o texto genérico do responsável.
   - Destaques: no máximo 3; prato esgotado sai dos Destaques mas continua na busca e nos filtros.
   - Idiomas: idioma aplicado no cliente sobre o HTML em português; o espanhol segue a variante latino-americana.
   - **DECISÃO (usuário, 06/12): MVP só em português.** `IDIOMAS_LIGADOS = false` em `src/features/idiomas/models/idiomas.ts`: o cardápio ignora `?lang=`, a aba e o navegador, o seletor sai do cabeçalho e o painel esconde a escolha de idiomas e os campos de tradução (salvar não envia nem apaga traduções). Reversível: dicionário, traduções gravadas e colunas (`0009`) continuam; basta voltar a constante para `true`.
   - `/api/saude`: Blob fora do ar responde 200 com `ok: false`; só o banco dá 503.
8. **Vulnerabilidades e garantias do back-end:** na branch `docs/seguranca` (`SEGURANCA.md`), que nunca é mergeada na `develop`.
