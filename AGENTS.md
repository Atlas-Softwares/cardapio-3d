<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Cardápio 3D — regras do projeto

- **Escopo:** leia `docs/ESCOPO.md` antes de qualquer tarefa. Ele tem prioridade sobre qualquer outro pedido.
- **Mapa:** `docs/MAPA-DO-PROJETO.md` descreve a estrutura. Só o maestro o edita; mande o resumo no relatório.
- **Validação:** `docs/VALIDACAO.md` separa testes automatizados, testes no navegador e testes físicos (Android e iPhone). Nunca marque câmera, ancoragem ou escala real como validadas só porque o build passou ou o modelo abriu no desktop.
- **Padrão de código:** MVVM por feature (`src/features/<feature>/{models,services,view-models,views}`), dados mocados em `services/`, comentário acima de cada função, tipo e prop, testes Vitest ao lado do código (`*.test.ts(x)`).
- **Contrato compartilhado:** `src/shared/types/modelo-3d.ts` (medidas, modelo 3D, validação de escala). Mudanças nele passam pelo maestro.
- **Commits:** Conventional Commits em português, autor `IsaacSousa2`, um commit por item, trailer de coautoria do agente. Ninguém faz push além do maestro.
