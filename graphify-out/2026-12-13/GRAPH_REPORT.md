# Graph Report - featherflame  (2026-12-13)

## Corpus Check
- 121 files · ~127,230 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1466 nodes · 4660 edges · 50 communities (40 shown, 10 thin omitted)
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
- arcDefinitionWriter.ts
- beatSectionsLogic.ts
- BookConfigService.ts
- PlotGridReader
- bookSetupLogic.ts
- cellValue
- BookSetupView
- plotGridMappingLogic.ts
- QuickEditModal.ts
- Beat
- FeatherFlameSidebarView
- BookSetupView.ts
- Secret.ts
- openQuestionsLogic.ts
- createPropertyGrid
- SceneDetails.ts
- main.ts
- PlotGridCharactersView.ts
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
- Beat.ts
- SubcolumnModal.ts
- FeatherFlameMainView
- PlotlinesView
- TimelineView
- BookCustomizeInlineView.ts
- CreateEntityModal.ts
- plotGridMigrationLogic.ts
- PlotGridDetailsView
- PlotGridView.ts
- FieldMappingModal
- DecisionWriter
- WritingArea
- ModalShell.ts
- .getGenericCardData
- FillBeatSectionsModal

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 117 edges
2. `StoryGraphView` - 82 edges
3. `PlotGridView` - 60 edges
4. `PlotGridState` - 43 edges
5. `ManuscriptView` - 43 edges
6. `Scene` - 39 edges
7. `cellValue()` - 38 edges
8. `BookSetupView` - 36 edges
9. `PlotGridReader` - 33 edges
10. `FeatherFlameSidebarView` - 32 edges

## Surprising Connections (you probably didn't know these)
- `buildPlotGridMigrationPlan()` --indirect_call--> `formatPodkolumnaEntry()`  [INFERRED]
  src/services/plotGridMigrationLogic.ts → src/services/beatSectionsLogic.ts
- `PlotGridArea` --references--> `PlotGridView`  [EXTRACTED]
  src/areas/plotgrid/PlotGridArea.ts → src/areas/writing/PlotGridView.ts
- `PlotGridView` --references--> `QuickEditModal`  [EXTRACTED]
  src/areas/writing/PlotGridView.ts → src/areas/writing/plotgrid/components/QuickEditModal.ts
- `QuickEditModal` --references--> `ModalShellRefs`  [EXTRACTED]
  src/areas/writing/plotgrid/components/QuickEditModal.ts → src/areas/writing/plotgrid/components/ModalShell.ts
- `renderPlotGridBeatsView()` --calls--> `renderSecretChip()`  [EXTRACTED]
  src/areas/writing/plotgrid/views/PlotGridBeatsView.ts → src/areas/writing/plotgrid/components/SecretChip.ts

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

## Communities (50 total, 10 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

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

### Community 6 - "arcDefinitionWriter.ts"
Cohesion: 0.26
Nodes (6): removeRecordKey(), renameRecordKey(), ArcDefinitionUpdate, ArcDefinitionWriter, normalizeSubcolumnName(), uniqueSubcolumnSlug()

### Community 7 - "beatSectionsLogic.ts"
Cohesion: 0.21
Nodes (20): parseEntryStatusCode(), escapeRegExp(), ExpectedBeatSection, fillMissingBeatSections(), findSectionMarkerRange(), formatSectionEntry(), formatSectionMarker(), mergeBeatSections() (+12 more)

### Community 8 - "BookConfigService.ts"
Cohesion: 0.12
Nodes (19): BookFileConfig, createEmptyBookConfig(), FileEntry, PreviewBeat, RoleAssignment, RoleSuggestion, ScanResult, BookConfigService (+11 more)

### Community 9 - "PlotGridReader"
Cohesion: 0.12
Nodes (18): parseEntryConfidence(), buildArcDefinitionMeta(), ParsedBeatBody, frontmatterValue(), parseDecisionIdList(), toAttributeText(), extractAlias(), extractSecretIds() (+10 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.07
Nodes (42): ConfirmSubTab, FieldAnalysis, FieldFix, FileRepair, FileStatus, FixKind, FolderInfo, RepairPlan (+34 more)

### Community 11 - "cellValue"
Cohesion: 0.15
Nodes (39): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader(), addColumnResizeHandle(), addResizableTableColumns() (+31 more)

### Community 12 - "BookSetupView"
Cohesion: 0.17
Nodes (9): BookRole, BookSetupDraft, buildFieldCreationPlan(), buildRepairPlan(), defaultValueFor(), fieldDecisionKey(), hasExistingBeatFiles(), safeFileName() (+1 more)

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.10
Nodes (26): EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton, BEAT_STRUCTURAL_KEYS (+18 more)

### Community 14 - "QuickEditModal.ts"
Cohesion: 0.10
Nodes (40): CellEntryOptions, renderCellEntries(), EntryEditCallbacks, EntryGroupSpec, EntryListOptions, renderAddEntryUI(), renderEditableEntryList(), renderEmptyEntries() (+32 more)

### Community 15 - "Beat"
Cohesion: 0.26
Nodes (5): Beat, formatPodkolumnaEntry(), parsePodkolumnyList(), PlotGridWriter, SecretBeatLinkProposal

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.14
Nodes (4): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, FeatherFlameSidebarView, normalizePath()

### Community 17 - "BookSetupView.ts"
Cohesion: 0.15
Nodes (11): BOOK_ROLES, createEmptyDraft(), mergeAssignments(), pathBasename(), DEFAULT_ROLE_FOLDER, emptyFilesByRole(), SAMPLE_FILES, BooksSettingSection (+3 more)

### Community 18 - "Secret.ts"
Cohesion: 0.17
Nodes (18): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder(), SECRET_EVENT_CHIP_LABELS (+10 more)

### Community 19 - "openQuestionsLogic.ts"
Cohesion: 0.14
Nodes (25): computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), appendIssueActions(), QUESTION_KIND_LABELS, renderPlotGridOverview(), PlotGridDecisionsViewCallbacks, renderDecisionsView() (+17 more)

