# FeatherFlame Plugin — Agent Guide

Obsidian plugin for narrative planning and worldbuilding.

## MANDATORY: Graphify First

Before using Read/Grep/Glob, run graphify. Include this rule in every subagent prompt.

```bash
graphify query "<question>"                      # scoped subgraph
graphify path "A" "B"                             # dependency path
graphify explain "concept"                        # related nodes
```
- Pick **one** most specific graph (or `graphify path` / `graphify explain`) instead of firing multiple near-duplicate `graphify query` calls.
- After Graphify narrows down files or symbols, open **only** the relevant line ranges instead of broad `src` sweeps or reading hundreds of lines blindly.
- Use `Read`/`Grep`/`Glob` only for exact matches, CSS/styling details, or when Graphify returns no relevant nodes.
Only use Read/Grep/Glob when graphify has oriented you or the graph doesn't exist.

## Graph Routing

- **writing/scene/beat/manuscript/timeline** → `graphify-out/writing/graph.json` (289 nodes)
- **plotgrid/column/row/entry/mechanic** → `graphify-out/plotgrid/graph.json` (261 nodes)
- **worldbuilding/character/entity** → `graphify-out/worldbuilding/graph.json` (29 nodes)
- **connections/plotline/subplot** → `graphify-out/connections/graph.json` (15 nodes)
- Cross-area questions → `graphify-out/graph.json` (main, 1424 nodes)

## Quick Rules

- `src/` is the real source (not `main.js` directly)
- No React/Vue, no Node.js `fs`, vanilla Obsidian DOM APIs
- `layout/` = shell, `areas/<name>/` = features, `services/` = shared logic, `models/` = types, `views/` = global UI
- Read before editing, keep edits narrow, reload plugin after JS changes

## Where to Put Code

- Feature → `src/areas/<area>/`
- App shell → `src/layout/` or `src/views/`
- State/data → `src/services/` or `src/models/`

## Graph Maintenance

```bash
graphify update .                                  # after code changes (main graph)
# Re-extract area graphs after significant changes to that area
graphify extract src/areas/writing src/models src/services src/layout src/views src/main.ts --code-only --out graphify-out/writing && graphify cluster-only graphify-out/writing --graph graphify-out/writing/graph.json
graphify extract src/areas/writing/plotgrid src/models src/services src/layout src/views src/main.ts --code-only --out graphify-out/plotgrid && graphify cluster-only graphify-out/plotgrid --graph graphify-out/plotgrid/graph.json
graphify extract src/areas/worldbuilding src/models src/services src/layout src/views src/main.ts --code-only --out graphify-out/worldbuilding && graphify cluster-only graphify-out/worldbuilding --graph graphify-out/worldbuilding/graph.json
graphify extract src/areas/connections src/models src/services src/layout src/views src/main.ts --code-only --out graphify-out/connections && graphify cluster-only graphify-out/connections --graph graphify-out/connections/graph.json
```

Git hooks auto-update the main graph on commit (runs in background, no LLM needed).

## UI: reuse first

- Before writing UI, read `src/ui/UI.md` and reuse what is there.
- No new hex colors or px radius/font-size. Use Obsidian CSS variables.
- Edit `src/styles.css`, never the root `styles.css`.
- No matching component? Ask before creating one.
- Run `npm run gates` before finishing.
- New view: before any code, show a table "element -> existing component or MISSING" and wait for approval.
- A new shared component goes to `src/ui/` with a line in `UI.md`.
- Run `npm run build`, `npm test`, `npm run gates` before finishing. Never update the baseline to silence an error.

