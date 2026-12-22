# Segurança — o que o back-end precisa garantir

> Branch `docs/seguranca`: **nunca é mergeada na `develop`**. Serve de entrada para quem fizer o back-end (API, armazenamento e autenticação).
> O front-end hoje é todo mocado. Tudo que o navegador valida pode ser burlado, então o servidor precisa repetir cada validação.
> Quando o front resolver um item, ele é marcado como ✅ com a branch/commit.

Severidade: 🔴 alta · 🟠 média · 🟡 baixa.

## 1. 🔴 Isolamento entre restaurantes (multi-tenant)

- **Onde:** todas as rotas do painel e da API (categorias, produtos, identidade, arquivos 3D).
- **Risco:** o admin do restaurante A lê ou altera dados do B trocando o slug/ID na requisição (IDOR).
- **Back-end deve:**
  - Tirar o restaurante da **sessão**, nunca do corpo ou da URL.
  - Checar a permissão em toda leitura e escrita.
  - Filtrar todas as queries pelo restaurante da sessão.
- **Como testar:** logado como admin do `demo`, chame a API de produto do `bistro-aurora`. Deve dar 403/404.
- **Front:** o mock já recusa outro restaurante (`podeGerenciar`), mas isso é só UX.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** `exigirAdminDe` a partir da sessão + tabela `membros`; FKs compostas impedem ligar categoria/produto de outro restaurante; testes provam que o admin A não lê nem escreve em B. O painel passa a usar isso em `feat/painel-backend`.

## 2. 🔴 Upload de modelos 3D (GLB e USDZ)

- **Onde:** envio de arquivos no painel (ESCOPO item 5).
- **Riscos:**
  - arquivo falso com extensão `.glb`;
  - arquivo gigante;
  - USDZ (ZIP) com "zip bomb" ou caminhos `../`;
  - GLB apontando para URIs externas.
- **Back-end deve:**
  - Conferir a assinatura real: `glTF` versão 2 para GLB, ZIP para USDZ.
  - Limitar o tamanho: 15 MB para GLB (o mesmo do front) e um limite para USDZ e para o total descompactado.
  - Reprocessar e medir o GLB no servidor (`@gltf-transform`, igual aos scripts `modelos:*`).
  - Recusar recursos externos (só buffers embutidos).
  - Gerar o nome do arquivo no servidor.
  - Nunca servir o arquivo com o nome que o usuário enviou.
- **Como testar:**
  - Renomeie um `.exe` para `.glb` e envie.
  - Envie um GLB de 50 MB.
  - Envie um USDZ com `../../x` dentro.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** `validar-upload.ts`: assinatura glTF 2 / ZIP, 15 MB, sem URIs externas, sem Draco/meshopt/KTX2, USDZ sem compressão; medição no servidor. ✅ USDZ (`fix/seguranca-backend` 68492a6): até 1.024 entradas, 15 MB por arquivo e no total descompactado, sem caminhos absolutos/../ e sem compressão.

## 3. 🔴 Armazenamento separado por restaurante

- **Back-end deve:**
  - Guardar em um prefixo por restaurante (`<restauranteId>/<produtoId>/<hash>.glb`), definido pelo servidor.
  - Permitir escrita só para os admins daquele restaurante.
  - Deixar a leitura pública só de arquivos **publicados**.
  - Ao trocar um modelo, invalidar ou versionar o arquivo antigo (nome com hash) para o cache não servir o antigo.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** chave `<restauranteId>/<produtoId>/<hash>` gerada no servidor, rota `/arquivos/[...chave]` com Content-Type e cache longo. Adaptador local; o de produção (S3/R2/Blob) depende da hospedagem.

## 4. 🟠 AR só com modelo utilizável

