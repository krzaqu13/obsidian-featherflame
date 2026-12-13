# Graph Report - connections  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 15 nodes · 25 edges · 3 communities (2 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c6c7d22e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PlotlinesView
- PlotlinesView.ts

## God Nodes (most connected - your core abstractions)
1. `PlotlinesView` - 11 edges
2. `getSubplotColor()` - 2 edges
3. `PlotlinesSortMode` - 1 edges
4. `SUBPLOT_HUES` - 1 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (3 total, 1 thin omitted)

### Community 1 - "PlotlinesView.ts"
Cohesion: 0.40
Nodes (3): getSubplotColor(), PlotlinesSortMode, SUBPLOT_HUES

## Knowledge Gaps
- **2 isolated node(s):** `PlotlinesSortMode`, `SUBPLOT_HUES`
  These have ≤1 connection - possible missing edges or undocumented components.
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PlotlinesView` connect `PlotlinesView` to `PlotlinesView.ts`, `.buildTopbarControls`?**
  _High betweenness centrality (0.665) - this node is a cross-community bridge._
- **What connects `PlotlinesSortMode`, `SUBPLOT_HUES` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._