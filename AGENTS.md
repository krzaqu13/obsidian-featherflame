# FeatherFlame Plugin — Agent Guide

Obsidian plugin for narrative planning and worldbuilding.

## Iron rules

These override any skill in `.agents/skills/`.

- Never work on `main`: one topic, one branch; a small commit per step. A PR only for a tested stage. Do not merge or push unless asked.
- Never raise limits or baselines, or change checks or tests, to make them pass.
- Never say "fixed" for anything visible until the user has confirmed it in Obsidian; say what to click.
- A UI component is missing? Ask first.
- Talk to the user in Polish, briefly, in plain language: they do not write code.

## Prototypes (new or larger views)

- Look variants go on their own branch, clearly named as a prototype, never writing to the vault.
- Only the chosen variant reaches `main`, rewritten properly; the user judges it in Obsidian.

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

- **writing/scene/beat/manuscript/timeline** → `graphify-out/writing/graph.json`
- **plotgrid/column/row/entry/mechanic** → `graphify-out/plotgrid/graph.json`
- **worldbuilding/character/entity** → `graphify-out/worldbuilding/graph.json`
- **connections/plotline/subplot** → `graphify-out/connections/graph.json`
- Cross-area questions → `graphify-out/graph.json`

## Quick Rules

- `src/` is the real source (not `main.js` directly)
- No React/Vue, no Node.js `fs`, vanilla Obsidian DOM APIs
- `layout/` = shell, `areas/<name>/` = features, `services/` = shared logic, `models/` = types, `views/` = global UI
- Read before editing, keep edits narrow, reload plugin after JS changes

## Where to Put Code

- Feature → `src/areas/<area>/`
- App shell → `src/layout/` or `src/views/`
- State/data → `src/services/` or `src/models/`

## File size and imports

- A new file: at most 400 lines of TS or 500 of CSS. Files already over the limit must not grow.
- `services/`, `models/` and `ui/` never import from `areas/`; one area never imports another.
- `npm run gates` enforces both. Never edit `scripts/size-baseline.json` to silence it.

## Graph Maintenance

- `npm run graphs` rebuilds all graphs. Do not run `graphify extract` by hand.
- `npm run graphs:hook` (once per clone) rebuilds area graphs after every commit.
- Which files belong to an area is defined in `scripts/graphs.mjs`.

## Keeping instructions current

- This file holds lasting rules only: no counts, feature status or descriptions of what exists now.
- `npm run gates` fails when this file or `src/ui/UI.md` points to a missing path.

## UI: reuse first

- Before writing UI, read `src/ui/UI.md` and reuse what is there.
- No new hex colors or px radius/font-size. Use Obsidian CSS variables.
- Edit `src/styles/`, never the root `styles.css`.
- PlotGrid styles live in `src/styles/plotgrid/`: search for the class name and open only the matching file. Order of files in `esbuild.config.mjs` matters.
- No matching component? Ask before creating one.
- Run `npm run gates` before finishing.
- New view: before any code, show a table "element -> existing component or MISSING" and wait for approval.
- A new shared component goes to `src/ui/` with a line in `UI.md`.
- Run `npm run build`, `npm test`, `npm run gates` before finishing. Never update the baseline to silence an error.