- **Back-end deve:**
  - Recusar `arHabilitado = true` sem GLB válido ou com `validacaoEscala = "reprovada"` (ESCOPO item 5: "não habilitar AR publicamente para um produto sem modelo utilizável").
  - Gravar `validacaoEscala` a partir da medição do servidor.
  - Aceitar "validada-aparelho" só por ação explícita de um admin, registrando quem e quando.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** AR recusado sem GLB válido ou com escala reprovada; "validada-aparelho" só por ação explícita, gravando quem e quando.

## 5. 🔴 Autenticação do painel

- **Back-end deve:**
  - Senhas com hash forte (argon2/bcrypt).
  - Limite de tentativas no login.
  - Sessão em cookie `HttpOnly`, `Secure` e `SameSite=Lax`, com expiração.
  - Proteção CSRF nas mutações.
  - Logout que invalida a sessão no servidor.
- **Front:** o login de hoje é mock, com usuários fixos no código. **Remova-o** ao integrar.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** senha scrypt + `timingSafeEqual`, sessão no banco (só o hash do token), cookie HttpOnly/SameSite=Lax/Secure em produção, limite de tentativas **no banco** por e-mail (5) e IP (30) em 15 min com bloqueio (`fix/seguranca-backend` dbb87e3; em produção configure `LOGIN_IP_HEADER` com o cabeçalho do proxy confiável); CSRF: server actions do Next 16 só aceitam POST com Origin igual ao Host (documentado no README), `/arquivos` só tem GET; login mock removido (`feat/painel-backend` 33bdf14).

## 6. 🟠 Link de avaliação do Google (QR Code)

- **Risco:** um admin, ou alguém com a conta dele, troca o link por uma página de phishing, e o QR leva os clientes até ela.
- **Back-end deve:**
  - Aceitar só `https:`.
  - De preferência, aceitar só domínios do Google (`g.page`, `search.google.com`, `www.google.com/maps`, `maps.app.goo.gl`).
  - Registrar quem alterou.
- **Front:** já recusa o que não for `https:`.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** só `https:` e domínios do Google, validado no servidor.

## 7. 🟠 Logo e fotos enviados (SVG)

- **Risco:** um SVG pode conter script (XSS).
- **Back-end deve:**
  - Aceitar PNG, JPEG e WebP, ou SVG sanitizado.
  - Servir com o `Content-Type` correto e `Content-Disposition` adequado.
  - Nunca inserir o SVG do usuário inline na página.

## 8. 🟡 Entrega dos arquivos 3D

- **Back-end deve:**
  - Servir GLB como `model/gltf-binary` e USDZ como `model/vnd.usdz+zip`.
  - Usar HTTPS sempre: AR e câmera exigem.
  - Configurar CORS se os arquivos ficarem em outro domínio ou CDN, porque o model-viewer baixa por `fetch`.
  - Usar `Cache-Control` longo com nome versionado.

- ✅ **Back-end (`feat/backend-base`, 7fb785e..1b27a37):** GLB `model/gltf-binary`, USDZ `model/vnd.usdz+zip`, cache longo com chave versionada.

## 9. 🟡 Dados públicos do cardápio

- **Back-end deve:**
  - Expor só restaurantes, categorias e produtos publicados.
  - Calcular preço e disponibilidade no servidor.
  - Não colocar dados pessoais no cardápio público (LGPD).

## 10. 🟠 Limite de login por IP sem o cabeçalho do proxy

- **Achado (teste no navegador 2, 05/12):** sem `LOGIN_IP_HEADER`, todo login cai no contador do IP `desconhecido` (30 tentativas a cada 15 min). Em produção, 30 senhas erradas de qualquer pessoa travam o login de **todos** os restaurantes.
- **Como testar:** `next start` sem `LOGIN_IP_HEADER`; errar a senha 30 vezes em contas diferentes; a 31ª tentativa, mesmo com a senha certa de outro restaurante, é recusada.
- **Back-end deve:**
  - Exigir `LOGIN_IP_HEADER` em produção (na Vercel, `x-real-ip`: o `x-forwarded-for` pode trazer vários IPs e cair no contador `desconhecido`; no Cloudflare, `cf-connecting-ip`) e falhar o boot ou registrar alerta se faltar.
  - Sem IP confiável, não aplicar o limite global de IP (manter só o limite por e-mail).

