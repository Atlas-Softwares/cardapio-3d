# Deploy na Vercel

Guia para colocar o Cardápio 3D no ar. A produção atual é `https://cardapio-3d-atlas.vercel.app`, publicada a partir da branch `main`.

Você vai precisar de três coisas na Vercel: um banco Postgres (Neon), um armazenamento de arquivos (Vercel Blob) e algumas variáveis de ambiente. O resto o próprio app faz.

## 1. Banco de dados (Neon)

1. No projeto da Vercel, abra **Storage → Create Database → Neon (Postgres)** e ligue o banco ao projeto.
2. A integração cria a variável **`DATABASE_URL`** sozinha. Confira em **Settings → Environment Variables** que ela existe para **Production**.
3. **Preview usa outro banco.** Não marque **Preview** na `DATABASE_URL` de produção. Para os deploys de branch, crie no Neon uma **branch do banco** (**Branches → Create branch**, a partir da principal) e cadastre a URL dela como `DATABASE_URL` (e `DATABASE_URL_UNPOOLED`) só no ambiente **Preview**, junto com `CARDAPIO_BANCO_PREVIEW=1`. Veja "Preview (deploys de branch)" na seção 3.

**Tabelas:** você não precisa criar nada à mão. Na **primeira conexão**, o app aplica as migrations da pasta `drizzle/` (com uma trava no banco, para duas funções não migrarem ao mesmo tempo). As próximas versões também migram sozinhas.

Sem `DATABASE_URL`, o app em produção para com a mensagem *"Configure DATABASE_URL em produção ou habilite CARDAPIO_BANCO_LOCAL=1…"*. Não use `CARDAPIO_BANCO_LOCAL` na Vercel: ele é só para a demonstração no computador.

## 2. Arquivos (Vercel Blob)

O disco das funções da Vercel não guarda arquivos. Por isso fotos, logos e modelos 3D vão para o Vercel Blob.

1. Em **Storage → Create → Blob**, crie um store e ligue-o ao projeto.
2. A integração cria a variável **`BLOB_READ_WRITE_TOKEN`**. Com ela, o app passa a usar o Blob sozinho; sem ela, usa o disco, o que só serve no computador.

**Preview:** de preferência, crie um segundo store só para o Preview e cadastre o token dele no ambiente **Preview**. Com o mesmo store, um teste no preview grava e apaga arquivos que a produção também usa.

**Tipo de acesso: o store precisa ser privado.** O código grava e lê com `access: "private"`. Um store público não serve.

- Quem entrega os arquivos é a rota `/arquivos/...`. Ela confere se o arquivo está publicado ou se quem pede é admin do restaurante e lê o Blob com o token do servidor. Até 4 MB, repassa o conteúdo em fluxo; acima disso, redireciona para uma URL assinada (veja "Leitura" abaixo). O token do Blob nunca chega ao navegador.
- A política de segurança (CSP) libera `https://vercel.com/api/blob`, por onde o painel envia os arquivos, e `https://*.private.blob.vercel-storage.com` (em `connect-src` e `img-src`), de onde vêm os arquivos acima de 4 MB.

### Como funciona o envio direto

As funções da Vercel aceitam no máximo 4,5 MB por requisição, e um modelo 3D pode ter até 15 MB. Por isso o painel envia o arquivo **direto do navegador para o Blob**:

1. **Token** (`src/app/api/uploads/route.ts`): o navegador pede um token de envio. O servidor só emite o token para um admin logado do restaurante e para a pasta `temporarios/<slug>/`, com tipo e tamanho fixos pela extensão (15 MB para GLB/USDZ, 5 MB para imagens). O token vale 10 minutos.
2. **Envio** (`src/features/admin/services/envio-direto.ts`): o navegador sobe o arquivo como privado; acima de 4 MB, em partes.
3. **Conferência ao salvar** (`src/server/armazenamento/temporarios.ts`):
   - Ao salvar o cadastro, a ação do painel baixa o temporário e confere de novo tipo, tamanho e conteúdo (a mesma validação do envio pelo servidor).
   - Grava a versão definitiva com `src/server/armazenamento/blob.ts`, com chave `<restauranteId>/<produtoId>/<sha256>.<ext>`.
   - Apaga o temporário. O que sobrar some sozinho em **1 dia** (TTL do envio).
