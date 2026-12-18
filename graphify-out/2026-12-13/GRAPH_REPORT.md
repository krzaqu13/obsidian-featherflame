# Graph Report - featherflame  (2026-12-13)

## Corpus Check
- 121 files · ~127,589 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1466 nodes · 4746 edges · 47 communities (37 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 78 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8c084225`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StoryGraphView
- PlotGridView
- StructureManager
- BeatDefinition
- ManuscriptView
- CharactersView.ts
- BookConfig.ts
- FixStructureModal.ts
- BookConfigService.ts
- PlotGridReader
- bookSetupLogic.ts
- PlotGridReader.ts
- BookSetupView
- plotGridMappingLogic.ts
- QuickEditModal.ts
- beatSectionsLogic.ts
- FeatherFlameSidebarView
- BookSetupView.ts
- PlotGridBeatsView.ts
- openQuestionsLogic.ts
- ModalShell.ts
- SceneDetails.ts
- main.ts
- PlotGridArea
- FeatherFlamePlugin
- SceneReader
- QuickEditModal
- tabRegistry.ts
- Scene
- PlotGridState
- WritingBoard
- AreaId
- beatSectionEditorExtension.ts
- ArcDefinitionModal.ts
- WorldbuildingArea
- SubcolumnModal.ts
- FeatherFlameMainView
- getStatusCfg
- TimelineView
- BookCustomizeInlineView.ts
- CreateEntityModal.ts
- PlotGridDetailsView
- PlotGridView.ts
- FieldMappingModal
- DecisionForm
- WritingArea
- buildModalShell

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 120 edges
2. `StoryGraphView` - 82 edges
3. `PlotGridView` - 67 edges
4. `PlotGridState` - 45 edges
5. `ManuscriptView` - 43 edges
6. `Scene` - 39 edges
7. `cellValue()` - 38 edges
8. `BookSetupView` - 36 edges
9. `PlotGridReader` - 33 edges
10. `buildModalShell()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `FieldMappingModalOptions` --references--> `PlotGridFieldMapping`  [EXTRACTED]
  src/areas/writing/plotgrid/components/FieldMappingModal.ts → src/models/PlotGridMapping.ts
- `SecretBeatLinkProposal` --references--> `Beat`  [EXTRACTED]
  src/services/secretMatchingLogic.ts → src/models/Beat.ts
- `PlotlinesView` --references--> `FeatherFlamePlugin`  [EXTRACTED]
  src/areas/connections/PlotlinesView.ts → src/main.ts
- `FeatherFlameMainView` --references--> `PlotlinesView`  [EXTRACTED]
  src/views/FeatherFlameMainView.ts → src/areas/connections/PlotlinesView.ts
- `PlotGridArea` --references--> `PlotGridView`  [EXTRACTED]
  src/areas/plotgrid/PlotGridArea.ts → src/areas/writing/PlotGridView.ts

## Import Cycles
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 4-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 4-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 4-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 4-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 4-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 4-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/areas/writing/PlotGridView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 4-file cycle: `src/main.ts -> src/services/BookService.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`

## Communities (47 total, 10 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

### Community 1 - "PlotGridView"
Cohesion: 0.09
Nodes (5): GridCol, PlotGridMatrixViewCallbacks, PlotGridView, PlotGridColumnKind, PlotGridColumnRef

### Community 2 - "StructureManager"
Cohesion: 0.06
Nodes (35): BooksSettingsState, StoryBeatsSettings, createDefaultStoryBeatsSettings(), ALL_STRUCTURE_PRESETS, cloneStructureProfile(), createDefaultStructureSettings(), createProfileFromPreset(), DEFAULT_FIELD_MAP (+27 more)

### Community 3 - "BeatDefinition"
Cohesion: 0.06
Nodes (29): BeatDefinition, BeatLibraryCategory, BeatLibraryItem, BeatSourceKind, BeatSystemConfig, LoadedBeatTab, CLASSIC_DRAMATIC_BEATS, CLASSIC_DRAMATIC_DESC (+21 more)

### Community 4 - "ManuscriptView"
Cohesion: 0.09
Nodes (19): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+11 more)