## 11. 🟠 Plataforma, senha provisória e QR das mesas (deploy)

- ✅ **Resolvido no código (`fix/seguranca-plataforma`, 679e3ee..3a66589):** ações da plataforma exigem o papel, ID inválido dá erro controlado, convites limitados (5/min por operador), senha provisória expira em 72 h (migration 0004), sessão só é emitida se a credencial verificada ainda vale, troca revoga todas as sessões, QR das mesas ignora cabeçalhos encaminhados em produção.
- **Deploy deve:**
  - Configurar `NEXT_PUBLIC_SITE_URL` com o domínio definitivo (o QR impresso usa esse endereço).
  - Restringir o cabeçalho `Host` no ingress/CDN aos domínios do produto.
  - Aplicar e conferir a migration 0004 num Postgres de homologação antes da produção.
- ✅ **Reemissão (`fix/reemitir-convite`):** repetir o convite para o mesmo e-mail gera nova senha provisória só se a conta ainda não ativou a senha; renova 72 h, revoga as sessões e conta no limite de convites.

## 12. 🟠 Arquivos no Vercel Blob e envio direto (produção)

Implantado em `feat/producao` (`08a7d8a`) e mudado para **store privado** em `fix/blob-privado` (`06bfc94`), ambos em `develop`/`main`. Arquivos: `src/server/armazenamento/blob.ts`, `fluxo.ts`, `temporarios.ts`, `src/app/api/uploads/route.ts`, `src/features/admin/services/envio-direto.ts` e `src/app/arquivos/[...chave]/route.ts`.

- **Como está:**
  - **Store privado:** `put`/`get` e envio direto com `access: "private"`.
  - Nenhum endereço do Blob chega ao navegador. A rota `/arquivos/...` confere se o arquivo está publicado ou se quem pede é admin do restaurante, lê o Blob com o token do servidor e entrega **em fluxo**. Não há mais o redirecionamento 307.
  - A CSP só libera `https://vercel.com/api/blob` (envio).
  - ✅ O risco de URL vazada (blob público baixável sem conferência) **deixou de existir** com o store privado.
- **Token de envio** (`POST /api/uploads`):
  - Só é emitido para admin logado do restaurante e só para `temporarios/<slug>/<uuid>.<ext>`.
  - Tipo e tamanho ficam fixos pela extensão (15 MB para modelos, 5 MB para imagens), sem sobrescrever, com validade de **10 min**.
  - Pedido de outro site (`Sec-Fetch-Site`) é recusado. Sem `onUploadCompleted`.
- **Temporários:**
  - Ao salvar, o servidor baixa o temporário só pelo caminho do próprio restaurante (nunca por URL vinda do cliente), confere o tamanho e repete a mesma validação de bytes do envio pelo servidor (GLB, USDZ, imagem reencodada pelo sharp).
  - Depois apaga os já usados. O resto expira pelo **TTL de 1 dia**.
- **Riscos que sobram:**
  1. **Nada é apagado de verdade.** A interface `Armazenamento` não tem remoção. Excluir um produto, trocar a foto ou o GLB ou despublicar deixa os arquivos definitivos no Blob para sempre. Com o store privado eles não ficam acessíveis, mas continuam guardados, e o custo só cresce. **Em correção:** `fix/limpeza-arquivos` (Claude REFORÇO).
  2. **Temporários até 1 dia:** um admin pode subir arquivos que nunca salva (até 15 MB cada, sem limite de quantidade) enquanto o token valer. Eles ocupam espaço até o TTL.
  3. **Sem antivírus:** o envio direto passa pela mesma validação estrutural do servidor, mas nenhum arquivo é examinado por antivírus.
  4. **A confirmar em produção:** a resposta das funções da Vercel tem limite de **4,5 MB**, e um GLB pode ter até 15 MB. A entrega em fluxo pela rota `/arquivos` pode não passar desse limite. Teste: publicar um prato com GLB acima de 4,5 MB e abrir "Girar em 3D" no site da Vercel. Se falhar, os modelos grandes precisam de URL assinada de curta duração, emitida só depois da conferência.