4. **Leitura:** fotos, logos, GLB e USDZ passam pela rota `/arquivos/...` (`src/server/armazenamento/blob.ts`, função `entregar`):
   - **Até 4 MB:** entrega em fluxo, sem carregar o arquivo inteiro na memória da função, com `Content-Length` e cache longo para arquivos publicados.
   - **Acima de 4 MB:** a Vercel limita a resposta de uma função a 4,5 MB, e um modelo pode ter até 15 MB. Depois da mesma conferência de acesso, a rota responde **307** para uma URL assinada do Blob privado (`issueSignedToken` + `presignUrl`). A URL só permite ler aquele arquivo, vale 5 minutos e fica em cache por 1 minuto.

> **A confirmar em produção** (não há store para testar aqui): depois do deploy, abra no celular um prato com um GLB acima de 4 MB e confira:
> 1. O 3D carrega, e o DevTools mostra `/arquivos/...` com 307 seguido do arquivo em `<store>.private.blob.vercel-storage.com`, sem erro de CSP nem de CORS.
> 2. O AR abre no Android (Scene Viewer) e no iPhone (Quick Look com USDZ acima de 4 MB).
> 3. Uma prévia do painel acima de 4 MB também abre.
>
> Se o Blob recusar o `fetch` de outra origem (CORS), anote o erro e avise quem mantém o código.

### Luz do 3D (opcional: ambiente HDR)

