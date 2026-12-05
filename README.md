# Cardápio 3D

Cardápio digital white-label com realidade aumentada: o cliente vê o prato em 3D e, pela câmera do celular, sobre a mesa em tamanho real.

- Escopo: [`docs/ESCOPO.md`](docs/ESCOPO.md)
- Mapa do projeto: [`docs/MAPA-DO-PROJETO.md`](docs/MAPA-DO-PROJETO.md)
- Validação (automatizada, navegador e aparelhos): [`docs/VALIDACAO.md`](docs/VALIDACAO.md)

## Rodar

```bash
npm install
npm run db:migrar
npm run db:semear
npm run dev      # http://localhost:3000
npm test         # testes unitários (Vitest)
npm run lint
```

O PGlite usa `.dados/pglite` por padrão. Se o repositório estiver no OneDrive, defina `CARDAPIO_PGLITE_DIR` no `.env.local` com um caminho absoluto fora da pasta sincronizada, por exemplo `CARDAPIO_PGLITE_DIR=C:/dados/cardapio3d/pglite`. Caminhos relativos partem da raiz do projeto. `db:migrar`, `db:semear` e o aplicativo usam a mesma configuração de ambiente. Ao apontar para um diretório novo, rode os scripts de migração e semente para preparar a demonstração. A mudança de caminho não transfere os dados anteriores.

Para testar o build da demonstração local, aplique a semente antes de rodá-lo. O Next consulta o banco em `generateStaticParams`.

```powershell
$env:CARDAPIO_BANCO_LOCAL = "1"
npm run build
npm run start
```

Em produção, configure `DATABASE_URL` para um Postgres com o catálogo publicado antes do build. Com essa variável definida, `db:migrar` usa o Postgres e `db:semear` recusa a execução. A semente é exclusiva da demonstração local. Ela valida e referencia os modelos de `public/modelos/<slug>/`. Novos arquivos enviados pelo painel usam chaves do armazenamento.

O AR só funciona em HTTPS e num endereço que o celular alcance.

## Segurança do painel e arquivos

- O login reserva a tentativa no banco antes de verificar a senha. Cada janela de 15 minutos permite até cinco tentativas por e-mail e 30 por IP. Ao atingir o limite, o contador fica bloqueado por 15 minutos a partir da última tentativa permitida. Um login bem-sucedido libera o contador do e-mail quando ele não recebeu outra tentativa nesse intervalo.
- Configure `LOGIN_IP_HEADER` com o nome de um cabeçalho de IP que o proxy confiável sempre sobrescreve com um único IP do cliente. Rejeite acessos diretos ao app que contornem esse proxy. Cabeçalho ausente, IP inválido ou configuração ausente usam um contador compartilhado de IP desconhecido.
- O Next 16 aceita Server Actions por POST e compara o host de `Origin` com `X-Forwarded-Host` ou `Host`. Uma divergência é rejeitada com a configuração atual, que mantém `serverActions.allowedOrigins` no padrão. O Next permite ausência de `Origin` e emite um aviso. A sessão do painel usa cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção. O proxy precisa sobrescrever `X-Forwarded-Host` com o host público. Referência local em `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/serverActions.md`.
- `/arquivos/[...chave]` implementa GET de leitura. HEAD e OPTIONS, quando respondidos pelo framework, também são operações de leitura. Os uploads usam Server Actions autenticadas.
- USDZ aceita apenas entradas ZIP armazenadas sem compressão, até 1.024 por pacote, com 15 MB de limite para o arquivo e para a soma do conteúdo descompactado. Os nomes são relativos ao pacote.