- **Como testar:**
  - Remoção: exclua um produto com GLB e, com o token, liste o store (`list`): a chave continua lá.
  - Acesso: copie uma URL `/arquivos/...` de uma prévia não publicada, saia da conta e abra-a. Deve dar 404.
- **Back-end deve:**
  - Remover (`del`) os blobs definitivos ao excluir um produto ou trocar arquivos, ou fazer uma limpeza periódica das chaves sem referência no banco (`fix/limpeza-arquivos`).
  - Limitar envios por admin e por janela de tempo (quantidade e bytes).
  - Confirmar o limite de 4,5 MB com um GLB grande em produção.
  - Opcional: antivírus nos arquivos aceitos.

## 13. 🟡 Estatísticas com contagem inflada

Implantado em `feat/estatisticas` (`develop`). Arquivos: `src/app/api/eventos/route.ts`, `src/server/repositorios/estatisticas.ts` e `src/server/auth/limite-eventos.ts`.

- **Como está:**
  - `POST /api/eventos` é anônimo. Aceita corpo de até 256 bytes, com tipos fixos e só para prato publicado, e responde sempre 204.
  - Cada evento soma 1 num contador por restaurante, prato, dia e tipo, com **teto diário de 2.000** por prato e tipo (DECISÃO).
- ✅ **Mitigado em `fix/estatisticas-abuso` (Claude REFORÇO):**
  - **Limite por IP:** 60 eventos por minuto. O IP vem só do `LOGIN_IP_HEADER` e é guardado como HMAC com sal diário, nunca em claro.
  - **Limite por restaurante publicado:** 600 eventos por minuto. Restaurante inexistente ou oculto não cria contador.
  - Os contadores usam o `tentativas_login` com janela fixa de 1 minuto, como os chamados (item 14).
  - **Mesma resposta:** acima do limite, a resposta continua 204 e o evento não conta, para não ensinar o limite.
  - **Em produção, o `Sec-Fetch-Site` é exigido** (DECISÃO). Sem ele, o evento é descartado em silêncio. Todo navegador atual manda o cabeçalho (Chrome 76+, Firefox 90+, Safari 16.4+), inclusive no `sendBeacon`. Celulares com iOS anterior ao 16.4 deixam de contar, o que só reduz um pouco as estimativas.
- **Risco que sobra:**
  - Um script que forja `Sec-Fetch-Site: same-origin` ainda conta, até 60 por minuto por IP.
  - Sem `LOGIN_IP_HEADER`, vale só o limite do restaurante (600 por minuto). Um único bot pode ocupar essa cota e fazer os eventos reais do minuto deixarem de contar.
  - Com muitos IPs (botnet), os números ainda sobem, até o teto diário por prato e tipo.
- **Como testar:**
  1. Em produção, com `LOGIN_IP_HEADER=x-real-ip`, repita o `curl -X POST <site>/api/eventos -H "content-type: text/plain" -d '{"restaurante":"demo","produto":"abacate-demonstrativo","tipo":"abrir-ar"}'`. Sem `-H "sec-fetch-site: same-origin"`, o painel não muda.
  2. Com esse cabeçalho, o número para de subir depois de 60 envios no mesmo minuto. A resposta é sempre 204.
- **Back-end deve:**
  - Configurar `LOGIN_IP_HEADER` em produção.
  - Opcionalmente, exigir um token curto emitido com a página do produto e descartar bots conhecidos.
  - Mostrar no painel que os números são **estimativas**.

## 14. 🟡 Chamados de mesa ("Chamar garçom")