O palco do 3D usa o HDR **Comfy Café** (Sergej Majboroda, [Poly Haven](https://polyhaven.com/a/comfy_cafe), CC0) em `public/ambientes/comfy-cafe-1k-v1.hdr` (1k, 1,6 MB). Sem o arquivo, volte `AMBIENTE_PALCO` para `"neutral"` (estúdio gerado pelo model-viewer).
Para uma luz de interior mais realista:

1. Baixe um HDR de interior **CC0** em 1k (ex.: Poly Haven, formato `.hdr`). CC0 não exige atribuição, mas anote aqui o nome e o link da página do HDR.
2. Salve em `public/ambientes/` com um nome novo a cada troca (ex.: `restaurante-1k.hdr`): `/ambientes` é servido com cache de 1 ano.
3. Troque `AMBIENTE_PALCO` em `src/features/visualizador-3d/models/palco.ts` pelo caminho (`/ambientes/restaurante-1k.hdr`).

O fundo continua o da marca (não há skybox), e o arquivo só é baixado quando a pessoa abre o 3D.

## 3. Variáveis de ambiente

Em **Settings → Environment Variables**, para **Production**:

| Variável | Valor | Para quê |
|---|---|---|
| `DATABASE_URL` | criada pelo Neon | Banco. Obrigatória. É a URL **pooled** (com `-pooler` no host): o site usa ela. |
| `DATABASE_URL_UNPOOLED` | criada pelo Neon | URL **direta** (sem pooler). Só as migrations usam, numa conexão curta a cada cold start. Sem ela, as migrations vão pela `DATABASE_URL`, o que também funciona (seção 6, "Trava das migrations"). |
| `BLOB_READ_WRITE_TOKEN` | criada pelo Blob | Fotos, logos e modelos 3D. Obrigatória para o painel funcionar. |
| `NEXT_PUBLIC_SITE_URL` | `https://cardapio-3d-atlas.vercel.app` (ou o domínio definitivo) | Endereço que vai no **QR das mesas**. Use o domínio final antes de imprimir os QRs. |
| `LOGIN_IP_HEADER` | `x-real-ip` | Cabeçalho que a Vercel preenche com o IP real do visitante. Sem ele, todos os logins dividem o mesmo contador por IP (30 tentativas a cada 15 minutos) e o painel pode travar para todo mundo. Também separa por cliente os limites de chamados de mesa (6 por minuto) e de eventos das estatísticas (60 por minuto); sem ele, valem só os limites do restaurante (30 chamados e 600 eventos por minuto). |
| `CARDAPIO_SEGREDO_QR` | 32+ caracteres aleatórios (`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`) | Assina o link de cada mesa no QR (`?mesa=N&t=...`). Sem ele, em produção, o botão **Chamar garçom** não aparece e `/painel/qr-mesas` avisa. Trocar o segredo invalida os QRs já impressos. |

**Depois de criar ou mudar uma variável, faça um novo deploy** (**Deployments → ⋯ → Redeploy**): as variáveis só valem para deploys novos. As que começam com `NEXT_PUBLIC_` entram no build.

Não configure `CARDAPIO_BANCO_LOCAL` nem `CARDAPIO_PGLITE_DIR` na Vercel: são só para o banco local.

### Preview (deploys de branch)

Cada push de branch gera um deploy de **Preview**. Ele roda o código da branch, inclusive migrations que ainda não estão na `main`. Se o Preview usar o banco de produção, uma branch altera o banco do site no ar. Isso já aconteceu: a produção ficou com a `0011_versao_qr`, que só existia numa branch.

Por isso, com `VERCEL_ENV=preview` (a Vercel preenche sozinha), **o app não aplica migrations**, a menos que `CARDAPIO_BANCO_PREVIEW=1` declare que o banco é só do preview:

- Banco em dia: o preview funciona normalmente.
- Migration pendente: o preview para com a mensagem *"Deploy de preview com migration pendente: as migrations não são aplicadas no preview para não alterar o banco de produção…"*, sem mexer no banco.

Para o preview funcionar com migrations novas, cadastre **só no ambiente Preview**:

| Variável | Valor |
|---|---|
| `DATABASE_URL` e `DATABASE_URL_UNPOOLED` | URLs da **branch do Neon** do preview (seção 1). Nunca as de produção. |
| `CARDAPIO_BANCO_PREVIEW` | `1`. Só com a `DATABASE_URL` acima: é a declaração de que o banco não é o de produção. |
| `BLOB_READ_WRITE_TOKEN` | De preferência, o token de um store só do Preview (seção 2). |
| `CARDAPIO_SEGREDO_QR` | Um segredo diferente do de produção. |
| `LOGIN_IP_HEADER` | `x-real-ip`, como na produção. |

A branch do Neon começa como cópia da produção no momento da criação. Para recomeçar, apague a branch e crie de novo.

## 4. Primeiros dados

Os comandos abaixo rodam **no seu computador**, apontando para o banco de produção:

1. Copie a `DATABASE_URL` de produção para um `.env.local` na raiz do projeto. Pode ser com `vercel env pull .env.local`. **Não faça commit desse arquivo.**
2. Se quiser o restaurante de teste na página inicial, rode `npm run db:vitrine`:
   - Grava a vitrine pública: **um único restaurante, o `demo`** ("Restaurante Demonstração (exemplo)"), com categorias e pratos.
   - **Não cria nenhuma conta**, então não existe senha conhecida em produção.
   - Pode rodar mais de uma vez.
3. Para criar a primeira conta da plataforma, rode `npm run db:criar-plataforma -- voce@exemplo.com`:
   - A senha é gerada na hora e **aparece uma única vez** no terminal. Guarde-a num gerenciador de senhas; o banco só guarda o hash.
   - Se o e-mail já existir, nada é alterado.
   - Entre em `/painel/entrar` com essa conta. Pela `/plataforma`, crie os restaurantes e convide os administradores.
4. Apague a `DATABASE_URL` de produção do `.env.local` quando terminar.

`npm run db:semear` (contas `.test` com senha fixa) **recusa rodar** com `DATABASE_URL` ou em produção, de propósito.

### Tirar do ar os exemplos antigos (Bistrô Aurora e Cantina da Praça)

Até a branch `chore/um-restaurante`, a vitrine gravava três restaurantes. Num banco que já recebeu a vitrine antiga, `bistro-aurora` e `cantina-da-praca` continuam lá: rodar `db:vitrine` de novo **não** os apaga.

Para tirá-los do site, use a plataforma. Não precisa de comando nem de acesso ao banco:

1. Entre em `/painel/entrar` com a conta da plataforma e abra `/plataforma`.
2. Na linha **Bistrô Aurora (exemplo)**, clique em **Despublicar cardápio**. Espere a mensagem *"Cardápio despublicado."*.
3. Faça o mesmo na linha **Cantina da Praça (exemplo)**.

Depois disso:

- os dois somem da página inicial;
- `/bistro-aurora` e `/cantina-da-praca`, com os pratos e as prévias de compartilhamento, respondem 404;
- as visitas e os chamados de garçom desses endereços são ignorados;
- os dados ficam no banco, mas nenhuma conta tem acesso a eles (a vitrine nunca criou contas).

**Não publique os dois de novo.** O logo e as fotos deles ficavam em `public/modelos/<slug>/`, que saiu do código: o cardápio voltaria sem imagens.

Para apagar de vez, é opcional. Despublicar já basta. Se quiser apagar:

- rode no **SQL Editor** do Neon:

  ```sql
  delete from restaurantes where slug in ('bistro-aurora', 'cantina-da-praca');
  ```

- categorias, pratos, modelos, estatísticas, mesas e chamados desses dois vão junto (`on delete cascade`);
- não há arquivos deles no Blob para apagar: os arquivos estavam no próprio código, e sem contas ninguém enviou arquivos para eles;
- confira o slug antes de rodar; o comando não pede confirmação.

## 5. Conferir o deploy

### Diagnóstico em `/api/saude`

Depois de cada deploy, rode (troque pelo seu domínio):

```bash
curl -i https://cardapio-3d-atlas.vercel.app/api/saude
```

Com tudo certo, a resposta é **200** e parecida com esta:

```json
{
  "ok": true,
  "versao": "7b71baa",
  "banco": { "situacao": "ok", "ultimaMigration": "0009_idiomas", "migrationDoCodigo": "0009_idiomas" },
  "armazenamento": { "tipo": "blob", "situacao": "ok" },
  "segredoQrConfigurado": true,
  "siteUrlConfigurada": true
}
```

A rota não mostra segredos, endereços do banco nem dados de restaurantes, e nunca fica em cache (cada chamada verifica de novo).

Cada chamada abre o banco e faz uma consulta ao Blob, que conta na cota da Vercel. Por isso a rota aceita **10 chamadas por minuto por cliente** (separadas pelo `LOGIN_IP_HEADER`) e **30 por minuto no total**. Acima disso, responde **429** com `Retry-After` (segundos até liberar) e `{"ok":false}`, sem verificar nada. Um monitor de uptime chamando 1 vez por minuto cabe com folga.

| Campo | O que significa | Se estiver errado |
|---|---|---|
| status HTTP | **200**: o banco responde. **503**: o banco falhou (o site não funciona). **429**: limite de chamadas; espere o `Retry-After`. | 503: veja `banco` abaixo. |
| `ok` | `true` quando banco e armazenamento estão ok. | `false` com status 200: o problema está no armazenamento. |
| `versao` | Os 7 primeiros caracteres do commit que a Vercel publicou. `"local"` fora da Vercel. | Compare com o último commit da `main` (`git log -1 --format=%h origin/main`). Se for outro (ou a página nem existir, como no deploy do *Initial commit*), o deploy de produção não é o da `main`: veja **Settings → Git → Production Branch** e a lista de **Deployments**. |
| `banco.situacao` | `"ok"`: conectou, aplicou as migrations e respondeu. | `"erro"`: confira `DATABASE_URL` no ambiente certo e se o Neon está ativo. O motivo aparece em **Logs** do deploy, numa linha que começa com `[saude] banco:` (com a URL do banco escondida). |
| `banco.ultimaMigration` | Última migration aplicada no banco (o nome do arquivo em `drizzle/`). | Diferente de `migrationDoCodigo`: o banco está atrasado em relação ao código. `"desconhecida (…)"`: o banco tem uma migration que este código não conhece (deploy mais antigo que o banco). |
| `banco.migrationDoCodigo` | Última migration que o código publicado traz. | Só serve para comparar com a anterior. |
| `armazenamento.tipo` | `"blob"` com `BLOB_READ_WRITE_TOKEN`; `"local"` sem ele (disco). | `"local"` na Vercel: falta ligar o Blob ao projeto (seção 2). Sem ele, fotos e modelos enviados se perdem. |
| `armazenamento.situacao` | `"ok"`: o Blob respondeu e aceitou o token (a rota consulta uma chave que não existe, sem gravar nada). | `"erro"`: token inválido, store apagado ou fora do ar. Detalhe em **Logs**, linha `[saude] armazenamento:`. |
| `segredoQrConfigurado` | `CARDAPIO_SEGREDO_QR` existe (o valor nunca aparece). | `false`: o botão **Chamar garçom** não aparece. Configure e faça **Redeploy**. |
| `siteUrlConfigurada` | `NEXT_PUBLIC_SITE_URL` existia no build. | `false`: os QRs das mesas usam o endereço errado. Configure e faça **Redeploy** (ela entra no build). |

### Depois, no navegador

- `/` lista os restaurantes publicados. Com o banco vazio, a lista fica vazia, e isso é normal.
- `/painel/entrar` aceita a conta da plataforma.
- No painel de um restaurante, salve um produto com foto e GLB. Depois:
  - O cardápio público mostra a foto.
  - "Girar em 3D" carrega o modelo.
- `/painel/qr-mesas` mostra o endereço de `NEXT_PUBLIC_SITE_URL`.
- O AR na mesa só vale depois do **teste físico** no celular (HTTPS já vem pronto na Vercel). O roteiro está em `docs/VALIDACAO.md`.

## 6. Se o deploy não sair ou algo falhar

### Trava das migrations

A cada cold start, o app confere as migrations (`src/server/db/migracoes.ts`):

1. **Caminho rápido:** se a última migration do código já está aplicada, segue sem trava. É o caso normal.
2. **Faltou migration:** numa única transação, pega a trava `pg_advisory_xact_lock(4203956)`, aplica o que falta e faz commit. A trava sai sozinha no commit ou no erro, inclusive com o pooler. Se outra conexão segurar a trava por mais de **15 s**, desiste com erro (`lock timeout`) em vez de travar.
3. **Preview sem banco próprio** (`VERCEL_ENV=preview` sem `CARDAPIO_BANCO_PREVIEW=1`): em vez de aplicar, para com erro claro, sem transação nem trava (seção 3, "Preview").

**Versões até `7aa9802`** usavam trava de sessão (`pg_advisory_lock`/`unlock`). Pela `DATABASE_URL` pooled (PgBouncer em modo transação), o unlock caía noutra conexão e a trava ficava presa. Sintomas: `/api/saude` com `banco=erro` depois de ~8 s, imagens de compartilhamento estourando 30 s, páginas abrindo só do cache. Depois do deploy da correção, o caminho rápido já não precisa da trava. Se uma trava antiga ainda atrapalhar (por exemplo, numa migration nova):

1. No Neon, abra **SQL Editor** no banco de produção. Só quem administra o banco deve fazer isto.
2. Veja quem segura a trava:
   ```sql
   select l.pid, a.state, a.backend_start, a.application_name
   from pg_locks l join pg_stat_activity a using (pid)
   where l.locktype = 'advisory' and l.objid = 4203956;
   ```
3. Encerre essas conexões, uma por `pid`: `select pg_terminate_backend(<pid>);`. A trava sai junto. Encerrar a conexão de um PgBouncer só derruba a conexão do servidor, e ele abre outra.
4. Abra `/api/saude` e confira `banco: ok` e a mesma migration nas duas colunas.

> Reiniciar o compute no Neon (**Branches → o branch → Compute → Restart**) também derruba todas as conexões e solta a trava.

### Sintomas e soluções

| Sintoma | O que fazer |
|---|---|
| `/api/saude` lenta com `banco=erro`, imagens de compartilhamento estouram o tempo | Trava das migrations presa (acima). Confira se o deploy é posterior a `7aa9802` e, se precisar, solte a trava. |
| Não sabe por onde começar | Abra `/api/saude` (seção 5): ela diz qual commit está no ar e se banco, Blob e variáveis estão certos. |
| Build falha | Abra **Deployments → o deploy → Build Logs**. O build consulta o banco para gerar as páginas dos restaurantes: confira que `DATABASE_URL` existe para o ambiente do deploy (Production ou Preview) e que o Neon está ativo. |
| Erro *"Configure DATABASE_URL em produção…"* | A variável não chegou ao ambiente. Crie-a no escopo certo e faça **Redeploy**. |
| O site novo não aparece | Em **Settings → Git**, confira que a **Production Branch** é `main` e que o último commit da `main` gerou um deploy. |
| Painel: *"Envio direto indisponível"* ou foto/modelo não sobe | Falta `BLOB_READ_WRITE_TOKEN` (ou o deploy é anterior a ela). Ligue o Blob ao projeto e faça **Redeploy**. |
| Envio falha com erro de acesso do Blob, ou fotos e modelos dão 404 | O store tem de ser **privado** (seção 2). Se foi criado público, crie um privado, ligue-o ao projeto (o `BLOB_READ_WRITE_TOKEN` muda) e faça **Redeploy**. |
| Foto aparece, mas o 3D de um prato grande não carrega | Acima de 4 MB o arquivo vem por URL assinada do Blob (seção 2, "A confirmar em produção"). No DevTools, procure erro de CSP ou CORS no endereço `*.private.blob.vercel-storage.com` e avise quem mantém o código. |
| *"Envie o arquivo de novo: o envio anterior não foi encontrado…"* | O temporário expirou (mais de 1 dia) ou veio de outro restaurante. Envie o arquivo de novo e salve. |
| Ninguém consegue entrar (*"Limite de tentativas atingido"*) | Falta `LOGIN_IP_HEADER=x-real-ip`. Configure, faça **Redeploy** e espere 15 minutos para o bloqueio vencer. |
| QR das mesas com o endereço errado | Ajuste `NEXT_PUBLIC_SITE_URL` e faça **Redeploy** (ela entra no build). |
| QR da mesa não mostra *Chamar garçom* | Falta `CARDAPIO_SEGREDO_QR`, o segredo mudou ou o QR foi impresso antes da assinatura: configure, faça **Redeploy** e imprima os cartões de novo em `/painel/qr-mesas`. |
| Preview para com *"Deploy de preview com migration pendente…"* | Correto: a branch tem migration nova e o preview não tem banco próprio. Cadastre a branch do Neon e `CARDAPIO_BANCO_PREVIEW=1` no ambiente Preview (seção 3, "Preview") e faça **Redeploy**. |
| Página de um restaurante dá 404 | O restaurante não está publicado. Publique em `/plataforma`. |

Ainda deu errado? Para voltar à versão anterior, use **Deployments → o deploy anterior → ⋯ → Promote to Production** e depois investigue com calma.

## 7. Testar pelo celular

A câmera e o "Ver na minha mesa" só funcionam em **HTTPS**. Pelo `http://<IP do PC>:3000` da rede local, o celular abre o cardápio, mas não abre a câmera. Há três jeitos de testar no aparelho, do mais simples ao mais trabalhoso:

1. **Produção já no ar** (`https://cardapio-3d-theta.vercel.app`). Já tem HTTPS. Entre no painel pelo celular, cadastre ou edite um prato do restaurante demo e use **Escanear o prato com o celular** ou **Criar o 3D com uma foto do prato**. Só tem o que já foi para a `main`, e o que você salvar fica no banco de produção.
2. **Túnel HTTPS do PC**: um túnel (Cloudflare Tunnel, ngrok…) dá um endereço HTTPS público para o servidor de desenvolvimento. Testa o código local antes do commit, mas deixa o PC acessível pela internet enquanto o túnel está aberto e exige o `next dev` rodando (pesado com 8 GB). **Só com OK do Isaac**, e feche o túnel ao terminar.
3. **Preview com banco separado**: faça push da branch e abra a URL do deploy de Preview no celular. Testa a branch sem tocar na produção, mas só depois de configurar o ambiente Preview (seção 3, "Preview"). Se a Vercel pedir login (**Deployment Protection**), entre com a conta da Vercel no celular.

Para escanear um prato de verdade, o roteiro do painel está em `docs/GUIA-DO-RESTAURANTE.md` (seções 6 a 8), e o registro do teste físico, em `docs/VALIDACAO.md`.
