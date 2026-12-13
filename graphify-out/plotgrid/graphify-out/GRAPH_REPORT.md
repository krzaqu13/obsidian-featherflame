# Graph Report - plotgrid  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 261 nodes · 531 edges · 18 communities (11 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c6c7d22e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PlotGridMatrixView.ts
- PlotGridState
- PlotGridDrawer.ts
- tabRegistry.ts
- SubcolumnModal.ts
- entitySpecs.ts
- FieldMappingModal.ts
- ArcDefinitionModal
- renderSecretChip
- FixStructureModal
- FillBeatSectionsModal
- MoveUnassignedEntriesModal
- PlotGridCharactersView.ts
- DecisionUnlockMigrationModal
- DecisionModal
- LinkSecretBeatsModal
- NormalizeFrontmatterKeysModal
- QuickEditModal

## God Nodes (most connected - your core abstractions)
1. `PlotGridState` - 39 edges
2. `renderNotionTh()` - 22 edges
3. `addResizableTableColumns()` - 17 edges
4. `addCtrlWheelZoom()` - 17 edges
5. `renderCellEntriesInteractive()` - 16 edges
6. `PlotGridTabId` - 12 edges
7. `ColumnMenuCallback` - 11 edges
8. `openColumnMenuFromHeader()` - 11 edges
9. `renderSecretChip()` - 11 edges
10. `renderPlotGridDrawer()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `renderDecisionsView()` --calls--> `renderNotionTh()`  [EXTRACTED]
  views/PlotGridDecisionsView.ts → components/NotionTableHeader.ts
- `PlotGridArcsViewCallbacks` --references--> `ColumnMenuCallback`  [EXTRACTED]
  views/PlotGridArcsView.ts → components/ColumnHeaderMenu.ts
- `PlotGridMechanicsViewCallbacks` --references--> `ColumnMenuCallback`  [EXTRACTED]
  views/PlotGridMechanicsView.ts → components/ColumnHeaderMenu.ts
- `PlotGridSubplotsViewCallbacks` --references--> `ColumnMenuCallback`  [EXTRACTED]
  views/PlotGridSubplotsView.ts → components/ColumnHeaderMenu.ts
- `PlotGridMatrixViewCallbacks` --references--> `GridCol`  [EXTRACTED]
  views/PlotGridMatrixView.ts → state/PlotGridState.ts

## Import Cycles
- None detected.

## Communities (18 total, 7 thin omitted)

### Community 0 - "PlotGridMatrixView.ts"
Cohesion: 0.13
Nodes (36): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader() (+28 more)

### Community 1 - "PlotGridState"
Cohesion: 0.10
Nodes (17): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), PlotGridHeaderCallbacks, appendIssueActions(), PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, renderPlotGridOverview() (+9 more)

### Community 2 - "PlotGridDrawer.ts"
Cohesion: 0.13
Nodes (24): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList() (+16 more)

### Community 3 - "tabRegistry.ts"
Cohesion: 0.14
Nodes (17): CreateAreaModal, CreateAreaOptions, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS (+9 more)

### Community 4 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 5 - "entitySpecs.ts"
Cohesion: 0.20
Nodes (8): CreateEntityField, CreateEntityModal, CreateEntityOptions, color(), columns(), EntityFieldDefaults, EntitySpec, getEntitySpec()

### Community 6 - "FieldMappingModal.ts"
Cohesion: 0.18
Nodes (7): EVENTS, FieldMappingColumnOption, FieldMappingModal, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES

### Community 7 - "ArcDefinitionModal"
Cohesion: 0.23
Nodes (4): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY

### Community 8 - "renderSecretChip"
Cohesion: 0.36
Nodes (7): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder()

### Community 11 - "MoveUnassignedEntriesModal"
Cohesion: 0.29
Nodes (3): MoveUnassignedEntriesModal, SubcolumnTarget, UnassignedBeatPreview

### Community 12 - "PlotGridCharactersView.ts"
Cohesion: 0.43
Nodes (6): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec

## Knowledge Gaps
- **44 isolated node(s):** `CellEntryOptions`, `NotionThOptions`, `TensionTempoOptions`, `PlotGridBeatsViewCallbacks`, `PlotGridScenesViewCallbacks` (+39 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `PlotGridState` connect `PlotGridState` to `PlotGridMatrixView.ts`, `PlotGridDrawer.ts`, `tabRegistry.ts`, `renderSecretChip`, `PlotGridCharactersView.ts`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **Why does `PlotGridTabId` connect `PlotGridState` to `PlotGridDrawer.ts`, `tabRegistry.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Why does `renderNotionTh()` connect `PlotGridMatrixView.ts` to `renderSecretChip`, `PlotGridState`, `PlotGridCharactersView.ts`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `addCtrlWheelZoom()` (e.g. with `.getZoom()` and `.zoomIn()`) actually correct?**
  _`addCtrlWheelZoom()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CellEntryOptions`, `NotionThOptions`, `TensionTempoOptions` to the rest of the system?**
  _44 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PlotGridMatrixView.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13254901960784313 - nodes in this community are weakly interconnected._
- **Should `PlotGridState` be split into smaller, more focused modules?**
  _Cohesion score 0.09841269841269841 - nodes in this community are weakly interconnected._