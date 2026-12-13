# Graph Report - featherflame  (2026-12-13)

## Corpus Check
- 120 files · ~118,526 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1424 nodes · 4451 edges · 50 communities (40 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 78 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c6c7d22e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StoryGraphView
- PlotGridView
- StructureManager
- BeatDefinition
- ManuscriptView
- PlotGridReader.ts
- CharactersView
- beatSectionsLogic.ts
- BookConfigService.ts
- PlotGridReader
- bookSetupLogic.ts
- cellValue
- BookSetupView
- plotGridMappingLogic.ts
- PlotGridDrawer.ts
- PlotGridWriter
- FeatherFlameSidebarView
- BookSetupView.ts
- Secret.ts
- Decision.ts
- FeatherFlameMainView.ts
- main.ts
- FeatherFlameSidebarView.ts
- PlotGridView.ts
- FeatherFlamePlugin
- SceneReader
- BookConfig.ts
- ProjectManager
- PlotGridMatrixView.ts
- PlotGridState
- WritingBoard
- AreaId
- beatSectionEditorExtension.ts
- ArcDefinitionModal.ts
- PlotGridOverview.ts
- SubcolumnModal.ts
- FeatherFlameMainView
- PlotlinesView
- TimelineView
- BookCustomizeInlineView.ts
- PlotGridDecisionsView.ts
- Beat.ts
- Scene
- frontmatterKeys.ts
- PlotGridArea
- PlotGridDetailsView
- WritingArea
- MoveUnassignedEntriesModal
- FixStructureModal
- FillBeatSectionsModal

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 120 edges
2. `StoryGraphView` - 82 edges
3. `PlotGridView` - 66 edges
4. `PlotGridState` - 45 edges
5. `ManuscriptView` - 43 edges
6. `Scene` - 39 edges
7. `BookSetupView` - 36 edges
8. `cellValue()` - 34 edges
9. `PlotGridReader` - 33 edges
10. `BookConfigService` - 32 edges

## Surprising Connections (you probably didn't know these)
- `CellEntryOptions` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/CellEntryRenderer.ts → src/models/EntryConfidence.ts
- `EntryEditCallbacks` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/EditableEntryList.ts → src/models/EntryConfidence.ts
- `EntryListOptions` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/EditableEntryList.ts → src/models/EntryConfidence.ts
- `PlotGridOverviewCallbacks` --references--> `PlotGridTabId`  [EXTRACTED]
  src/areas/writing/plotgrid/components/PlotGridOverview.ts → src/areas/writing/plotgrid/tabRegistry.ts
- `PlotGridDecisionsViewCallbacks` --references--> `PlotGridTabId`  [EXTRACTED]
  src/areas/writing/plotgrid/views/PlotGridDecisionsView.ts → src/areas/writing/plotgrid/tabRegistry.ts

## Import Cycles
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 4-file cycle: `src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/views/books/BeatsPreviewHelper.ts -> src/settings.ts`
- 4-file cycle: `src/areas/writing/TimelineView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts -> src/areas/writing/TimelineView.ts`
- 4-file cycle: `src/areas/worldbuilding/CharactersView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts -> src/areas/worldbuilding/CharactersView.ts`
- 4-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/main.ts`
- 4-file cycle: `src/areas/writing/SceneDetails.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts -> src/areas/writing/SceneDetails.ts`
- 4-file cycle: `src/areas/writing/WritingArea.ts -> src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 4-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 4-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 4-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`

## Communities (50 total, 10 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

### Community 1 - "PlotGridView"
Cohesion: 0.06
Nodes (24): CreateAreaModal, CreateAreaOptions, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), GridCol, buildPlotGridTabs() (+16 more)

### Community 2 - "StructureManager"
Cohesion: 0.06
Nodes (35): BooksSettingsState, StoryBeatsSettings, createDefaultStoryBeatsSettings(), ALL_STRUCTURE_PRESETS, cloneStructureProfile(), createDefaultStructureSettings(), createProfileFromPreset(), DEFAULT_FIELD_MAP (+27 more)

### Community 3 - "BeatDefinition"
Cohesion: 0.06
Nodes (28): BeatDefinition, BeatLibraryCategory, BeatLibraryItem, BeatSourceKind, BeatSystemConfig, LoadedBeatTab, CLASSIC_DRAMATIC_BEATS, CLASSIC_DRAMATIC_DESC (+20 more)

### Community 4 - "ManuscriptView"
Cohesion: 0.08
Nodes (19): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+11 more)

### Community 5 - "PlotGridReader.ts"
Cohesion: 0.08
Nodes (46): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, renderArcFoundationCards(), PlotGridData, AnyColumn, ValidationResult, Arc (+38 more)

### Community 6 - "CharactersView"
Cohesion: 0.08
Nodes (14): CharactersView, CreateEntityField, CreateEntityModal, CreateEntityOptions, color(), columns(), EntityFieldDefaults, EntitySpec (+6 more)

### Community 7 - "beatSectionsLogic.ts"
Cohesion: 0.09
Nodes (50): ALIASES, CODE_TO_CONFIDENCE, DEFAULT_ENTRY_CONFIDENCE, ENTRY_STATUS_PREFIX, EntryConfidence, parseEntryStatusCode(), weakestConfidence(), buildSectionId() (+42 more)

### Community 8 - "BookConfigService.ts"
Cohesion: 0.12
Nodes (16): BookFileConfig, createEmptyBookConfig(), FileEntry, FolderInfo, RoleAssignment, RoleSuggestion, ScanResult, BookConfigService (+8 more)

### Community 9 - "PlotGridReader"
Cohesion: 0.13
Nodes (15): PlotGridReaderOptions, frontmatterValue(), mappingCellKey(), toAttributeText(), toEntryValues(), extractAlias(), extractSecretIds(), fmNumber() (+7 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.10
Nodes (36): analyzeSystemFields(), BOOK_CLASS_ALIASES, BOOK_CONFIG_KEYS, bookConfigToFrontmatter(), buildFieldCreationPlan(), buildRepairPlan(), classifyFile(), DEFAULT_VALUES (+28 more)

### Community 11 - "cellValue"
Cohesion: 0.22
Nodes (29): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader() (+21 more)

### Community 12 - "BookSetupView"
Cohesion: 0.20
Nodes (5): BookRole, BookSetupDraft, hasExistingBeatFiles(), safeFileName(), BookSetupView

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.11
Nodes (24): EVENTS, FieldMappingColumnOption, FieldMappingModal, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, BEAT_STRUCTURAL_KEYS (+16 more)

### Community 14 - "PlotGridDrawer.ts"
Cohesion: 0.13
Nodes (24): EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList(), renderEmptyEntries(), renderEntryGroups(), EditableFieldHost (+16 more)

### Community 15 - "PlotGridWriter"
Cohesion: 0.24
Nodes (4): Beat, formatPodkolumnaEntry(), parsePodkolumnyList(), PlotGridWriter

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.14
Nodes (4): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, FeatherFlameSidebarView, normalizePath()

### Community 17 - "BookSetupView.ts"
Cohesion: 0.13
Nodes (12): BOOK_ROLES, createEmptyDraft(), PreviewBeat, mergeAssignments(), pathBasename(), DEFAULT_ROLE_FOLDER, emptyFilesByRole(), SAMPLE_FILES (+4 more)

### Community 18 - "Secret.ts"
Cohesion: 0.16
Nodes (19): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder(), SECRET_EVENT_CHIP_LABELS (+11 more)

### Community 19 - "Decision.ts"
Cohesion: 0.13
Nodes (8): DecisionModal, DecisionUnlockMigrationModal, DecisionUnlockMigrationPlan, DECISION_STATUS_LABELS, DECISION_STATUS_ORDER, DecisionForm, DecisionStatus, DecisionWriter

### Community 20 - "FeatherFlameMainView.ts"
Cohesion: 0.19
Nodes (6): getActiveTab(), TabDef, TABS_BY_AREA, WorldbuildingArea, BoardGroupBy, BoardMode

### Community 21 - "main.ts"
Cohesion: 0.20
Nodes (12): BeatSectionFillTarget, SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, CharactersFocusTarget, getStatusCfg(), SceneStatus, STATUS_CONFIG (+4 more)

### Community 22 - "FeatherFlameSidebarView.ts"
Cohesion: 0.12
Nodes (21): AREA_ORDER, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY, FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE (+13 more)

### Community 23 - "PlotGridView.ts"
Cohesion: 0.18
Nodes (15): EditableFieldType, PlotGridHeaderCallbacks, QuickEditModalOptions, PlotGridDrawerCallbacks, DrawerTabMode, PlotGridSelection, PlotGridTabId, buildRoleColumns() (+7 more)

### Community 24 - "FeatherFlamePlugin"
Cohesion: 0.14
Nodes (3): FeatherFlamePlugin, FeatherFlameSettingTab, BeatStage

### Community 26 - "BookConfig.ts"
Cohesion: 0.14
Nodes (13): ConfirmSubTab, FieldAnalysis, FieldFix, FileRepair, FileStatus, FixKind, RepairPlan, ROLE_DEFS (+5 more)

### Community 27 - "ProjectManager"
Cohesion: 0.19
Nodes (3): FeatherFlameProject, ProjectManager, BookCustomizeInlineView

### Community 28 - "PlotGridMatrixView.ts"
Cohesion: 0.20
Nodes (14): addColumnResizeHandle(), ResizableColumn, ResizableColumnBinding, tableVisualScale(), renderTensionTempoBars(), TensionTempoOptions, PlotGridBeatsViewCallbacks, renderPlotGridBeatsView() (+6 more)

### Community 31 - "AreaId"
Cohesion: 0.30
Nodes (4): AreaId, AreaConfig, NavState, AreaManager

### Community 32 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (8): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.15
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY, ConfirmModal, ArcDefinitionUpdate

### Community 34 - "PlotGridOverview.ts"
Cohesion: 0.18
Nodes (12): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), appendIssueActions(), PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, renderPlotGridOverview(), ValidationIssue (+4 more)

### Community 35 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 37 - "PlotlinesView"
Cohesion: 0.24
Nodes (4): getSubplotColor(), PlotlinesSortMode, PlotlinesView, SUBPLOT_HUES

### Community 39 - "BookCustomizeInlineView.ts"
Cohesion: 0.24
Nodes (6): ProjectsData, ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal

### Community 40 - "PlotGridDecisionsView.ts"
Cohesion: 0.27
Nodes (12): PlotGridDecisionsViewCallbacks, renderDecisionsView(), allSecretIds(), kindsOfSecret(), validatePlotGrid(), buildDecisionGraphLayers(), computeSupersededMap(), findDecisionById() (+4 more)

### Community 41 - "Beat.ts"
Cohesion: 0.18
Nodes (6): LinkSecretBeatsModal, BeatMappedAttribute, BeatSectionIssue, BeatSectionIssueKind, BeatStan, ParsedBeatBody

### Community 42 - "Scene"
Cohesion: 0.30
Nodes (4): renderAutocompleteInput(), renderTagPillInput(), SceneDetails, Scene

### Community 43 - "frontmatterKeys.ts"
Cohesion: 0.21
Nodes (7): NormalizeFrontmatterKeysModal, saveFrontmatterField(), canonicalFrontmatterKey(), findFrontmatterKeyChanges(), FrontmatterKeyChange, FrontmatterKeyFilePlan, KEY_ALIASES_BY_CLASS

### Community 47 - "MoveUnassignedEntriesModal"
Cohesion: 0.29
Nodes (3): MoveUnassignedEntriesModal, SubcolumnTarget, UnassignedBeatPreview

## Knowledge Gaps
- **126 isolated node(s):** `SUBPLOT_HUES`, `PlotlinesSortMode`, `AnyColumn`, `MARGIN`, `ACT_COLORS` (+121 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BeatDefinition`, `ManuscriptView`, `PlotGridReader.ts`, `CharactersView`, `beatSectionsLogic.ts`, `BookConfigService.ts`, `PlotGridReader`, `BookSetupView`, `PlotGridWriter`, `FeatherFlameSidebarView`, `BookSetupView.ts`, `Decision.ts`, `FeatherFlameMainView.ts`, `main.ts`, `FeatherFlameSidebarView.ts`, `PlotGridView.ts`, `SceneReader`, `BookConfig.ts`, `ProjectManager`, `WritingBoard`, `AreaId`, `PlotGridOverview.ts`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `BookCustomizeInlineView.ts`, `Scene`, `PlotGridArea`, `PlotGridDetailsView`, `WritingArea`?**
  _High betweenness centrality (0.395) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView`, `WritingArea`, `FeatherFlameMainView.ts`, `main.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `CharactersView`, `beatSectionsLogic.ts`, `PlotGridDecisionsView.ts`, `PlotGridReader`, `frontmatterKeys.ts`, `PlotGridArea`, `PlotGridWriter`, `Decision.ts`, `PlotGridView.ts`, `FeatherFlamePlugin`, `PlotGridState`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **What connects `SUBPLOT_HUES`, `PlotlinesSortMode`, `AnyColumn` to the rest of the system?**
  _126 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.05025284450063211 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.055651176133103844 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05824561403508772 - nodes in this community are weakly interconnected._