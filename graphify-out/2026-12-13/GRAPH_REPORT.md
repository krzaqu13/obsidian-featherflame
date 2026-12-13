# Graph Report - featherflame  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1424 nodes · 4451 edges · 51 communities (42 shown, 9 thin omitted)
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
- PlotGridDecisionsView.ts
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
- pathBasename
- plotGridMigrationService.ts
- CharactersView.ts
- Scene
- frontmatterKeys.ts
- EditableEntryList.ts
- PlotGridDetailsView
- WritingArea
- MoveUnassignedEntriesModal
- FixStructureModal
- FillBeatSectionsModal
- entitySpecs.ts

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
10. `FeatherFlameSidebarView` - 32 edges

## Surprising Connections (you probably didn't know these)
- `CellEntryOptions` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/CellEntryRenderer.ts → src/models/EntryConfidence.ts
- `EntryEditCallbacks` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/EditableEntryList.ts → src/models/EntryConfidence.ts
- `EntryListOptions` --references--> `EntryConfidence`  [EXTRACTED]
  src/areas/writing/plotgrid/components/EditableEntryList.ts → src/models/EntryConfidence.ts
- `SecretBeatLinkProposal` --references--> `Beat`  [EXTRACTED]
  src/services/secretMatchingLogic.ts → src/models/Beat.ts
- `PlotGridDecisionsViewCallbacks` --references--> `PlotGridTabId`  [EXTRACTED]
  src/areas/writing/plotgrid/views/PlotGridDecisionsView.ts → src/areas/writing/plotgrid/tabRegistry.ts

## Import Cycles
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 4-file cycle: `src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/views/books/BeatsPreviewHelper.ts -> src/settings.ts`
- 4-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/main.ts`
- 4-file cycle: `src/main.ts -> src/services/BookService.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/services/StoryGraphReader.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/worldbuilding/CharactersView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts -> src/areas/worldbuilding/CharactersView.ts`
- 4-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 4-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 4-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`

## Communities (51 total, 9 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

### Community 1 - "PlotGridView"
Cohesion: 0.08
Nodes (7): GridCol, PlotGridMatrixViewCallbacks, PlotGridView, normalizeFrontmatterKeys(), migrateUnlockValues(), PlotGridColumnKind, PlotGridColumnRef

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
Nodes (34): PlotGridData, allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationResult, ArcDefinitionMeta, ColumnStan (+26 more)

### Community 6 - "CharactersView"
Cohesion: 0.13
Nodes (4): CharactersView, ArcDefinitionWriter, findCharacterOwnedArcs(), resolveCharactersFocus()

### Community 7 - "beatSectionsLogic.ts"
Cohesion: 0.10
Nodes (44): ALIASES, CODE_TO_CONFIDENCE, DEFAULT_ENTRY_CONFIDENCE, ENTRY_STATUS_PREFIX, EntryConfidence, parseEntryStatusCode(), weakestConfidence(), buildSectionId() (+36 more)

### Community 8 - "BookConfigService.ts"
Cohesion: 0.11
Nodes (17): BookFileConfig, createEmptyBookConfig(), FileEntry, FolderInfo, PreviewBeat, RoleAssignment, RoleSuggestion, ScanResult (+9 more)

### Community 9 - "PlotGridReader"
Cohesion: 0.15
Nodes (13): parseEntryConfidence(), frontmatterValue(), toAttributeText(), extractAlias(), extractSecretIds(), fmNumber(), fmString(), fmStringList() (+5 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.10
Nodes (36): analyzeSystemFields(), BOOK_CLASS_ALIASES, BOOK_CONFIG_KEYS, bookConfigToFrontmatter(), buildFieldCreationPlan(), buildRepairPlan(), classifyFile(), DEFAULT_VALUES (+28 more)

### Community 11 - "cellValue"
Cohesion: 0.22
Nodes (28): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), CellEntryOptions, renderCellEntries(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader() (+20 more)

### Community 12 - "BookSetupView"
Cohesion: 0.20
Nodes (5): BookRole, BookSetupDraft, hasExistingBeatFiles(), safeFileName(), BookSetupView

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.11
Nodes (24): EVENTS, FieldMappingColumnOption, FieldMappingModal, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, BEAT_STRUCTURAL_KEYS (+16 more)

### Community 14 - "PlotGridDrawer.ts"
Cohesion: 0.15
Nodes (21): renderEntryGroups(), EditableFieldHost, EditableFieldRowCallbacks, EditableFieldSpec, EditableFieldType, renderEditableFieldBox(), renderEditableFieldRow(), QuickEditModal (+13 more)

### Community 15 - "PlotGridWriter"
Cohesion: 0.19
Nodes (5): LinkSecretBeatsModal, Beat, formatPodkolumnaEntry(), parsePodkolumnyList(), PlotGridWriter

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.14
Nodes (4): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, FeatherFlameSidebarView, normalizePath()

### Community 17 - "BookSetupView.ts"
Cohesion: 0.13
Nodes (13): BOOK_ROLES, ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), mergeAssignments(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal, DEFAULT_ROLE_FOLDER (+5 more)

### Community 18 - "Secret.ts"
Cohesion: 0.16
Nodes (19): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder(), SECRET_EVENT_CHIP_LABELS (+11 more)

### Community 19 - "PlotGridDecisionsView.ts"
Cohesion: 0.11
Nodes (17): DecisionModal, DecisionUnlockMigrationModal, DecisionUnlockMigrationPlan, PlotGridDecisionsViewCallbacks, renderDecisionsView(), DECISION_STATUS_LABELS, DECISION_STATUS_ORDER, DecisionForm (+9 more)

### Community 20 - "FeatherFlameMainView.ts"
Cohesion: 0.12
Nodes (7): getActiveTab(), TabDef, TABS_BY_AREA, PlotGridArea, WorldbuildingArea, BoardGroupBy, BoardMode

### Community 21 - "main.ts"
Cohesion: 0.20
Nodes (12): BeatSectionFillTarget, SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, CharactersFocusTarget, getStatusCfg(), SceneStatus, STATUS_CONFIG (+4 more)

### Community 22 - "FeatherFlameSidebarView.ts"
Cohesion: 0.13
Nodes (18): FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY, FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE, FEATHER_FLAME_MAIN_VIEW_TYPE, FEATHER_FLAME_PLOTGRID_DETAILS_VIEW_TYPE (+10 more)

### Community 23 - "PlotGridView.ts"
Cohesion: 0.11
Nodes (25): CreateAreaModal, CreateAreaOptions, PlotGridHeaderCallbacks, renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), PlotGridOverviewCallbacks (+17 more)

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
Cohesion: 0.23
Nodes (13): addColumnResizeHandle(), ResizableColumn, ResizableColumnBinding, tableVisualScale(), renderTensionTempoBars(), TensionTempoOptions, PlotGridBeatsViewCallbacks, renderPlotGridBeatsView() (+5 more)