Implantado em `feat/mesa-garcom`, protegido em `fix/chamados-abuso` e com rotação por restaurante em `fix/segredo-qr-por-restaurante` (Claude REFORÇO). Arquivos: `src/server/auth/token-mesa.ts`, `src/server/auth/limite-chamados.ts`, `src/server/repositorios/chamados.ts` e `src/app/painel/qr-mesas/page.tsx`.

- **Como está:**
  - O QR de cada mesa leva `?mesa=N&t=<token>`. O token é um HMAC-SHA256 de `mesa:v2:<slug>:<versão>:<mesa>` com `CARDAPIO_SEGREDO_QR` (mínimo de 32 caracteres), cortado em 128 bits e conferido em tempo constante.
  - A **versão** é a dos QRs do restaurante (`restaurantes.versao_qr`, começa em 1; migration 0010). Os tokens v1, sem a versão, deixaram de valer (DECISÃO: nenhum QR tinha sido impresso em produção).
  - Sem token válido, o servidor recusa a mesa e o botão **Chamar garçom** não aparece. Os links antigos, só com `?mesa=N`, deixam de chamar (DECISÃO).
  - Como a versão vem do banco, só o **formato** do token é conferido antes de ler o restaurante; a assinatura é conferida depois. A consulta pública da mesa (`consultarMesa`) responde o mesmo `false` para restaurante inexistente, oculto, sem chamados ou token errado, sem revelar o motivo. Um token errado continua sem gastar o limite do restaurante.
  - Na produção real, sem o segredo, os chamados ficam desligados e `/painel/qr-mesas` avisa. Em dev e na demonstração local, vale um segredo de desenvolvimento, com aviso no console.
  - **Limites com janela de 1 minuto:** 30 chamados por restaurante e 6 por IP, este com HMAC de sal diário. Cada mesa ainda espera 1 minuto entre chamados. Token inválido não gasta o limite do restaurante.
  - ✅ **Teto por mesa** (`fix/seguranca-onda-7` 9364577): 3 tentativas por minuto por mesa, conferidas antes do contador do restaurante. Antes, uma pessoa com o QR de **uma** mesa, trocando de IP, gastava sozinha as 30 do restaurante e travava os chamados do salão inteiro.
  - ✅ **IPv6 por rede /64** (mesmo commit): os limites públicos (chamados, eventos e `/api/saude`) contam IPv6 pela /64. Uma casa ou um celular recebe uma /64 inteira, e trocar o fim do endereço furava o limite por IP. O IPv4 continua pelo endereço inteiro.
  - ✅ As Server Actions públicas de chamado recusam `slug` que não seja texto no formato dos endereços (até 80 caracteres), antes de chegar ao banco.
- **Riscos que sobram:**
  - **O token é fixo por mesa e versão.** Quem fotografou o QR (ou guardou o link) consegue chamar daquela mesa de fora do restaurante até a próxima rotação. O intervalo de 1 minuto por mesa e os limites seguram o volume, mas a equipe pode receber chamados falsos.
  - ✅ **Rotação por restaurante:** em `/painel/qr-mesas`, **Gerar novos QRs** (com confirmação em tom de perigo) soma 1 à versão do restaurante da sessão. Os cartões impressos dele param de chamar; os dos outros restaurantes seguem valendo. Depois é preciso reimprimir os cartões daquele restaurante.
  - Trocar `CARDAPIO_SEGREDO_QR` continua invalidando **todos** os QRs de **todos** os restaurantes; fica para o caso de o segredo vazar.
  - Não há rotação **por mesa**: um cartão perdido obriga a trocar os de todas as mesas do restaurante.
  - Qualquer admin do restaurante pode gerar novos QRs. Um admin mal-intencionado, ou um clique por engano, desliga o garçom de todas as mesas até a reimpressão. A confirmação avisa disso, mas a ação não fica registrada.
  - **Contadores no `tentativas_login`,** a mesma tabela do limite de login. Um volume grande de chamados ou eventos aumenta essa tabela; os vencidos são apagados em lotes de 128 a cada reserva.
  - Sem `LOGIN_IP_HEADER`, valem só os limites da mesa e do restaurante. Com o teto por mesa, para ocupar a cota do restaurante é preciso ter os QRs de pelo menos 10 mesas.
  - Quem tem uma faixa maior que uma /64 (ex.: um provedor de nuvem) ainda troca de origem à vontade; o teto por mesa é o que segura esse caso.
  - Com um token válido, a consulta pública revela se os chamados da mesa estão ligados. Isso é aceitável, porque o token já prova que a pessoa viu o cartão.