### Community 20 - "createPropertyGrid"
Cohesion: 0.15
Nodes (11): CreateAreaModal, CreateAreaOptions, DecisionModal, FixStructureModal, buildModalShell(), createModalSection(), createPropertyGrid(), createPropertyRow() (+3 more)

### Community 21 - "SceneDetails.ts"
Cohesion: 0.15
Nodes (13): ConfirmModal, renderAutocompleteInput(), SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, BoardGroupBy, BoardMode, SceneStatus (+5 more)

### Community 22 - "main.ts"
Cohesion: 0.12
Nodes (23): getActiveTab(), TabDef, TABS_BY_AREA, AREA_ORDER, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED (+15 more)

### Community 23 - "PlotGridCharactersView.ts"
Cohesion: 0.36
Nodes (7): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec, ENTRY_CONFIDENCE_LABELS

### Community 24 - "FeatherFlamePlugin"
Cohesion: 0.10
Nodes (3): PlotGridArea, FeatherFlamePlugin, FeatherFlameSettingTab

### Community 26 - "QuickEditModal"
Cohesion: 0.19
Nodes (4): renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect(), QuickEditModal

### Community 27 - "tabRegistry.ts"
Cohesion: 0.10
Nodes (18): renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId, fromCustomTabId() (+10 more)

### Community 28 - "Scene"
Cohesion: 0.30
Nodes (3): renderTagPillInput(), SceneDetails, Scene

### Community 29 - "PlotGridState"
Cohesion: 0.11
Nodes (5): PlotGridHeaderCallbacks, PlotGridOverviewCallbacks, PlotGridState, PlotGridCustomArea, PlotGridTabId

### Community 31 - "AreaId"
Cohesion: 0.30
Nodes (4): AreaId, AreaConfig, NavState, AreaManager

### Community 32 - "beatSectionEditorExtension.ts"
Cohesion: 0.14
Nodes (9): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo, SectionMarkerWidget (+1 more)

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.24
Nodes (4): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, STANY

### Community 34 - "Beat.ts"
Cohesion: 0.20
Nodes (5): LinkSecretBeatsModal, BeatMappedAttribute, BeatSectionIssue, BeatSectionIssueKind, BeatStan

### Community 35 - "SubcolumnModal.ts"
Cohesion: 0.12
Nodes (6): SubcolumnActionChoice, SubcolumnChoiceModal, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions, SubcolumnPickerModal

### Community 37 - "PlotlinesView"
Cohesion: 0.24
Nodes (4): getSubplotColor(), PlotlinesSortMode, PlotlinesView, SUBPLOT_HUES

### Community 39 - "BookCustomizeInlineView.ts"
Cohesion: 0.33
Nodes (5): ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal

### Community 40 - "CreateEntityModal.ts"
Cohesion: 0.27
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 41 - "plotGridMigrationLogic.ts"
Cohesion: 0.18
Nodes (15): PlotGridSectionKind, SectionEntry, toEntryValues(), asEntryList(), asStatusList(), BeatMigrationPlan, BeatMigrationSectionWrite, buildPlotGridMigrationPlan() (+7 more)

### Community 43 - "PlotGridView.ts"
Cohesion: 0.08
Nodes (45): DecisionUnlockMigrationModal, DecisionUnlockMigrationPlan, NormalizeFrontmatterKeysModal, DrawerTabMode, GridCol, PlotGridData, PlotGridMatrixViewCallbacks, allSecretIds() (+37 more)

### Community 47 - "ModalShell.ts"
Cohesion: 0.17
Nodes (8): InlinePropSaveOptions, ModalSegmentItem, ModalShellOptions, PropRowSpec, PropSelectOption, MoveUnassignedEntriesModal, SubcolumnTarget, UnassignedBeatPreview

### Community 48 - ".getGenericCardData"
Cohesion: 0.67
Nodes (3): asList(), asText(), linkAlias()

## Knowledge Gaps
- **145 isolated node(s):** `ArcDefinitionSubmitPayload`, `ArcDefinitionModalOptions`, `STANY`, `CreateAreaOptions`, `CreateEntityOptions` (+140 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BeatDefinition`, `ManuscriptView`, `CharactersView.ts`, `arcDefinitionWriter.ts`, `beatSectionsLogic.ts`, `BookConfigService.ts`, `PlotGridReader`, `bookSetupLogic.ts`, `BookSetupView`, `FeatherFlameSidebarView`, `BookSetupView.ts`, `openQuestionsLogic.ts`, `SceneDetails.ts`, `main.ts`, `SceneReader`, `tabRegistry.ts`, `Scene`, `PlotGridState`, `WritingBoard`, `AreaId`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `BookCustomizeInlineView.ts`, `PlotGridDetailsView`, `PlotGridView.ts`, `DecisionWriter`, `WritingArea`?**
  _High betweenness centrality (0.293) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView`, `WritingArea`, `SceneDetails.ts`, `main.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.124) - this node is a cross-community bridge._
- **Why does `SceneReader` connect `SceneReader` to `ManuscriptView`, `TimelineView`, `PlotGridView.ts`, `SceneDetails.ts`, `main.ts`, `FeatherFlamePlugin`, `WritingBoard`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **What connects `ArcDefinitionSubmitPayload`, `ArcDefinitionModalOptions`, `STANY` to the rest of the system?**
  _145 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.050997425997425995 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.09679370840895342 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05824561403508772 - nodes in this community are weakly interconnected._