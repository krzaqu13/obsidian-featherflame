# Graph Report - featherflame  (2026-12-13)

## Corpus Check
- 121 files · ~127,589 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1466 nodes · 4731 edges · 48 communities (40 shown, 8 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 78 edges (avg confidence: 0.78)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `54972a91`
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
- PlotGridMatrixView.ts
- BookSetupView
- plotGridMappingLogic.ts
- QuickEditModal.ts
- beatSectionsLogic.ts
- FeatherFlameSidebarView
- BooksSettingSection.ts
- Secret.ts
- openQuestionsLogic.ts
- ModalShell.ts
- SceneDetails.ts
- main.ts
- PlotGridDrawer.ts
- FeatherFlamePlugin
- SceneReader
- QuickEditModal
- ProjectManager
- SceneDetails
- PlotGridState
- Scene
- AreaId
- beatSectionEditorExtension.ts
- ArcDefinitionModal.ts
- FeatherFlameMainView.ts
- SubcolumnModal.ts
- FeatherFlameMainView
- PlotlinesView
- TimelineView
- BookSetupView.ts
- CreateEntityModal.ts
- PlotGridBeatsView.ts
- PlotGridDetailsView
- PlotGridView.ts
- PlotGridCharactersView.ts
- DecisionForm
- WritingArea
- buildModalShell

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 117 edges
2. `StoryGraphView` - 82 edges
3. `PlotGridView` - 67 edges
4. `PlotGridState` - 45 edges
5. `ManuscriptView` - 43 edges
6. `cellValue()` - 38 edges
7. `BookSetupView` - 36 edges
8. `PlotGridReader` - 33 edges
9. `FeatherFlameSidebarView` - 32 edges
10. `BookConfigService` - 32 edges

## Surprising Connections (you probably didn't know these)
- `FieldMappingModalOptions` --references--> `PlotGridFieldMapping`  [EXTRACTED]
  src/areas/writing/plotgrid/components/FieldMappingModal.ts → src/models/PlotGridMapping.ts
- `SecretBeatLinkProposal` --references--> `Beat`  [EXTRACTED]
  src/services/secretMatchingLogic.ts → src/models/Beat.ts
- `DecisionGraphLayer` --references--> `Decision`  [EXTRACTED]
  src/services/openQuestionsLogic.ts → src/models/Decision.ts
- `TimelineView` --references--> `SceneDetails`  [EXTRACTED]
  src/areas/writing/TimelineView.ts → src/areas/writing/SceneDetails.ts
- `WritingBoard` --references--> `SceneDetails`  [EXTRACTED]
  src/areas/writing/WritingBoard.ts → src/areas/writing/SceneDetails.ts

## Import Cycles
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 4-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/services/StoryGraphReader.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/worldbuilding/CharactersView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts -> src/areas/worldbuilding/CharactersView.ts`
- 4-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 4-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/main.ts`
- 4-file cycle: `src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/views/books/BeatsPreviewHelper.ts -> src/settings.ts`
- 4-file cycle: `src/main.ts -> src/services/BookService.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`

## Communities (48 total, 8 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

### Community 1 - "PlotGridView"
Cohesion: 0.07
Nodes (19): renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), GridCol, buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId (+11 more)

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
Nodes (13): ConfirmSubTab, FieldAnalysis, FieldFix, FileEntry, FileRepair, FileStatus, FixKind, PreviewBeat (+5 more)

### Community 8 - "BookConfigService.ts"
Cohesion: 0.15
Nodes (15): BookFileConfig, createEmptyBookConfig(), FolderInfo, RoleSuggestion, BookConfigService, bookConfigToFrontmatter(), commonParentFolder(), configFromDraftData() (+7 more)