- **Como testar:**
  1. Abra `/<restaurante>?mesa=3` sem `t`, ou com o `t` de outra mesa: aparece "Mesa 3", mas não o botão.
  2. Com o link do cartão, chame o garçom 7 vezes em mesas diferentes no mesmo minuto, a partir do mesmo IP (com `LOGIN_IP_HEADER`): a 7ª vira "Aguarde". Com IPv6, repita trocando só o fim do endereço (mesma /64): o resultado é o mesmo.
  4. Com o link de uma mesa só, tente 4 chamados no mesmo minuto de IPs diferentes: o 4º vira "Aguarde", e as outras mesas continuam chamando.
  3. Em `/painel/qr-mesas`, use **Gerar novos QRs**. O link antigo da mesa 3 passa a mostrar "Mesa 3" sem o botão, e o link novo chama. O cartão de outro restaurante continua chamando.
- **Back-end deve:**
  - Configurar `CARDAPIO_SEGREDO_QR` (32+ caracteres aleatórios) e `LOGIN_IP_HEADER` em produção.
  - Se os chamados falsos virarem problema: emitir token com validade (por dia ou por turno, exibido num QR de mesa dinâmico), ou versão por mesa.
  - Opcional: registrar quem gerou novos QRs e quando (auditoria), e avisar os outros admins do restaurante.
  - Opcional: mover os contadores públicos para uma tabela ou cache próprios (ex.: Redis/Upstash), separados do login.

## 15. 🟡 Diagnóstico público em `/api/saude`

