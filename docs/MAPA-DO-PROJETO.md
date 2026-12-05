# Mapa do projeto — Cardápio 3D

_Última atualização: 05/12/2026. Onda 4 integrada em `teste/integracao` (`562d08d`), com ajustes do editor 3D para 390 px, segurança e reemissão de convites, acessibilidade e acabamento das páginas públicas._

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
- Vitest + Testing Library (jsdom): 364 testes na integração `562d08d`.

## Rotas

| Rota | O que mostra |
|---|---|
| `/` | Lista de restaurantes **publicados**, com cartões, logos e cores de cada marca, foco visível e mensagem quando a lista está vazia. |
| `/[restaurante]` | **Cardápio:**<br>• Cabeçalho fixo de 64 px com logo, nome em até 2 linhas e o botão "★ Avalie no Google" (QR de 48 px), que abre um **diálogo** com o QR grande, um texto e "Abrir avaliação no Google".<br>• Busca em pílula; barra presa com o chip "Em 3D" e chips de categoria de 44 px, com a categoria visível marcada (`aria-current`).<br>• Card de 120 px com foto, nome, descrição de 1 linha, preço e o selo "Disponível em 3D"; estado vazio "Nenhum prato com “…”".<br>• Restaurante inexistente, não publicado ou slug reservado → 404. |
| `/[restaurante]/[produto]` | **Produto:**<br>• Foto, preço e descrição; palco 3D com "Girar em 3D", progresso no palco e dica de gesto.<br>• Medidas reais e situação da escala.<br>• Barra fixa "Ver na minha mesa" e a folha "Como funciona" na primeira vez; aviso "Este aparelho não abre a câmera em 3D" sem AR.<br>• Produto inexistente ou de outro restaurante → **404 de verdade**, pelo Proxy. |
| `/painel/entrar` | Login do restaurante e da plataforma (sessão no banco, com limite de tentativas). |
| `/painel/trocar-senha` | Troca obrigatória no primeiro acesso do administrador de restaurante, enquanto a senha provisória estiver vigente. A sessão provisória libera apenas o fluxo de troca. |
| `/painel` | **Painel do restaurante da sessão.**<br>• Barra lateral: Produtos, Categorias, Aparência do cardápio, Ver cardápio público, QR das mesas e Sair.<br>• Lista de produtos com a situação de cada um.<br>• Cadastro em 4 etapas: Foto e dados, Medidas do prato, Modelo 3D, Testar no celular.<br>• Diálogo de confirmação antes de excluir.<br>• Tudo gravado por server actions. |
| `/painel/qr-mesas` | Página imprimível com o QR do cardápio do restaurante, link "Ver cardápio público", 1, 2 ou 4 cópias por folha (`?copias=`) e "Imprimir". |
| `/plataforma` | **Operação da plataforma** (papel `plataforma`):<br>• Criar restaurante em preparação, publicar e despublicar o cardápio.<br>• Convidar administrador. A senha provisória é exibida uma vez por emissão e vale por 72 h.<br>• Reenviar o convite para o mesmo e-mail no mesmo restaurante gera outra senha enquanto a conta ainda exige a troca. |
| `/arquivos/[...chave]` | Arquivos enviados pelo painel (fotos, logos, GLB, USDZ). Serve só o que está referenciado e publicado, ou o que é do restaurante do admin logado, como prévia. |
| `/prova-ar` | Prova funcional: o prato de teste de 28 cm e o abacate demonstrativo lado a lado. |

## Estrutura

