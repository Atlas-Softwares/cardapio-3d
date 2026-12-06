# Mapa do projeto — Cardápio 3D

_Última atualização: 05/12/2026. `develop` (`32e4bd4`) com as ondas 5 (animações, desempenho, cobertura com pisos) e 6 até agora (estatísticas, produção na Vercel com Vercel Blob privado, alergênicos e dietas). A PR #1 foi mergeada: agora o maestro integra direto em `develop`, e `develop` vai para `main`, que é a produção (`cardapio-3d-theta.vercel.app`). Deploy: [`DEPLOY.md`](./DEPLOY.md)._

Cardápio digital white-label com realidade aumentada. Outros documentos:

- Escopo: [`ESCOPO.md`](./ESCOPO.md).
- Registro de testes: [`VALIDACAO.md`](./VALIDACAO.md).
- Preparo dos arquivos 3D: [`MODELOS.md`](./MODELOS.md).
- Design (Figma, tokens, telas): [`DESIGN.md`](./DESIGN.md).

## Stack

- Next.js 16: App Router, Cache Components (`use cache` + `cacheTag`/`updateTag`), React Compiler, Proxy em `src/proxy.ts`.
- React 19, TypeScript e Tailwind 4, com tokens em `globals.css`.
- **Banco:** Drizzle ORM. Usa Postgres (`pg`) quando há `DATABASE_URL`, senão PGlite no diretório `CARDAPIO_PGLITE_DIR` (padrão `.dados/pglite`). As migrations ficam em `drizzle/` e são aplicadas ao conectar.
- `@google/model-viewer`: 3D na página e AR (WebXR, Scene Viewer, Quick Look).
- **Imagens e modelos:**
  - `@gltf-transform/*` mede, calibra, otimiza e valida os GLB (scripts e upload).
  - `sharp` reencoda fotos e logos para WebP.
- `qrcode`: QR de avaliação no Google e QR das mesas, os dois em SVG gerado no servidor.
- `@vercel/blob`: armazenamento de arquivos em produção, com envio direto do navegador.
- Vitest + Testing Library (jsdom): 494 testes na integração de `feat/producao`. Os pisos de cobertura ficam no `vitest.config` (instruções 93, ramos 89, funções 94 e linhas 95), e `npm run test:coverage` falha abaixo deles.

## Rotas

| Rota | O que mostra |
|---|---|
| `/` | Lista de restaurantes **publicados**, com cartões, logos e cores de cada marca, foco visível e mensagem quando a lista está vazia. |
| `/[restaurante]` | **Cardápio:**<br>• Cabeçalho fixo de 64 px com logo, nome em até 2 linhas e o botão "★ Avalie no Google" (QR de 48 px), que abre um **diálogo** com o QR grande, um texto e "Abrir avaliação no Google".<br>• Busca em pílula; barra presa com o chip "Em 3D" e chips de categoria de 44 px, com a categoria visível marcada (`aria-current`).<br>• Card de 120 px com foto, nome, descrição de 1 linha, preço e o selo "Disponível em 3D"; estado vazio "Nenhum prato com “…”".<br>• Restaurante inexistente, não publicado ou slug reservado → 404. |
| `/[restaurante]/[produto]` | **Produto:**<br>• Foto, preço e descrição; palco 3D com "Girar em 3D", progresso no palco e dica de gesto.<br>• Medidas reais e situação da escala.<br>• Barra fixa "Ver na minha mesa" e a folha "Como funciona" na primeira vez; aviso "Este aparelho não abre a câmera em 3D" sem AR.<br>• Produto inexistente ou de outro restaurante → **404 de verdade**, pelo Proxy. |
| `/painel/entrar` | Login do restaurante e da plataforma (sessão no banco, com limite de tentativas). |
| `/painel/trocar-senha` | Troca obrigatória no primeiro acesso do administrador de restaurante, enquanto a senha provisória estiver vigente. A sessão provisória libera apenas o fluxo de troca. |
| `/painel` | **Painel do restaurante da sessão.**<br>• Barra lateral: Produtos, Categorias, Aparência do cardápio, **Estatísticas**, Ver cardápio público, QR das mesas e Sair.<br>• Estatísticas de 7 ou 30 dias por prato: visualizações, aberturas do 3D, toques em "Ver na minha mesa" e AR indisponível ou com falha.<br>• Lista de produtos com a situação de cada um.<br>• Cadastro em 4 etapas: Foto e dados, Medidas do prato, Modelo 3D, Testar no celular.<br>• Diálogo de confirmação antes de excluir.<br>• Tudo gravado por server actions. |
| `/painel/qr-mesas` | Página imprimível com o QR do cardápio do restaurante, link "Ver cardápio público", 1, 2 ou 4 cópias por folha (`?copias=`) e "Imprimir". |
| `/plataforma` | **Operação da plataforma** (papel `plataforma`):<br>• Criar restaurante em preparação, publicar e despublicar o cardápio.<br>• Convidar administrador. A senha provisória é exibida uma vez por emissão e vale por 72 h.<br>• Reenviar o convite para o mesmo e-mail no mesmo restaurante gera outra senha enquanto a conta ainda exige a troca. |
| `/arquivos/[...chave]` | Arquivos enviados pelo painel (fotos, logos, GLB, USDZ). Serve só o que está referenciado e publicado, ou o que é do restaurante do admin logado, como prévia. Com o Vercel Blob (store **privado**), a rota lê com o token do servidor e entrega em fluxo, com `Content-Length`; nenhum endereço do Blob chega ao navegador. |
| `POST /api/uploads` | Emite o token do envio direto ao Vercel Blob. Só para admin do restaurante e só para `temporarios/<slug>/`, com tipo e tamanho fixos pela extensão, validade de 10 min e TTL de 1 dia. Sem `BLOB_READ_WRITE_TOKEN`, responde 404. |
| `POST /api/eventos` | Beacon anônimo das estatísticas (`ver-produto`, `abrir-3d`, `abrir-ar`, `ar-indisponivel`, `ar-falhou`). Só aceita a mesma origem e corpo de até 256 bytes, e devolve sempre 204. |
| `/prova-ar` | Prova funcional: o prato de teste de 28 cm e o abacate demonstrativo lado a lado. |

