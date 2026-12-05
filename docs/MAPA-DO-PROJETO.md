# Mapa do projeto — Cardápio 3D

_Última atualização: 05/12/2026 — onda 2: painel administrativo (mock), editor de modelo 3D, terceiro restaurante e cardápio completo._

Cardápio digital white-label com realidade aumentada. Escopo completo em [`ESCOPO.md`](./ESCOPO.md); registro de testes em [`VALIDACAO.md`](./VALIDACAO.md); preparo dos arquivos 3D em [`MODELOS.md`](./MODELOS.md).

## Stack

- Next.js 16 (App Router, Cache Components, React Compiler), React 19, TypeScript, Tailwind 4.
- `@google/model-viewer`: 3D na página e AR (WebXR, Scene Viewer, Quick Look).
- `@gltf-transform/*` + `sharp` (dev): medir, calibrar, otimizar e validar os GLB.
- `qrcode`: QR Code de avaliação no Google (SVG gerado no servidor).
- Vitest + Testing Library (jsdom).

## Rotas

| Rota | O que mostra |
|---|---|
| `/` | Lista dos restaurantes de demonstração, cada card com a cor do próprio restaurante. |
| `/[restaurante]` | Cardápio: cabeçalho fixo com logo/nome e **QR de avaliação no canto superior direito** (sempre visível), categorias fixas ao rolar, busca por nome, filtro "Com 3D", cards com foto, preço e selo "Ver em 3D". Slug inexistente ou reservado (`painel`, `prova-ar`) → 404. |
| `/[restaurante]/[produto]` | Foto, preço, descrição; com modelo: visualizador 3D/AR, medidas reais, situação da escala, aviso de modelo demonstrativo e crédito. Produto de outro restaurante → 404. |
| `/painel/entrar` | Login do painel (mock: 1 admin por restaurante, cookie assinado HttpOnly). |
| `/painel` | Painel do restaurante da sessão: Identidade (nome, logo, cores com prévia e aviso de contraste, link do Google com prévia do QR), Categorias (CRUD e ordem), Produtos (CRUD, foto, preço, medidas físicas e **Modelo 3D**). Protegido por `src/proxy.ts`. |
| `/prova-ar` | Prova funcional: prato de teste de 28 cm e abacate demonstrativo lado a lado, com as medidas cadastradas. |

## Estrutura

| Caminho | O que é |
|---|---|
| `src/app/[restaurante]/layout.tsx` | Tema white-label (`--marca-*`), cabeçalho e QR de avaliação em todas as páginas do restaurante. |
| `src/features/cardapio/` | Models (`Restaurante` com tema validado e contraste calculado, `Categoria`, `Produto` com `modelo?: Modelo3D`, preço BRL, link de avaliação só `https:`), mock com 3 restaurantes (`demo`, `bistro-aurora` e `cantina-da-praca`), view-models e views. |
| `src/features/visualizador-3d/` | `Visualizador3D`: capa primeiro, GLB só ao tocar em "Ver em 3D" (import do model-viewer sob demanda), progresso, "Tentar novamente", botão **"Ver na minha mesa"** só com AR permitido no cadastro e `canActivateAR`, `ar-modes="webxr scene-viewer quick-look"`, `ar-scale="fixed"`, `ar-placement="floor"`, `ios-src` só com USDZ. Sem suporte: aviso e 3D na página. A consulta ao suporte para 5 s após o load. |
| `src/features/admin/` | Painel: sessão mock (cookie assinado, `ADMIN_SESSION_SECRET` obrigatório em produção), `exigirAcesso` por restaurante, store no navegador por restaurante (localStorage + URLs de objeto), telas de identidade, categorias e produtos. |
| `src/features/admin-modelo-3d/` | `EditorModelo3D`: envio de GLB (assinatura glTF 2, ≤ 15 MB, sem URIs externas, sem Draco/meshopt/KTX2, texturas ≤ 2048 px) lido com WebIO no navegador, tabela cadastro × arquivo por eixo, "validada-aparelho" só por confirmação manual, USDZ opcional (assinatura ZIP), prévia 3D, AR bloqueado sem modelo válido, troca/remoção e roteiro de teste no celular com QR. |
| `src/proxy.ts` | Protege `/painel/**` (redireciona para `/painel/entrar` sem sessão válida). |
| `src/features/modelos-3d/models/` | Medição (caixa envolvente em cm), conferência por eixo (tolerância 2%), escala uniforme pela maior medida, base em Y = 0, validação do arquivo (GLB 2.0, ≤ 15 MB, texturas ≤ 2048 px), prato procedural de teste. |
| `scripts/modelos/` | `npm run modelos:medir`, `modelos:calibrar` (`--textura-max`, `--jpeg`, `--rotacao`), `modelos:validar`, `modelos:gerar-prato-teste`. |
| `src/shared/types/modelo-3d.ts` | Contrato: `DimensoesFisicas`, `Modelo3D`, `ValidacaoEscala`, `OrigemModelo`. |
| `public/modelos/<restaurante>/` | GLB, capas, logo e fotos, separados por restaurante. `demo/medidas.json` = cadastro × medida do arquivo × crédito. |
| `modelos-fonte/demo/` | Originais (abacate Khronos/Microsoft CC0) e `CREDITOS.md`. |
| `src/test/` | Setup do Vitest e mocks do Next. |

## Modelos da demonstração

| Arquivo | Medidas (L × P × A) | Tamanho | Situação |
|---|---|---|---|
| `prato-teste-28cm.glb` | 28 × 28 × 2,5 cm | 128 KB | Recurso de teste procedural com marcas a cada 5 cm. Escala conferida no arquivo. |
| `abacate.glb` | 10 × 6,8 × 4,4 cm | 1,2 MB | Demonstrativo (CC0), não reproduz prato real. Escala conferida no arquivo. |

## Fases

1. **Prova funcional** (atual): produto → modelo 3D → "Ver na minha mesa" → AR. Falta o teste físico (Android e iPhone) em HTTPS.
2. ✅ Cardápio completo e white-label; painel administrativo com dados mocados (onda 2).
3. Back-end no mesmo app (Drizzle + Postgres/PGlite, sessões, armazenamento por restaurante) — em andamento (`feat/backend-base`).
4. Teste físico de AR em HTTPS (depende da hospedagem).

## Pontos de atenção

1. Teste de AR exige HTTPS e um endereço que o celular alcance (o Scene Viewer baixa o GLB pela URL). O GLB é servido como `model/gltf-binary`.
2. iPhone: sem `ios-src`, o model-viewer gera o USDZ a partir do GLB; a equivalência de escala só vale depois do teste no Quick Look.
3. Decisões provisórias (`// DECISÃO:` no código): tolerância de 2%, limites de 15 MB e 2048 px, sem Draco/meshopt/KTX2, escala uniforme pela maior medida, medidas do abacate, capa do modelo = foto do produto, "Ver em 3D" por toque explícito, consulta ao suporte de AR por 5 s.
4. A CSP está em andamento (`fix/csp`); precisa ser conferida com o AR no aparelho.
5. Sem back-end, as edições do painel ficam só no navegador e não chegam ao cardápio público; os arquivos enviados duram até recarregar a página.
