# Graph Report - writing  (2026-12-18)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 579 nodes · 1531 edges · 19 communities (14 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `54972a91`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- PlotGridState
- StoryGraphView
- ManuscriptView
- TimelineView
- PlotGridView
- PlotGridView.ts
- ModalShell.ts
- PlotGridDrawer.ts
- beatSectionEditorExtension.ts
- QuickEditModal
- WritingBoard
- QuickEditModal.ts
- createPropertyGrid
- SubcolumnModal.ts
- ArcDefinitionModal.ts
- CreateEntityModal.ts
- PlotGridOverview.ts
- FieldMappingModal
- FillBeatSectionsModal

## God Nodes (most connected - your core abstractions)
1. `StoryGraphView` - 75 edges
2. `PlotGridView` - 57 edges
3. `PlotGridState` - 41 edges
4. `ManuscriptView` - 40 edges
5. `QuickEditModal` - 30 edges
6. `buildModalShell()` - 27 edges
7. `renderNotionTh()` - 22 edges
8. `createPropertyGrid()` - 22 edges
9. `createPropertyRow()` - 22 edges
10. `createModalSection()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `PlotGridView` --references--> `PlotGridState`  [EXTRACTED]
  PlotGridView.ts → plotgrid/state/PlotGridState.ts
- `WritingArea` --references--> `StoryGraphView`  [EXTRACTED]
  WritingArea.ts → StoryGraphView.ts
- `WritingBoard` --references--> `SceneDetails`  [EXTRACTED]
  WritingBoard.ts → SceneDetails.ts
- `WritingArea` --references--> `ManuscriptView`  [EXTRACTED]
  WritingArea.ts → ManuscriptView.ts
- `PlotGridView` --references--> `QuickEditModal`  [EXTRACTED]
  PlotGridView.ts → plotgrid/components/QuickEditModal.ts

## Import Cycles
- None detected.

## Communities (19 total, 5 thin omitted)

### Community 0 - "PlotGridState"
Cohesion: 0.07
Nodes (56): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader() (+48 more)

### Community 2 - "ManuscriptView"
Cohesion: 0.08
Nodes (19): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+11 more)

### Community 3 - "TimelineView"
Cohesion: 0.06
Nodes (15): ConfirmModal, renderAutocompleteInput(), renderTagPillInput(), SceneDetails, SceneDetailsCallbacks, ACT_COLORS, ConnectionItem, LayerFlag (+7 more)

### Community 4 - "PlotGridView"
Cohesion: 0.10
Nodes (3): GridCol, PlotGridMatrixViewCallbacks, PlotGridView

### Community 5 - "PlotGridView.ts"
Cohesion: 0.09
Nodes (30): CreateAreaModal, CreateAreaOptions, CreateEntityField, EditableFieldType, PlotGridHeaderCallbacks, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu() (+22 more)

### Community 6 - "ModalShell.ts"
Cohesion: 0.12
Nodes (15): DecisionModal, BeatSectionFillTarget, LinkSecretBeatsModal, buildModalShell(), closeActiveSelectMenus(), createModalSection(), InlinePropSaveOptions, ModalShellOptions (+7 more)

### Community 7 - "PlotGridDrawer.ts"
Cohesion: 0.14
Nodes (22): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList(), renderEmptyEntries() (+14 more)

### Community 8 - "beatSectionEditorExtension.ts"
Cohesion: 0.10
Nodes (9): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), ConfidenceIconWidget, createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo (+1 more)

### Community 11 - "QuickEditModal.ts"
Cohesion: 0.12
Nodes (15): EntryEditCallbacks, EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton (+7 more)

### Community 12 - "createPropertyGrid"
Cohesion: 0.41
Nodes (5): createPropertyGrid(), createPropertyRow(), renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect()

### Community 13 - "SubcolumnModal.ts"
Cohesion: 0.17
Nodes (5): SubcolumnActionChoice, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 14 - "ArcDefinitionModal.ts"
Cohesion: 0.24
Nodes (4): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, CONFIDENCE_OPTIONS

### Community 15 - "CreateEntityModal.ts"
Cohesion: 0.27
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 16 - "PlotGridOverview.ts"
Cohesion: 0.36
Nodes (7): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), appendIssueActions(), PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, renderPlotGridOverview()

## Knowledge Gaps
- **65 isolated node(s):** `CellEntryOptions`, `NotionThOptions`, `SecretChipOptions`, `TensionTempoOptions`, `DrawerTabMode` (+60 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StoryGraphView` connect `StoryGraphView` to `TimelineView`?**
  _High betweenness centrality (0.222) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridState`, `QuickEditModal`, `PlotGridView.ts`?**
  _High betweenness centrality (0.127) - this node is a cross-community bridge._
- **Why does `ManuscriptView` connect `ManuscriptView` to `TimelineView`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **What connects `CellEntryOptions`, `NotionThOptions`, `SecretChipOptions` to the rest of the system?**
  _65 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PlotGridState` be split into smaller, more focused modules?**
  _Cohesion score 0.06544566544566545 - nodes in this community are weakly interconnected._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.07382039573820395 - nodes in this community are weakly interconnected._
- **Should `ManuscriptView` be split into smaller, more focused modules?**
  _Cohesion score 0.08299240210403273 - nodes in this community are weakly interconnected._