| Caminho | O que é |
|---|---|
| `src/proxy.ts` | **Proxy de acesso e 404:**<br>• `/painel/**` e `/plataforma/**` exigem sessão vigente no banco, e cada papel vai para a sua área.<br>• Com senha temporária, só `/painel/trocar-senha` abre.<br>• Em `/<restaurante>/<produto>`, um produto inexistente é reescrito para um 404 real (`features/cardapio/proxy/produto-inexistente.ts`, `models/rota-produto.ts` e `server/repositorios/existencia.ts`), porque com Cache Components um `notFound()` em tempo de pedido ficaria com status 200. |
| `src/server/db/` | **Banco** (`cliente.ts`, `schema.ts`):<br>• Driver: Postgres com `DATABASE_URL`; PGlite local em dev/teste ou com `CARDAPIO_BANCO_LOCAL=1`. Em produção, sem nenhum dos dois, dá erro.<br>• As migrations são aplicadas sob `pg_advisory_lock`.<br>• Tabelas: `restaurantes` (tema jsonb, `publicado`, descrição), `usuarios` (papel `restaurante` ou `plataforma`, `troca_obrigatoria`), `membros`, `sessoes`, `tentativas_login`, `categorias`, `produtos` e `modelos_3d`. |
| `drizzle/` | Migrations:<br>• `0000`: base.<br>• `0001`: descrição do restaurante.<br>• `0002`: limite de tentativas de login.<br>• `0003`: papel `plataforma` e troca obrigatória de senha.<br>• `0004_validade_senha_temporaria.sql`: adiciona `usuarios.senha_temporaria_expira_em` e dá às contas provisórias existentes 72 h a partir da migração. |
| `src/server/auth/` | **Autenticação:**<br>• Sessão: token aleatório em cookie `HttpOnly`/`SameSite=Lax` (`Secure` em produção), com só o hash no banco; dura 7 dias, limitada pela validade da credencial nas contas provisórias.<br>• Senha com hash; destino por papel (`destino.ts`).<br>• `exigirAdminDe(slug)` para as ações do painel.<br>• A validade da senha provisória é conferida no login, na leitura da sessão e na troca. A troca é exclusiva do papel `restaurante` e revoga as sessões anteriores (`sessao.ts`, `senha-temporaria.ts`).<br>• **Limite de login** (`limite-login.ts`): 5 por e-mail e 30 por IP em 15 min, reservados antes de conferir a senha. E-mail e IP ficam com hash. O IP vem só de `LOGIN_IP_HEADER`; sem ele, todos dividem o contador "desconhecido". |
| `src/server/repositorios/` | **Repositórios:**<br>• `cardapio.ts`: leitura pública com `use cache` + `cacheTag("restaurantes" \| "restaurante:<slug>")`.<br>• `painel.ts`: CRUD com `updateTag`, produto com arquivos, modelo, AR e confirmação no aparelho.<br>• `plataforma.ts`: exige o papel `plataforma` e valida ID e estado de publicação. Limita convites em `tentativas_login` a 5 tentativas por operador por minuto, incluindo as reemissões e recusas no banco. A reemissão substitui a senha, renova as 72 h e revoga as sessões na mesma transação. Contas que já ativaram a própria senha ficam fora da reemissão.<br>• `existencia.ts`: consulta sem cache, para o Proxy. |
| `src/server/armazenamento/` | **Arquivos:**<br>• `local.ts`: adaptador local em `.dados/arquivos`, com chave `<restauranteId>/<produtoId>/<sha256>.<ext>`.<br>• `imagem.ts`: sharp, até 5 MB, 2048 px, saída WebP.<br>• `publicacao.ts`: decide o que `/arquivos` pode servir.<br>• `url-modelo.ts`: resolve tanto o caminho estático da semente (`/modelos/<slug>/…`, só da pasta do próprio restaurante) quanto a chave de upload. |
| `src/server/modelos/validar-upload.ts` | Revalida no servidor o GLB enviado (medidas × arquivo) e o USDZ (ZIP sem compressão, até 1.024 entradas e 15 MB). |
| `src/features/cardapio/` | **Cardápio público:**<br>• Models: restaurante, tema e **`tema-contraste.ts`** (deriva as variáveis `--marca-*` de 4 cores, com contraste garantido); produto, preço, link de avaliação e rota de produto.<br>• Service sobre os repositórios.<br>• View-models: busca, filtro, categoria ativa (`use-categoria-ativa.ts`) e metadados (404 com o título "Página não encontrada — Cardápio 3D").<br>• Views: cabeçalho, diálogo do QR (`qr-avaliacao.tsx`), card, busca sem resultado e esqueletos. |
| `src/features/visualizador-3d/` | **Visualizador 3D e AR** (`Visualizador3D`):<br>• A capa vem primeiro e o GLB só baixa no toque, com progresso no palco.<br>• "Ver na minha mesa" (`use-ver-na-mesa.ts`) abre a folha "Como funciona" na primeira vez e a câmera sempre num toque.<br>• Avisos de AR indisponível, de falha e de erro de carga.<br>• Foco: quando o botão tocado some, o foco vai para o palco.<br>• No model-viewer: `ar-scale="fixed"`, `ar-placement="floor"`. |
| `src/features/admin/` | **Painel:**<br>• Server actions (`services/acoes-*.ts`) e store do painel.<br>• `situacao-produto.ts`: "Testado no celular", "Falta testar no celular", "Revise a escala", "Arquivo com problema", "Falta o modelo" ou "Só com foto".<br>• Telas: entrar, trocar senha, barra lateral, produtos em 4 etapas, categorias, aparência (prévia e aviso de contraste) e diálogo de confirmação. |
| `src/features/admin-modelo-3d/` | **Etapa 3:** envio e leitura do GLB no navegador, tabela cadastro × arquivo, USDZ opcional, prévia 3D e AR bloqueado sem escala conferida. **Etapa 4:** QR da página do produto e passos para comparar o modelo com o prato físico. Em 390 px, as duas etapas usam uma coluna, com tabela, nomes de arquivos e botões adaptados à largura disponível. |
| `src/features/plataforma/` | Tela, ações e convite (`use-convite.ts`). O formulário orienta a reenviar para o mesmo e-mail para reemitir a senha e anuncia o resultado da operação. |
| `src/features/qr-mesas/` | **QR das mesas:**<br>• Origem pública definida por `NEXT_PUBLIC_SITE_URL` válida (HTTP ou HTTPS). Sem ela, a produção monta HTTPS com o `Host` validado e ignora `X-Forwarded-Host` e `X-Forwarded-Proto`. Fora de produção, aceita os cabeçalhos do proxy local. Host inválido no fallback resulta em `http://localhost:3000`.<br>• Gera o QR no servidor (correção "M"), monta os cartões de 1, 2 ou 4 por folha e aplica estilos `print:`. |
| `src/features/modelos-3d/models/` | Medição, conferência por eixo (tolerância de 2%), escala uniforme, base em Y = 0, validação do arquivo e prato procedural. |
| `scripts/modelos/`, `scripts/db/` | `npm run modelos:*` e `npm run db:gerar`, `db:migrar` e `db:semear`. A semente é só local: recusa rodar com `DATABASE_URL` ou em produção. |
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
5. Próximos passos:
   - Armazenamento de produção (S3, R2 ou Blob), que depende da hospedagem.
   - Teste físico de AR em HTTPS.