### Community 31 - "AreaId"
Cohesion: 0.23
Nodes (7): AREA_ORDER, AreaId, FEATHER_FLAME_EVENT_AREA_CHANGED, AreaConfig, NavState, AreaManager, DEFAULT_AREA_CONFIGS

### Community 32 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (8): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.15
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY, ConfirmModal, ArcDefinitionUpdate

### Community 34 - "PlotGridOverview.ts"
Cohesion: 0.27
Nodes (9): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), appendIssueActions(), QUESTION_KIND_LABELS, renderPlotGridOverview(), ValidationIssue, collectOpenQuestions() (+1 more)

### Community 35 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 37 - "PlotlinesView"
Cohesion: 0.24
Nodes (4): getSubplotColor(), PlotlinesSortMode, PlotlinesView, SUBPLOT_HUES

### Community 39 - "pathBasename"
Cohesion: 0.29
Nodes (4): createEmptyDraft(), ProjectsData, pathBasename(), BooksSettingSection

### Community 40 - "plotGridMigrationService.ts"
Cohesion: 0.27
Nodes (8): hasFrontmatterKey(), applyBeatMigrationToContent(), MigrationBeatInput, PlotGridMigrationPlan, PlotGridMigrationReport, PlotGridMigrationService, invalidateBeatSectionCache(), secretEventKeys()

### Community 41 - "CharactersView.ts"
Cohesion: 0.14
Nodes (22): ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, renderArcFoundationCards(), Arc, Character, ArcFoundationKey, ArcMirrorRow (+14 more)

### Community 42 - "Scene"
Cohesion: 0.30
Nodes (4): renderAutocompleteInput(), renderTagPillInput(), SceneDetails, Scene

### Community 43 - "frontmatterKeys.ts"
Cohesion: 0.21
Nodes (7): NormalizeFrontmatterKeysModal, saveFrontmatterField(), canonicalFrontmatterKey(), findFrontmatterKeyChanges(), FrontmatterKeyChange, FrontmatterKeyFilePlan, KEY_ALIASES_BY_CLASS

### Community 44 - "EditableEntryList.ts"
Cohesion: 0.16
Nodes (15): EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList(), renderEmptyEntries(), buildRoleColumns(), getCharacterRoleText() (+7 more)

### Community 47 - "MoveUnassignedEntriesModal"
Cohesion: 0.29
Nodes (3): MoveUnassignedEntriesModal, SubcolumnTarget, UnassignedBeatPreview

### Community 50 - "entitySpecs.ts"
Cohesion: 0.20
Nodes (8): CreateEntityField, CreateEntityModal, CreateEntityOptions, color(), columns(), EntityFieldDefaults, EntitySpec, getEntitySpec()

## Knowledge Gaps
- **126 isolated node(s):** `ConnectionItem`, `LayerFlag`, `CreateAreaOptions`, `PlotGridTabDef`, `PrimaryActionCallbacks` (+121 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BeatDefinition`, `ManuscriptView`, `CharactersView`, `beatSectionsLogic.ts`, `BookConfigService.ts`, `PlotGridReader`, `BookSetupView`, `PlotGridWriter`, `FeatherFlameSidebarView`, `BookSetupView.ts`, `PlotGridDecisionsView.ts`, `FeatherFlameMainView.ts`, `main.ts`, `FeatherFlameSidebarView.ts`, `PlotGridView.ts`, `SceneReader`, `BookConfig.ts`, `ProjectManager`, `WritingBoard`, `AreaId`, `PlotGridOverview.ts`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `pathBasename`, `plotGridMigrationService.ts`, `CharactersView.ts`, `Scene`, `PlotGridDetailsView`, `WritingArea`?**
  _High betweenness centrality (0.360) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView`, `WritingArea`, `FeatherFlameMainView.ts`, `main.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridReader.ts`, `CharactersView`, `beatSectionsLogic.ts`, `PlotGridReader`, `frontmatterKeys.ts`, `PlotGridWriter`, `PlotGridDecisionsView.ts`, `FeatherFlameMainView.ts`, `PlotGridView.ts`, `FeatherFlamePlugin`, `PlotGridState`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._
- **What connects `ConnectionItem`, `LayerFlag`, `CreateAreaOptions` to the rest of the system?**
  _126 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.05025284450063211 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.08360655737704918 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05824561403508772 - nodes in this community are weakly interconnected._