## Estrutura

| Caminho | O que é |
|---|---|
| `src/proxy.ts` | **Proxy de acesso e 404:**<br>• `/painel/**` e `/plataforma/**` exigem sessão vigente no banco, e cada papel vai para a sua área.<br>• Com senha temporária, só `/painel/trocar-senha` abre.<br>• Em `/<restaurante>/<produto>`, um produto inexistente é reescrito para um 404 real (`features/cardapio/proxy/produto-inexistente.ts`, `models/rota-produto.ts` e `server/repositorios/existencia.ts`), porque com Cache Components um `notFound()` em tempo de pedido ficaria com status 200. |
| `src/server/db/` | **Banco** (`cliente.ts`, `schema.ts`):<br>• Driver: Postgres com `DATABASE_URL`; PGlite local em dev/teste ou com `CARDAPIO_BANCO_LOCAL=1`. Em produção, sem nenhum dos dois, dá erro.<br>• As migrations são aplicadas sob `pg_advisory_lock`.<br>• Tabelas: `restaurantes` (tema jsonb, `publicado`, descrição), `usuarios` (papel `restaurante` ou `plataforma`, `troca_obrigatoria`), `membros`, `sessoes`, `tentativas_login`, `categorias`, `produtos` e `modelos_3d`. |
| `drizzle/` | Migrations:<br>• `0000`: base.<br>• `0001`: descrição do restaurante.<br>• `0002`: limite de tentativas de login.<br>• `0003`: papel `plataforma` e troca obrigatória de senha.<br>• `0004_validade_senha_temporaria.sql`: adiciona `usuarios.senha_temporaria_expira_em` e dá às contas provisórias existentes 72 h a partir da migração.<br>• `0005_estatisticas_diarias.sql`: contadores agregados por restaurante, prato, dia (horário de Brasília) e tipo de evento.<br>• `0006_alergenos_dietas.sql`: listas `dietas` e `alergenos` (enums) em `produtos`. |
| `src/server/auth/` | **Autenticação:**<br>• Sessão: token aleatório em cookie `HttpOnly`/`SameSite=Lax` (`Secure` em produção), com só o hash no banco; dura 7 dias, limitada pela validade da credencial nas contas provisórias.<br>• Senha com hash; destino por papel (`destino.ts`).<br>• `exigirAdminDe(slug)` para as ações do painel.<br>• A validade da senha provisória é conferida no login, na leitura da sessão e na troca. A troca é exclusiva do papel `restaurante` e revoga as sessões anteriores (`sessao.ts`, `senha-temporaria.ts`).<br>• **Limite de login** (`limite-login.ts`): 5 por e-mail e 30 por IP em 15 min, reservados antes de conferir a senha. E-mail e IP ficam com hash. O IP vem só de `LOGIN_IP_HEADER`; sem ele, todos dividem o contador "desconhecido". |
| `src/server/repositorios/` | **Repositórios:**<br>• `cardapio.ts`: leitura pública com `use cache` + `cacheTag("restaurantes" \| "restaurante:<slug>")`.<br>• `painel.ts`: CRUD com `updateTag`, produto com arquivos, modelo, AR e confirmação no aparelho.<br>• `plataforma.ts`: exige o papel `plataforma` e valida ID e estado de publicação. Limita convites em `tentativas_login` a 5 tentativas por operador por minuto, incluindo as reemissões e recusas no banco. A reemissão substitui a senha, renova as 72 h e revoga as sessões na mesma transação. Contas que já ativaram a própria senha ficam fora da reemissão.<br>• `existencia.ts`: consulta sem cache, para o Proxy. |
| `src/server/armazenamento/` | **Arquivos:**<br>• `local.ts`: escolhe o provedor (Vercel Blob quando existe `BLOB_READ_WRITE_TOKEN`, disco no resto) e define o adaptador de disco em `.dados/arquivos`, com chave `<restauranteId>/<produtoId>/<sha256>.<ext>`.<br>• `blob.ts`: adaptador do Vercel Blob **privado** (`put`/`get` com `access: "private"`); `abrir` entrega o arquivo em fluxo (`fluxo.ts`).<br>• `temporarios.ts`: baixa os envios diretos de `temporarios/<slug>/`, só do próprio restaurante e com o limite de tamanho, e apaga os já usados.<br>• `imagem.ts`: sharp, até 5 MB, 2048 px, saída WebP.<br>• `publicacao.ts`: decide o que `/arquivos` pode servir.<br>• `url-modelo.ts`: resolve tanto o caminho estático da semente (`/modelos/<slug>/…`, só da pasta do próprio restaurante) quanto a chave de upload. |
| `src/server/modelos/validar-upload.ts` | Revalida no servidor o GLB enviado (medidas × arquivo) e o USDZ (ZIP sem compressão, até 1.024 entradas e 15 MB). |
| `src/features/cardapio/` | **Cardápio público:**<br>• Models: restaurante, tema e **`tema-contraste.ts`**; `alimentacao.ts` com as listas de dietas e alergênicos (DECISÃO: "sem lactose" não exclui "contém leite") (deriva as variáveis `--marca-*` de 4 cores, com contraste garantido); produto, preço, link de avaliação e rota de produto.<br>• Service sobre os repositórios.<br>• View-models: busca, filtro, categoria ativa (`use-categoria-ativa.ts`) e metadados (404 com o título "Página não encontrada — Cardápio 3D").<br>• Views: cabeçalho, diálogo do QR (`qr-avaliacao.tsx`), card, busca sem resultado e esqueletos. |
| `src/features/visualizador-3d/` | **Visualizador 3D e AR** (`Visualizador3D`):<br>• A capa vem primeiro e o GLB só baixa no toque, com progresso no palco.<br>• "Ver na minha mesa" (`use-ver-na-mesa.ts`) abre a folha "Como funciona" na primeira vez e a câmera sempre num toque.<br>• Avisos de AR indisponível, de falha e de erro de carga.<br>• Foco: quando o botão tocado some, o foco vai para o palco.<br>• No model-viewer: `ar-scale="fixed"`, `ar-placement="floor"`.<br>• `use-antecipar-glb.ts` (onda 5) baixa o GLB por antecipação quando há intenção no botão, com espera para descartar rolagem. Respeita a economia de dados; o card e a página parada não baixam nada. |
| `src/features/admin/` | **Painel:**<br>• Server actions (`services/acoes-*.ts`) e store do painel.<br>• `situacao-produto.ts`: "Testado no celular", "Falta testar no celular", "Revise a escala", "Arquivo com problema", "Falta o modelo" ou "Só com foto".<br>• Telas: entrar, trocar senha, barra lateral, produtos em 4 etapas, categorias, aparência (prévia e aviso de contraste) e diálogo de confirmação. |
| `src/features/admin-modelo-3d/` | **Etapa 3:** envio e leitura do GLB no navegador, tabela cadastro × arquivo, USDZ opcional, prévia 3D e AR bloqueado sem escala conferida. **Etapa 4:** QR da página do produto e passos para comparar o modelo com o prato físico. Em 390 px, as duas etapas usam uma coluna, com tabela, nomes de arquivos e botões adaptados à largura disponível. |
| `src/features/plataforma/` | Tela, ações e convite (`use-convite.ts`). O formulário orienta a reenviar para o mesmo e-mail para reemitir a senha e anuncia o resultado da operação. |
| `src/features/qr-mesas/` | **QR das mesas:**<br>• Origem pública definida por `NEXT_PUBLIC_SITE_URL` válida (HTTP ou HTTPS). Sem ela, a produção monta HTTPS com o `Host` validado e ignora `X-Forwarded-Host` e `X-Forwarded-Proto`. Fora de produção, aceita os cabeçalhos do proxy local. Host inválido no fallback resulta em `http://localhost:3000`.<br>• Gera o QR no servidor (correção "M"), monta os cartões de 1, 2 ou 4 por folha e aplica estilos `print:`. |
| `src/features/modelos-3d/models/` | Medição, conferência por eixo (tolerância de 2%), escala uniforme, base em Y = 0, validação do arquivo e prato procedural. |
| `scripts/navegador/fumaca.mjs` | **Teste de fumaça no navegador, sob demanda** (`npm run test:navegador`). Fica fora do `npm test` e não sobe servidor: roda no Chrome instalado (`playwright-core`) contra um `next start` em `CARDAPIO_URL_TESTE`. São 7 casos: cards, Destaque no painel e navegação de novo (o #412, só com credenciais ou no servidor local), `?lang=en`, QR da mesa (com o segredo, ou como teste de segurança no site hospedado), imagens de compartilhamento, acesso sem sessão e login errado, e `/api/saude`. Sem credenciais, contra o site hospedado, é somente leitura. Como rodar: `docs/VALIDACAO.md`. |
| `scripts/modelos/`, `scripts/db/` | **Scripts:**<br>• `npm run modelos:*`.<br>• `npm run db:gerar`, `db:migrar` e `db:semear`. A semente é só local: recusa rodar com `DATABASE_URL` ou em produção.<br>• `db:vitrine`: restaurantes e pratos de demonstração em qualquer banco, sem criar contas.<br>• `db:criar-plataforma -- <email>`: primeira conta da plataforma; a senha é gerada e mostrada uma vez.<br>• Todos leem os `.env*` como o Next. |
| `src/features/estatisticas/` | **Estatísticas (onda 6):**<br>• Eventos anônimos enviados por `sendBeacon` (`enviar-evento.ts`, `use-eventos-produto.ts`, `evento-de-vista.tsx`).<br>• `models/evento.ts` valida o evento e calcula o dia no horário de Brasília.<br>• Tela "Estatísticas" do painel; pratos sem uso aparecem com zero.<br>• Repositório `server/repositorios/estatisticas.ts` com upsert e teto diário de 2.000 por prato e tipo (DECISÃO). |
| `src/shared/config/seguranca.ts` | Cabeçalhos aplicados pelo `next.config.ts`: CSP (sem `eval`, `wasm-unsafe-eval` para o 3D), HSTS, `X-Frame-Options: DENY`, `Permissions-Policy` (câmera e `xr-spatial-tracking` só em `self`). |
| `src/shared/types/modelo-3d.ts` | Contrato `Modelo3D`, `DimensoesFisicas`, `ValidacaoEscala`, `OrigemModelo`. |
| `public/modelos/<restaurante>/` | GLB, capas, logo e fotos da semente, por restaurante. |
| `docs/design/`, `docs/validacao/` | Protótipo e referências do design; material dos testes no navegador. |

## Dados de demonstração (banco local)

`npm run db:semear` grava 3 restaurantes publicados:

- `demo`, com os modelos do prato de teste e do abacate;
- `bistro-aurora`, tema escuro e sem link de avaliação;
- `cantina-da-praca`, com o próprio prato de teste.

Cada restaurante tem um admin `admin@<slug>.test`. O usuário da plataforma é `plataforma@cardapio.test`. As senhas de desenvolvimento estão em `scripts/db/`.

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
6. **Onda 6** (estatísticas, mesa + chamar garçom, alergênicos e dietas), em andamento. Já em `develop`:
   - **Estatísticas** (`feat/estatisticas` e `fix/estatisticas-ajustes`): eventos anônimos agregados por dia, tela no painel e migration `0005`.
   - **Produção** (`feat/producao`):
     - Vercel Blob com envio direto (`/api/uploads`, `temporarios/`, TTL de 1 dia).
     - Store privado (`fix/blob-privado`, `06bfc94`): tudo é entregue em fluxo pela rota `/arquivos`.
     - `db:vitrine` e `db:criar-plataforma`.
     - `main` = `develop` publicada na Vercel (passo a passo em [`DEPLOY.md`](./DEPLOY.md)).
   - **Alergênicos e dietas** (`feat/alergenos-dietas`, migration `0006`):
     - Dietas: vegano, vegetariano, sem glúten, sem lactose.
     - Alergênicos: glúten, leite, ovo, amendoim, castanhas, soja, peixe e crustáceos.
     - Caixas em "Foto e dados" no cadastro, validadas no servidor.
     - Selos no card (até 2 + "+N").
     - Seção "Dietas e alergênicos" no produto, com o aviso "Em caso de alergia, confirme com a equipe".
     - Filtro `?dieta=`, que combina com a busca e com "Em 3D".
   - **Ainda não integrada:** `feat/mesa-garcom`. Em andamento: `fix/limpeza-arquivos` (remoção dos arquivos do Blob).
7. Próximos passos:
   - Terminar a onda 6.
   - Teste físico de AR em HTTPS (a Vercel já dá o HTTPS).
   - Conferência visual das animações no navegador.

## Pontos de atenção

1. **AR:** o teste exige HTTPS e um endereço que o celular alcance (o Scene Viewer baixa o GLB pela URL). Câmera, ancoragem e escala real **não estão validadas**: só houve testes automatizados e no navegador de desktop.
2. **iPhone:** sem `ios-src`, o model-viewer gera o USDZ a partir do GLB. A equivalência de escala só vale depois do teste no Quick Look.
3. **Build:**
   - O build consulta o banco em `generateStaticParams`. Aplique a semente (local) ou o catálogo (produção) antes.
   - Com Cache Components, uma lista vazia é erro de build. Por isso entra o slug `-`, que nunca é válido e responde 404: no layout, quando não há restaurante publicado; na página do produto, quando o restaurante publicado ainda não tem produtos.
4. **Arquivos enviados:** vão para o Vercel Blob quando há `BLOB_READ_WRITE_TOKEN` (produção) e para `.dados/arquivos` no computador.
   - O store é **privado**, e a CSP só libera `https://vercel.com/api/blob` (envio).
   - **A confirmar em produção:** a resposta das funções da Vercel tem limite de 4,5 MB. Falta conferir se um GLB acima disso carrega entregue em fluxo.
   - Arquivos de produto excluído ou trocado ainda não são apagados (`docs/seguranca`, item 12; `fix/limpeza-arquivos`).
5. **Origem e proxy em produção:** configure `NEXT_PUBLIC_SITE_URL` com o domínio público definitivo para os QRs impressos. Se usar o fallback, o proxy deve aceitar apenas o `Host` público esperado. O proxy também precisa sobrescrever `X-Forwarded-Host` (server actions) e o cabeçalho de `LOGIN_IP_HEADER`. Sem o cabeçalho de IP configurado, o limite por IP vira um contador compartilhado (`docs/seguranca`, item 10).
6. **Decisões provisórias** (`// DECISÃO:` no código):
   - Arquivos 3D: tolerância de 2%; limites de 15 MB e 2048 px; sem Draco, meshopt nem KTX2.
   - Login: janela e bloqueio de 15 min.
   - Selo "Disponível em 3D" pelo modelo utilizável.
   - Categoria ativa a 140 px do topo.
   - Restaurante novo nasce em preparação; senha temporária mostrada uma única vez.
   - Estatísticas: teto diário de 2.000 por prato e tipo, sem identificar visitantes.
   - Envio direto: o arquivo só é conferido quando o cadastro é salvo (sem `onUploadCompleted`).
7. **Vulnerabilidades e garantias do back-end:** na branch `docs/seguranca` (`SEGURANCA.md`), que nunca é mergeada na `develop`.
