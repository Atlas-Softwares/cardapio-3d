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

Para testar o build da demonstração local, aplique a semente antes de rodá-lo. O Next consulta o banco em `generateStaticParams`. O banco PGlite fica em `.dados/pglite`.

```powershell
$env:CARDAPIO_BANCO_LOCAL = "1"
npm run build
npm run start
```

Em produção, configure `DATABASE_URL` para um Postgres com o catálogo publicado antes do build. A semente é exclusiva da demonstração local. Ela valida e referencia os modelos de `public/modelos/<slug>/`. Novos arquivos enviados pelo painel usam chaves do armazenamento.

O AR só funciona em HTTPS e num endereço que o celular alcance.
