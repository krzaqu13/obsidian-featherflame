# Story Spine Documentation

Two-layer documentation system for Story Spine.

## I want to…

| Goal | Go to |
|------|-------|
| Understand what the app *should* do (product vision) | [`vision/README.md`](vision/README.md) |
| Debug why something doesn't work | [`code/07-spec-vs-reality/feature-status-matrix.md`](code/07-spec-vs-reality/feature-status-matrix.md) |
| Find where a file lives in the codebase | [`code/06-file-index/src-tree.md`](code/06-file-index/src-tree.md) |
| Understand vault data format | [`code/03-data-model/vault-node.md`](code/03-data-model/vault-node.md) |
| Set up dev environment | [`code/01-getting-started/README.md`](code/01-getting-started/README.md) |
| Understand navigation / cards / state | [`code/04-state-and-navigation/app-orchestrator.md`](code/04-state-and-navigation/app-orchestrator.md) |
| See IPC / Electron bridge | [`code/02-architecture/electron-ipc.md`](code/02-architecture/electron-ipc.md) |

## Layers

### Vision (`docs/vision/`) — Polish

Product specifications: design system, layout, feature behavior, mock data. These describe the **target** experience and may be ahead of the code.

### Code (`docs/code/`) — English

As-built documentation: architecture, data flow, file maps, APIs, persistence, known gaps. These describe **what actually runs** in the repo.

## Cross-linking convention

- Vision feature specs link to their code module doc at the bottom.
- Code module docs link back to the vision spec.
- When behavior diverges, check [`code/07-spec-vs-reality/`](code/07-spec-vs-reality/).

## Recommended reading order (new contributor)

1. [`code/01-getting-started/README.md`](code/01-getting-started/README.md) — install & run
2. [`code/02-architecture/overview.md`](code/02-architecture/overview.md) — system diagram
3. [`code/07-spec-vs-reality/feature-status-matrix.md`](code/07-spec-vs-reality/feature-status-matrix.md) — what's done vs planned
4. [`code/04-state-and-navigation/app-orchestrator.md`](code/04-state-and-navigation/app-orchestrator.md) — central App.tsx logic
5. Dive into specific modules under [`code/05-modules/`](code/05-modules/)