## Pontos de atenção

1. **AR:** o teste exige HTTPS e um endereço que o celular alcance (o Scene Viewer baixa o GLB pela URL). Câmera, ancoragem e escala real **não estão validadas**: só houve testes automatizados e no navegador de desktop.
2. **iPhone:** sem `ios-src`, o model-viewer gera o USDZ a partir do GLB. A equivalência de escala só vale depois do teste no Quick Look.
3. **Build:**
   - O build consulta o banco em `generateStaticParams`. Aplique a semente (local) ou o catálogo (produção) antes.
   - Com Cache Components, uma lista vazia é erro de build. Por isso entra o slug `-`, que nunca é válido e responde 404: no layout, quando não há restaurante publicado; na página do produto, quando o restaurante publicado ainda não tem produtos.
4. **Arquivos enviados:** ficam no armazenamento local (`.dados/arquivos`). Em produção, isso precisa de um armazenamento persistente (backlog 8).
5. **Origem e proxy em produção:** configure `NEXT_PUBLIC_SITE_URL` com o domínio público definitivo para os QRs impressos. Se usar o fallback, o proxy deve aceitar apenas o `Host` público esperado. O proxy também precisa sobrescrever `X-Forwarded-Host` (server actions) e o cabeçalho de `LOGIN_IP_HEADER`. Sem o cabeçalho de IP configurado, o limite por IP vira um contador compartilhado (`docs/seguranca`, item 10).
6. **Decisões provisórias** (`// DECISÃO:` no código):
   - Arquivos 3D: tolerância de 2%; limites de 15 MB e 2048 px; sem Draco, meshopt nem KTX2.
   - Login: janela e bloqueio de 15 min.
   - Selo "Disponível em 3D" pelo modelo utilizável.
   - Categoria ativa a 140 px do topo.
   - Restaurante novo nasce em preparação; senha temporária mostrada uma única vez.
7. **Vulnerabilidades e garantias do back-end:** na branch `docs/seguranca` (`SEGURANCA.md`), que nunca é mergeada na `develop`.
