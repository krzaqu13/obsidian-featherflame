# Graph Report - writing  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 289 nodes · 666 edges · 14 communities (8 shown, 6 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 2 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c6c7d22e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PlotGridView
- ManuscriptView
- SceneDetails
- StoryGraphView
- actChapter.ts
- WritingBoard
- beatSectionEditorExtension.ts
- TimelineView
- PlotGridValidator.ts
- WritingArea

## God Nodes (most connected - your core abstractions)
1. `StoryGraphView` - 75 edges
2. `PlotGridView` - 57 edges
3. `ManuscriptView` - 40 edges
4. `WritingBoard` - 20 edges
5. `TimelineView` - 19 edges
6. `SceneDetails` - 16 edges
7. `WritingArea` - 12 edges
8. `buildFormattingToolbar()` - 10 edges
9. `getActDisplayLabel()` - 7 edges
10. `compareActChapter()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `WritingArea` --references--> `ManuscriptView`  [EXTRACTED]
  WritingArea.ts → ManuscriptView.ts
- `WritingArea` --references--> `StoryGraphView`  [EXTRACTED]
  WritingArea.ts → StoryGraphView.ts
- `WritingArea` --references--> `TimelineView`  [EXTRACTED]
  WritingArea.ts → TimelineView.ts
- `TimelineView` --references--> `SceneDetails`  [EXTRACTED]
  TimelineView.ts → SceneDetails.ts
- `WritingBoard` --references--> `SceneDetails`  [EXTRACTED]
  WritingBoard.ts → SceneDetails.ts

## Import Cycles
- None detected.

## Communities (14 total, 6 thin omitted)

### Community 2 - "SceneDetails"
Cohesion: 0.11
Nodes (12): renderAutocompleteInput(), renderTagPillInput(), SceneDetails, SceneDetailsCallbacks, ACT_COLORS, ConnectionItem, LayerFlag, MARGIN (+4 more)

### Community 4 - "actChapter.ts"
Cohesion: 0.17
Nodes (18): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+10 more)

### Community 7 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (8): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget

### Community 9 - "PlotGridValidator.ts"
Cohesion: 0.21
Nodes (7): allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationIssue, ValidationResult, ConfirmModal

## Knowledge Gaps
- **17 isolated node(s):** `SceneDetailsCallbacks`, `ConnectionItem`, `LayerFlag`, `SwimlaneGroupBy`, `TimelineOrder` (+12 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StoryGraphView` connect `StoryGraphView` to `SceneDetails`, `.buildChart`, `.renderBars`, `.applyFilters`, `WritingArea`, `.selectBeat`?**
  _High betweenness centrality (0.398) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridValidator.ts`?**
  _High betweenness centrality (0.316) - this node is a cross-community bridge._
- **Why does `ManuscriptView` connect `ManuscriptView` to `SceneDetails`, `actChapter.ts`, `WritingArea`?**
  _High betweenness centrality (0.218) - this node is a cross-community bridge._
- **What connects `SceneDetailsCallbacks`, `ConnectionItem`, `LayerFlag` to the rest of the system?**
  _17 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.09586466165413533 - nodes in this community are weakly interconnected._
- **Should `ManuscriptView` be split into smaller, more focused modules?**
  _Cohesion score 0.1422475106685633 - nodes in this community are weakly interconnected._
- **Should `SceneDetails` be split into smaller, more focused modules?**
  _Cohesion score 0.10582010582010581 - nodes in this community are weakly interconnected._