### Community 5 - "CharactersView.ts"
Cohesion: 0.09
Nodes (28): CharactersView, ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, renderArcFoundationCards(), CreateEntityField, color(), columns() (+20 more)

### Community 6 - "BookConfig.ts"
Cohesion: 0.13
Nodes (13): ConfirmSubTab, FieldAnalysis, FieldFix, FileRepair, FileStatus, FixKind, FolderInfo, RepairPlan (+5 more)

### Community 8 - "BookConfigService.ts"
Cohesion: 0.12
Nodes (19): BookFileConfig, createEmptyBookConfig(), FileEntry, RoleAssignment, RoleSuggestion, ScanResult, BookConfigService, bookConfigToFrontmatter() (+11 more)

### Community 9 - "PlotGridReader"
Cohesion: 0.10
Nodes (24): parseEntryConfidence(), buildArcDefinitionMeta(), ParsedBeatBody, saveFrontmatterField(), canonicalFrontmatterKey(), findFrontmatterKeyChanges(), FrontmatterKeyChange, frontmatterValue() (+16 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.11
Nodes (32): analyzeSystemFields(), BOOK_CLASS_ALIASES, BOOK_CONFIG_KEYS, buildFieldCreationPlan(), buildFrontmatterDiff(), buildRepairPlan(), classifyFile(), DEFAULT_VALUES (+24 more)

### Community 11 - "PlotGridReader.ts"
Cohesion: 0.18
Nodes (35): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader(), addColumnResizeHandle(), addResizableTableColumns() (+27 more)

### Community 12 - "BookSetupView"
Cohesion: 0.20
Nodes (5): BookRole, BookSetupDraft, hasExistingBeatFiles(), safeFileName(), BookSetupView

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.10
Nodes (26): EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton, BEAT_STRUCTURAL_KEYS (+18 more)

### Community 14 - "QuickEditModal.ts"
Cohesion: 0.10
Nodes (39): CellEntryOptions, renderCellEntries(), EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList(), renderEmptyEntries() (+31 more)

### Community 15 - "beatSectionsLogic.ts"
Cohesion: 0.07
Nodes (57): Beat, BeatMappedAttribute, BeatSectionIssue, BeatSectionIssueKind, BeatStan, parseEntryStatusCode(), PlotGridFieldMapping, removeRecordKey() (+49 more)

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.12
Nodes (7): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, asList(), asText(), FeatherFlameSidebarView, linkAlias(), normalizePath()

### Community 17 - "BookSetupView.ts"
Cohesion: 0.13
Nodes (12): BOOK_ROLES, createEmptyDraft(), PreviewBeat, mergeAssignments(), pathBasename(), DEFAULT_ROLE_FOLDER, emptyFilesByRole(), SAMPLE_FILES (+4 more)

### Community 18 - "PlotGridBeatsView.ts"
Cohesion: 0.12
Nodes (26): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderTensionTempoBars(), TensionTempoOptions, renderValidationBoxList(), PlotGridBeatsViewCallbacks, renderPlotGridBeatsView() (+18 more)

### Community 19 - "openQuestionsLogic.ts"
Cohesion: 0.13
Nodes (27): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), PlotGridHeaderCallbacks, appendIssueActions(), PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, renderPlotGridOverview() (+19 more)

### Community 20 - "ModalShell.ts"
Cohesion: 0.13
Nodes (13): CreateAreaModal, CreateAreaOptions, createPropertyGrid(), createPropertyRow(), InlinePropSaveOptions, ModalSegmentItem, ModalShellOptions, PropRowSpec (+5 more)

### Community 21 - "SceneDetails.ts"
Cohesion: 0.20
Nodes (12): renderAutocompleteInput(), SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, BoardGroupBy, BoardMode, SceneStatus, STATUS_CONFIG (+4 more)

