# Graph Report - worldbuilding  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 29 nodes · 55 edges · 5 communities (3 shown, 2 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c6c7d22e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- CharactersView
- WorldbuildingArea

## God Nodes (most connected - your core abstractions)
1. `CharactersView` - 22 edges
2. `WorldbuildingArea` - 8 edges

## Surprising Connections (you probably didn't know these)
- `WorldbuildingArea` --references--> `CharactersView`  [EXTRACTED]
  WorldbuildingArea.ts → CharactersView.ts

## Import Cycles
- None detected.

## Communities (5 total, 2 thin omitted)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CharactersView` connect `CharactersView` to `.reload`, `WorldbuildingArea`, `.loadData`, `.renderContent`?**
  _High betweenness centrality (0.784) - this node is a cross-community bridge._
- **Why does `WorldbuildingArea` connect `WorldbuildingArea` to `CharactersView`?**
  _High betweenness centrality (0.389) - this node is a cross-community bridge._