# Graph Report - featherflame-plotgrid-ZGEmPs  (2026-12-27)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 557 nodes · 1663 edges · 31 communities (16 shown, 15 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 60 edges (avg confidence: 0.85)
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
- Community 12
- Community 13
- Community 15
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 27
- Community 28
- Community 29

## God Nodes (most connected - your core abstractions)
1. `PlotGridView` - 61 edges
2. `PlotGridState` - 44 edges
3. `cellValue()` - 35 edges
4. `PlotGridWriter` - 30 edges
5. `QuickEditModal` - 30 edges
6. `PlotGridReader` - 29 edges
7. `cellKey()` - 24 edges
8. `columnSubcolumns()` - 24 edges
9. `getEntryStatuses()` - 23 edges
10. `renderNotionTh()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `register()` --calls--> `columnSubcolumns()`  [EXTRACTED]
  src/areas/plotgrid/PlotGridView.ts → src/services/PlotGridReader.ts
- `PlotGridArea` --references--> `PlotGridView`  [EXTRACTED]
  src/areas/plotgrid/PlotGridArea.ts → src/areas/plotgrid/PlotGridView.ts
- `PlotGridView` --references--> `QuickEditModal`  [EXTRACTED]
  src/areas/plotgrid/PlotGridView.ts → src/areas/plotgrid/components/QuickEditModal.ts
- `PlotGridView` --references--> `PlotGridWriter`  [EXTRACTED]
  src/areas/plotgrid/PlotGridView.ts → src/areas/plotgrid/plotGridWriter.ts
- `PlotGridView` --references--> `PlotGridState`  [EXTRACTED]
  src/areas/plotgrid/PlotGridView.ts → src/areas/plotgrid/state/PlotGridState.ts

## Import Cycles
- None detected.

## Communities (31 total, 15 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.11
Nodes (47): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), attachMenu(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), draw() (+39 more)

### Community 1 - "Community 1"
Cohesion: 0.09
Nodes (22): register(), mappingCellKey(), toAttributeText(), toEntryValues(), beatBodyCache, CELL_PREFIXES, COLUMN_ORDER_KEYS, extractAlias() (+14 more)

### Community 2 - "Community 2"
Cohesion: 0.08
Nodes (39): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList() (+31 more)

### Community 3 - "Community 3"
Cohesion: 0.15
Nodes (6): QuickEditModal, commit(), submit(), submit(), PlotGridSelection, subcolumnLabelFor()

### Community 5 - "Community 5"
Cohesion: 0.12
Nodes (16): CreateAreaModal, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId (+8 more)

### Community 6 - "Community 6"
Cohesion: 0.11
Nodes (11): ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, CONFIDENCE_OPTIONS, CreateEntityOptions, HERO_KEYS, iconForField(), BeatCellMeta, PlotGridChangeResult (+3 more)

### Community 7 - "Community 7"
Cohesion: 0.14
Nodes (8): allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationIssue, ValidationResult, DrawerTabMode, PlotGridData

### Community 8 - "Community 8"
Cohesion: 0.15
Nodes (7): CreateAreaOptions, BeatSectionFillTarget, SubcolumnTarget, UnassignedBeatPreview, SubcolumnActionChoice, SubcolumnModalChoice, SubcolumnModalOptions

### Community 9 - "Community 9"
Cohesion: 0.13
Nodes (11): FieldMappingModal, asString(), CELL_PREFIXES, COLUMN_TYPES, detectBeatFields(), humanizeFieldName(), MAPPING_TYPES, normalizeAscii() (+3 more)

### Community 10 - "Community 10"
Cohesion: 0.16
Nodes (4): SubcolumnModal, runAdd(), GridCol, PlotGridMatrixViewCallbacks

### Community 13 - "Community 13"
Cohesion: 0.16
Nodes (4): renderConfidenceCounters(), appendIssueActions(), renderPlotGridOverview(), PlotGridDetailsView

### Community 15 - "Community 15"
Cohesion: 0.21
Nodes (6): PlotGridHeaderCallbacks, PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, PlotGridTabId, PlotGridDecisionsViewCallbacks, renderDecisionsView()

### Community 17 - "Community 17"
Cohesion: 0.22
Nodes (6): EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES

### Community 18 - "Community 18"
Cohesion: 0.39
Nodes (6): CreateEntityField, color(), columns(), EntityFieldDefaults, EntitySpec, getEntitySpec()

### Community 19 - "Community 19"
Cohesion: 0.36
Nodes (6): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec

### Community 22 - "Community 22"
Cohesion: 0.43
Nodes (4): renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder()

## Knowledge Gaps
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PlotGridView` connect `Community 12` to `Community 0`, `Community 1`, `Community 3`, `Community 4`, `Community 5`, `Community 6`, `Community 7`, `Community 10`, `Community 11`, `Community 14`, `Community 15`, `Community 16`, `Community 21`, `Community 26`, `Community 30`?**
  _High betweenness centrality (0.170) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.10704225352112676 - nodes in this community are weakly interconnected._
- **Why does `PlotGridState` connect `Community 0` to `Community 2`, `Community 5`, `Community 6`, `Community 7`, `Community 12`, `Community 13`, `Community 15`, `Community 16`, `Community 19`, `Community 22`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.09494949494949495 - nodes in this community are weakly interconnected._
- **Why does `PlotGridWriter` connect `Community 4` to `Community 6`, `Community 12`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.07541478129713423 - nodes in this community are weakly interconnected._
- **Should `Community 5` be split into smaller, more focused modules?**
  _Cohesion score 0.12 - nodes in this community are weakly interconnected._