### Community 22 - "main.ts"
Cohesion: 0.13
Nodes (23): getActiveTab(), TabDef, TABS_BY_AREA, BeatSectionFillTarget, AREA_ORDER, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN (+15 more)

### Community 24 - "FeatherFlamePlugin"
Cohesion: 0.11
Nodes (3): FeatherFlameLayout, FeatherFlamePlugin, FeatherFlameSettingTab

### Community 26 - "QuickEditModal"
Cohesion: 0.18
Nodes (6): renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect(), QuickEditModal, PlotGridSelection, subcolumnLabelFor()

### Community 27 - "tabRegistry.ts"
Cohesion: 0.10
Nodes (18): renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId, fromCustomTabId() (+10 more)

### Community 28 - "Scene"
Cohesion: 0.30
Nodes (3): renderTagPillInput(), SceneDetails, Scene

### Community 29 - "PlotGridState"
Cohesion: 0.13
Nodes (3): PlotGridState, PlotGridCustomArea, PlotGridCustomAreaViewOptions

### Community 31 - "AreaId"
Cohesion: 0.30
Nodes (4): AreaId, AreaConfig, NavState, AreaManager

### Community 32 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (9): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget (+1 more)

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.16
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY, ConfirmModal, ArcDefinitionUpdate

### Community 35 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 37 - "getStatusCfg"
Cohesion: 0.23
Nodes (5): getSubplotColor(), PlotlinesSortMode, PlotlinesView, SUBPLOT_HUES, getStatusCfg()

### Community 39 - "BookCustomizeInlineView.ts"
Cohesion: 0.33
Nodes (5): ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal

### Community 40 - "CreateEntityModal.ts"
Cohesion: 0.27
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 43 - "PlotGridView.ts"
Cohesion: 0.13
Nodes (28): DecisionUnlockMigrationPlan, DrawerTabMode, PlotGridData, buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView() (+20 more)

### Community 45 - "DecisionForm"
Cohesion: 0.31
Nodes (3): DecisionModal, DecisionForm, DecisionWriter

### Community 49 - "buildModalShell"
Cohesion: 0.13
Nodes (6): DecisionUnlockMigrationModal, FillBeatSectionsModal, LinkSecretBeatsModal, buildModalShell(), createModalSection(), NormalizeFrontmatterKeysModal

## Knowledge Gaps
- **134 isolated node(s):** `SUBPLOT_HUES`, `PlotlinesSortMode`, `AnyColumn`, `MARGIN`, `ACT_COLORS` (+129 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BeatDefinition`, `ManuscriptView`, `CharactersView.ts`, `BookConfig.ts`, `BookConfigService.ts`, `PlotGridReader`, `BookSetupView`, `beatSectionsLogic.ts`, `FeatherFlameSidebarView`, `BookSetupView.ts`, `openQuestionsLogic.ts`, `SceneDetails.ts`, `main.ts`, `PlotGridArea`, `SceneReader`, `tabRegistry.ts`, `Scene`, `WritingBoard`, `AreaId`, `WorldbuildingArea`, `FeatherFlameMainView`, `getStatusCfg`, `TimelineView`, `BookCustomizeInlineView.ts`, `PlotGridDetailsView`, `PlotGridView.ts`, `DecisionForm`, `WritingArea`?**
  _High betweenness centrality (0.391) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView`, `WritingArea`, `SceneDetails.ts`, `main.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridView.ts`, `DecisionForm`, `beatSectionsLogic.ts`, `openQuestionsLogic.ts`, `PlotGridArea`, `FeatherFlamePlugin`, `QuickEditModal`, `PlotGridState`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **What connects `SUBPLOT_HUES`, `PlotlinesSortMode`, `AnyColumn` to the rest of the system?**
  _134 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.050997425997425995 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.08806963645673323 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05824561403508772 - nodes in this community are weakly interconnected._