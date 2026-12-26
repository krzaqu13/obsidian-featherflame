# Graph Report - featherflame-worldbuilding-dh5HTD  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 112 nodes · 273 edges · 10 communities (4 shown, 6 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 3
- Community 5
- Community 6
- Community 8
- Community 9

## God Nodes (most connected - your core abstractions)
1. `CharactersView` - 29 edges
2. `renderArcChartCanvas()` - 11 edges
3. `buildStandaloneArcChartSvg()` - 10 edges
4. `renderArcStudioLayout()` - 9 edges
5. `WorldbuildingArea` - 8 edges
6. `extractArcPoints()` - 7 edges
7. `extractMetricPoints()` - 7 edges
8. `buildPixelPaths()` - 6 edges
9. `axisValueToYPercent()` - 6 edges
10. `renderStudioBeatInspector()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `CharactersView` --references--> `CharactersStudioSelection`  [EXTRACTED]
  src/areas/worldbuilding/CharactersView.ts → src/areas/worldbuilding/characterArcs/arcStudioTypes.ts
- `CharactersView` --references--> `ArcStudioMode`  [EXTRACTED]
  src/areas/worldbuilding/CharactersView.ts → src/areas/worldbuilding/characterArcs/StudioHeaderBar.ts
- `WorldbuildingArea` --references--> `CharactersView`  [EXTRACTED]
  src/areas/worldbuilding/WorldbuildingArea.ts → src/areas/worldbuilding/CharactersView.ts
- `xForBeat()` --calls--> `beatCenterX()`  [EXTRACTED]
  src/areas/worldbuilding/characterArcs/arcChartExport.ts → src/areas/worldbuilding/characterArcs/arcStudioColors.ts
- `renderArcStudioLayout()` --calls--> `renderArcChartCanvas()`  [EXTRACTED]
  src/areas/worldbuilding/characterArcs/ArcStudioLayout.ts → src/areas/worldbuilding/characterArcs/ArcChartSVG.ts

## Import Cycles
- None detected.

## Communities (10 total, 6 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.19
Nodes (19): ArcChartExportOptions, buildPixelPaths(), buildStandaloneArcChartSvg(), xForBeat(), downloadArcChartSvg(), escapeXml(), ArcChartCanvasOptions, createSvgPath() (+11 more)

### Community 1 - "Community 1"
Cohesion: 0.14
Nodes (13): ArcAnchorsGridOptions, renderArcAnchorsGrid(), ArcInspectorStepperOptions, renderArcInspectorStepper(), STEP_VALUES, stepBackground(), getAnchorColorVar(), getAnchorHex() (+5 more)

### Community 5 - "Community 5"
Cohesion: 0.43
Nodes (4): ArcStudioLayoutOptions, ArcStudioSidebarBridge, CharactersStudioSelection, ArcStudioMode

### Community 6 - "Community 6"
Cohesion: 0.38
Nodes (6): renderArcStudioLayout(), ChartToolbarOptions, renderChartStatsRow(), renderChartToolbar(), renderStudioHeaderBar(), StudioHeaderBarOptions

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `CharactersView` connect `Community 3` to `Community 2`, `Community 4`, `Community 5`, `Community 7`, `Community 8`?**
  _High betweenness centrality (0.357) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `WorldbuildingArea` connect `Community 8` to `Community 2`, `Community 3`, `Community 7`?**
  _High betweenness centrality (0.068) - this node is a cross-community bridge._
- **Why does `renderArcStudioLayout()` connect `Community 6` to `Community 0`, `Community 1`, `Community 2`, `Community 4`, `Community 5`, `Community 9`?**
  _High betweenness centrality (0.059) - this node is a cross-community bridge._