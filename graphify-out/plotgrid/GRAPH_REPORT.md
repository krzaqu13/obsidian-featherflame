# Graph Report - featherflame-plotgrid-MMcCp4  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 520 nodes · 1572 edges · 25 communities (14 shown, 11 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 55 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22

## God Nodes (most connected - your core abstractions)
1. `PlotGridView` - 58 edges
2. `PlotGridState` - 41 edges
3. `cellValue()` - 35 edges
4. `PlotGridWriter` - 30 edges
5. `QuickEditModal` - 30 edges
6. `PlotGridReader` - 29 edges
7. `cellKey()` - 24 edges
8. `columnSubcolumns()` - 24 edges
9. `getEntryStatuses()` - 23 edges
10. `renderNotionTh()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `PlotGridDecisionsViewCallbacks` --references--> `PlotGridTabId`  [EXTRACTED]
  src/areas/writing/plotgrid/views/PlotGridDecisionsView.ts → src/areas/writing/plotgrid/tabRegistry.ts
- `register()` --calls--> `columnSubcolumns()`  [EXTRACTED]
  src/areas/writing/PlotGridView.ts → src/services/PlotGridReader.ts
- `PlotGridView` --references--> `QuickEditModal`  [EXTRACTED]
  src/areas/writing/PlotGridView.ts → src/areas/writing/plotgrid/components/QuickEditModal.ts
- `PlotGridView` --references--> `PlotGridState`  [EXTRACTED]
  src/areas/writing/PlotGridView.ts → src/areas/writing/plotgrid/state/PlotGridState.ts
- `PlotGridView` --references--> `PlotGridTabId`  [EXTRACTED]
  src/areas/writing/PlotGridView.ts → src/areas/writing/plotgrid/tabRegistry.ts

## Import Cycles
- None detected.

## Communities (25 total, 11 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.13
Nodes (43): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), attachMenu(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), draw() (+35 more)

### Community 1 - "Community 1"
Cohesion: 0.07
Nodes (42): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList() (+34 more)

### Community 2 - "Community 2"
Cohesion: 0.10
Nodes (19): register(), beatBodyCache, CELL_PREFIXES, COLUMN_ORDER_KEYS, extractAlias(), extractSecretIds(), fmNumber(), fmString() (+11 more)

### Community 3 - "Community 3"
Cohesion: 0.07
Nodes (22): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), appendIssueActions(), QUESTION_KIND_LABELS, renderPlotGridOverview(), DrawerTabMode, PlotGridData (+14 more)

### Community 4 - "Community 4"
Cohesion: 0.10
Nodes (18): PlotGridHeaderCallbacks, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), PlotGridOverviewCallbacks, PlotGridState, buildPlotGridTabs() (+10 more)

### Community 5 - "Community 5"
Cohesion: 0.15
Nodes (6): QuickEditModal, commit(), submit(), submit(), PlotGridSelection, subcolumnLabelFor()

### Community 8 - "Community 8"
Cohesion: 0.11
Nodes (10): EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, BeatSectionFillTarget, MoveUnassignedEntriesModal (+2 more)

### Community 9 - "Community 9"
Cohesion: 0.16
Nodes (4): SubcolumnModal, GridCol, PlotGridMatrixViewCallbacks, runAdd()

### Community 10 - "Community 10"
Cohesion: 0.14
Nodes (4): invalidateBeatSectionCache(), PlotGridChangeResult, PlotGridColumnKind, PlotGridColumnRef

### Community 13 - "Community 13"
Cohesion: 0.20
Nodes (4): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, CONFIDENCE_OPTIONS

### Community 14 - "Community 14"
Cohesion: 0.17
Nodes (5): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 15 - "Community 15"
Cohesion: 0.24
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 16 - "Community 16"
Cohesion: 0.25
Nodes (3): CreateAreaModal, CreateAreaOptions, slugifyAreaName()

### Community 17 - "Community 17"
Cohesion: 0.39
Nodes (6): CreateEntityField, color(), columns(), EntityFieldDefaults, EntitySpec, getEntitySpec()

## Knowledge Gaps
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PlotGridView` connect `Community 6` to `Community 2`, `Community 3`, `Community 4`, `Community 5`, `Community 7`, `Community 9`, `Community 10`, `Community 11`, `Community 12`, `Community 19`, `Community 23`, `Community 24`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.12896174863387977 - nodes in this community are weakly interconnected._
- **Why does `PlotGridWriter` connect `Community 7` to `Community 6`, `Community 10`?**
  _High betweenness centrality (0.084) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.06836055656382335 - nodes in this community are weakly interconnected._
- **Why does `PlotGridState` connect `Community 4` to `Community 0`, `Community 1`, `Community 3`, `Community 6`, `Community 10`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.10030165912518854 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.07373737373737374 - nodes in this community are weakly interconnected._