### Community 9 - "PlotGridReader"
Cohesion: 0.10
Nodes (24): parseEntryConfidence(), buildArcDefinitionMeta(), ParsedBeatBody, saveFrontmatterField(), canonicalFrontmatterKey(), findFrontmatterKeyChanges(), FrontmatterKeyChange, frontmatterValue() (+16 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.09
Nodes (32): RepairPlan, ROLE_DEFS, analyzeSystemFields(), BOOK_CLASS_ALIASES, BOOK_CONFIG_KEYS, buildFrontmatterDiff(), classifyFile(), DEFAULT_VALUES (+24 more)

### Community 11 - "PlotGridMatrixView.ts"
Cohesion: 0.20
Nodes (32): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader(), addColumnResizeHandle(), addResizableTableColumns() (+24 more)

### Community 12 - "BookSetupView"
Cohesion: 0.17
Nodes (9): BookRole, BookSetupDraft, buildFieldCreationPlan(), buildRepairPlan(), defaultValueFor(), fieldDecisionKey(), hasExistingBeatFiles(), safeFileName() (+1 more)

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.08
Nodes (27): EVENTS, FieldMappingColumnOption, FieldMappingModal, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton (+19 more)

### Community 14 - "QuickEditModal.ts"
Cohesion: 0.14
Nodes (25): CellEntryOptions, renderCellEntries(), ConfidenceCounts, EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList() (+17 more)

### Community 15 - "beatSectionsLogic.ts"
Cohesion: 0.07
Nodes (57): Beat, BeatMappedAttribute, BeatSectionIssue, BeatSectionIssueKind, BeatStan, parseEntryStatusCode(), PlotGridFieldMapping, removeRecordKey() (+49 more)

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.15
Nodes (4): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, FeatherFlameSidebarView, normalizePath()

### Community 17 - "BooksSettingSection.ts"
Cohesion: 0.25
Nodes (7): createEmptyDraft(), mergeAssignments(), pathBasename(), pathDirname(), BooksSettingSection, findScroller(), preserveScroll()

### Community 18 - "Secret.ts"
Cohesion: 0.16
Nodes (19): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder(), SECRET_EVENT_CHIP_LABELS (+11 more)

### Community 19 - "openQuestionsLogic.ts"
Cohesion: 0.12
Nodes (29): computeConfidenceCounts(), renderConfidenceCounters(), PlotGridHeaderCallbacks, appendIssueActions(), PlotGridOverviewCallbacks, QUESTION_KIND_LABELS, renderPlotGridOverview(), PlotGridTabId (+21 more)

### Community 20 - "ModalShell.ts"
Cohesion: 0.11
Nodes (13): CreateAreaModal, CreateAreaOptions, createPropertyRow(), InlinePropSaveOptions, ModalSegmentItem, ModalShellOptions, ModalShellRefs, PropRowSpec (+5 more)

### Community 21 - "SceneDetails.ts"
Cohesion: 0.17
Nodes (14): PlotlinesSortMode, SUBPLOT_HUES, SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, BoardGroupBy, BoardMode, getStatusCfg() (+6 more)

### Community 22 - "main.ts"
Cohesion: 0.12
Nodes (23): BeatSectionFillTarget, AREA_ORDER, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY, FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE (+15 more)

### Community 23 - "PlotGridDrawer.ts"
Cohesion: 0.22
Nodes (16): renderEntryGroups(), EditableFieldHost, EditableFieldRowCallbacks, EditableFieldSpec, renderEditableFieldBox(), renderEditableFieldRow(), PlotGridDrawerOptions, renderBeatContent() (+8 more)

### Community 24 - "FeatherFlamePlugin"
Cohesion: 0.10
Nodes (3): PlotGridArea, FeatherFlamePlugin, FeatherFlameSettingTab

### Community 26 - "QuickEditModal"
Cohesion: 0.18
Nodes (7): createPropertyGrid(), renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect(), QuickEditModal, PlotGridSelection, subcolumnLabelFor()

### Community 27 - "ProjectManager"
Cohesion: 0.23
Nodes (3): FeatherFlameProject, ProjectsData, ProjectManager

### Community 28 - "SceneDetails"
Cohesion: 0.23
Nodes (3): renderAutocompleteInput(), renderTagPillInput(), SceneDetails

### Community 30 - "Scene"
Cohesion: 0.26
Nodes (3): WritingBoard, BoardColumn, Scene

### Community 31 - "AreaId"
Cohesion: 0.31
Nodes (4): AreaId, AreaConfig, NavState, AreaManager

### Community 32 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (9): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget (+1 more)

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.16
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY, ConfirmModal, ArcDefinitionUpdate

### Community 34 - "FeatherFlameMainView.ts"
Cohesion: 0.17
Nodes (6): getActiveTab(), TabDef, TABS_BY_AREA, WorldbuildingArea, FEATHER_FLAME_EVENT_DATA_CHANGED, FeatherFlameLayout

### Community 35 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 39 - "BookSetupView.ts"
Cohesion: 0.13
Nodes (10): ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal, BookCustomizeInlineView, DEFAULT_ROLE_FOLDER, emptyFilesByRole() (+2 more)

### Community 40 - "CreateEntityModal.ts"
Cohesion: 0.27
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 41 - "PlotGridBeatsView.ts"
Cohesion: 0.36
Nodes (7): renderTensionTempoBars(), TensionTempoOptions, PlotGridBeatsViewCallbacks, renderPlotGridBeatsView(), statusPillClass(), isTrajectoryValueFormat(), parseTrajectoryValue()

### Community 43 - "PlotGridView.ts"
Cohesion: 0.17
Nodes (22): DrawerTabMode, PlotGridData, allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationResult, ColumnStan (+14 more)

### Community 44 - "PlotGridCharactersView.ts"
Cohesion: 0.43
Nodes (6): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec

### Community 45 - "DecisionForm"
Cohesion: 0.31
Nodes (3): DecisionModal, DecisionForm, DecisionWriter

### Community 49 - "buildModalShell"
Cohesion: 0.13
Nodes (7): DecisionUnlockMigrationModal, DecisionUnlockMigrationPlan, FillBeatSectionsModal, LinkSecretBeatsModal, buildModalShell(), createModalSection(), NormalizeFrontmatterKeysModal

## Knowledge Gaps
- **135 isolated node(s):** `SceneDetailsCallbacks`, `ConnectionItem`, `LayerFlag`, `FrontmatterDiffLine`, `FrontmatterDiffLineKind` (+130 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BeatDefinition`, `ManuscriptView`, `CharactersView.ts`, `BookConfigService.ts`, `PlotGridReader`, `bookSetupLogic.ts`, `BookSetupView`, `beatSectionsLogic.ts`, `FeatherFlameSidebarView`, `BooksSettingSection.ts`, `SceneDetails.ts`, `main.ts`, `SceneReader`, `ProjectManager`, `Scene`, `AreaId`, `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `BookSetupView.ts`, `PlotGridDetailsView`, `PlotGridView.ts`, `DecisionForm`, `WritingArea`?**
  _High betweenness centrality (0.358) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `WritingArea`, `SceneDetails.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridView.ts`, `DecisionForm`, `beatSectionsLogic.ts`, `openQuestionsLogic.ts`, `FeatherFlamePlugin`, `QuickEditModal`, `PlotGridState`?**
  _High betweenness centrality (0.091) - this node is a cross-community bridge._
- **What connects `SceneDetailsCallbacks`, `ConnectionItem`, `LayerFlag` to the rest of the system?**
  _135 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.050997425997425995 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.06621226874391431 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05824561403508772 - nodes in this community are weakly interconnected._