Implantado em `feat/saude` (Claude Code #2) e limitado em `fix/saude-limite` (Claude REFORÇO, `develop`). Arquivos: `src/app/api/saude/route.ts`, `src/features/saude/services/verificacoes.ts` e `src/server/auth/limite-saude.ts`.

- **Como está:**
  - `GET /api/saude` é anônimo e nunca fica em cache. Serve para conferir o deploy com um `curl`.
  - A resposta não traz segredos, a URL do banco nem dados de restaurantes. Erros vão só para o log, com a URL do banco escondida.
- **O que expõe a qualquer pessoa:**
  - **Versão:** os 7 primeiros caracteres do commit publicado (`VERCEL_GIT_COMMIT_SHA`). Quem tiver acesso ao repositório sabe exatamente qual código está no ar.
  - **Migrations:** o nome da última migration aplicada e da última do código (ex.: `0009_idiomas`). Revela nomes de funcionalidades e se o banco está atrasado em relação ao código.
  - **Variáveis:** sim/não de `CARDAPIO_SEGREDO_QR` e `NEXT_PUBLIC_SITE_URL`. Sem o segredo, um atacante sabe que os chamados de mesa estão desligados.
  - **Estado:** 503 quando o banco falha e `armazenamento.situacao` do Blob. Um atacante vê quando o site está vulnerável a falhas, mas isso já fica visível nas outras páginas.
- **Custo por chamada:**
  - Uma conexão ao banco. Na primeira chamada de cada instância, as migrations são aplicadas, como no resto do site. Depois, uma consulta à tabela de migrations.
  - Com o Blob configurado, um `head` numa chave aleatória: é uma operação **cobrada na cota da Vercel**.
  - No Neon, cada chamada acorda o banco se ele estiver suspenso, o que gasta horas de computação.
- ✅ **Limitado em `fix/saude-limite`:**
  - **10 chamadas por minuto por IP** (`LOGIN_IP_HEADER`, IP só como HMAC com sal diário) e **30 por minuto no total**, janela fixa de 1 minuto no `tentativas_login`.
  - Acima disso, **429** com `Retry-After` e corpo `{"ok":false}`, **sem** rodar as verificações (nem a consulta de migrations nem o `head` no Blob).
  - O contador em si ainda usa o banco (uma limpeza em lote e um upsert por chamada).
  - **Banco fora ou lento:** o contador tem prazo de 2 s. Depois disso, vale um contador **em memória da instância** com os mesmos limites (DECISÃO), para o diagnóstico continuar respondendo e mostrar o banco fora.
- **Risco que sobra:**
  - O limite total é compartilhado: um script pode ocupar as 30 chamadas do minuto e deixar o monitor de uptime recebendo 429. Isso não afeta o site, só o diagnóstico.
  - Com o banco fora, o contador em memória vale **por instância**; várias instâncias somam mais que 30 por minuto.
  - O total limita o custo a no máximo 30 `head` por minuto (cerca de 1,3 milhão por mês, no pior caso). Confira se isso cabe na cota do plano.
  - As informações de versão e migrations continuam públicas.
- **Como testar:** `for i in $(seq 12); do curl -s -o /dev/null -w "%{http_code} " <site>/api/saude; done`. Com `LOGIN_IP_HEADER` configurado, as duas últimas dão 429 com `Retry-After`.
- **Back-end deve:**
  - Configurar `LOGIN_IP_HEADER` em produção.
  - Se a versão e as migrations não puderem ser públicas: exigir um token (ex.: `CARDAPIO_TOKEN_SAUDE` no cabeçalho), ou responder só `{ ok }` sem token e o relatório completo com ele.
  - Opcional: trocar o `head` por uma verificação mais barata, ou guardar o resultado do Blob por alguns minutos.

## 16. 🟡 Prévia de compartilhamento (`opengraph-image`) gerada sob demanda

Implantada em `feat/compartilhar-prato`, revisada em `fix/seguranca-onda-7`. Arquivos: `src/app/[restaurante]/opengraph-image.tsx`, `src/app/[restaurante]/[produto]/opengraph-image.tsx` e `src/features/compartilhar/services/imagem-previa.ts`.

- **Como está (sem achado no front):**
  - Só restaurante e prato **publicados** geram prévia; o resto é 404.
  - A foto vem do armazenamento pela chave, nunca pela URL do provedor, e só se o arquivo estiver publicado. URL externa, `//host`, subida de pasta e extensão que não é imagem são recusadas.
  - `sharp` com `limitInputPixels` de 16 MP, para uma imagem enorme não estourar a memória.
- **Risco que sobra:** cada pedido de prévia que não está em cache decodifica a foto e desenha a imagem PNG no servidor. Um script pedindo as prévias de muitos pratos, sem parar, gasta CPU e invocações da Vercel. As fotos também consomem leituras do Blob privado.
- **Como testar:** `curl -sI <site>/<restaurante>/<prato>/opengraph-image` e veja o `Cache-Control` e o `x-vercel-cache` em dois pedidos seguidos. O segundo deve vir do cache (`HIT`).
- **Back-end/infra deve:**
  - Confirmar que a Vercel guarda essas respostas no CDN (`HIT` no segundo pedido). Se não guardar, definir um `Cache-Control` público de algumas horas nas rotas de prévia.
  - Opcional: uma regra de limite por IP no firewall da Vercel para `*/opengraph-image`.

## Itens do front (para a onda de segurança)

- [x] **CSP + HSTS** (`fix/csp` f86a71a): sem origens externas; falta conferir com AR no aparelho.
- [x] Permissions-Policy limitando câmera e WebXR ao próprio site, `nosniff`, `X-Frame-Options: DENY`, `poweredByHeader: false` (estrutura inicial `1f3e347`).
- [x] QR de avaliação com `rel="noopener noreferrer"` e link validado como `https:` (`feat/cardapio-base`).
