# Graph Report - featherflame  (2026-12-18)

## Corpus Check
- 118 files · ~121,553 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1428 nodes · 4545 edges · 50 communities (38 shown, 12 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 64 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4395ab71`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StoryGraphView
- PlotGridView
- StructureManager
- BookCustomizeInlineView.ts
- ManuscriptView
- CharactersView.ts
- StoryGraphReader
- StoryBeatsPresets.ts
- BookConfigService
- PlotGridReader
- bookSetupLogic.ts
- PlotGridView.ts
- BookSetupView
- plotGridMappingLogic.ts
- QuickEditModal.ts
- beatSectionsLogic.ts
- FeatherFlameSidebarView
- BookConfig.ts
- Secret.ts
- openQuestionsLogic.ts
- createPropertyGrid
- main.ts
- FeatherFlameSidebarView.ts
- PlotGridDrawer.ts
- FeatherFlamePlugin
- SceneReader
- QuickEditModal
- StoryBeats.ts
- ModalShell.ts
- PlotGridState
- WritingBoard
- Scene
- BookService
- ArcDefinitionModal.ts
- FeatherFlameMainView.ts
- SubcolumnChoiceModal
- FeatherFlameMainView
- PlotlinesView
- TimelineView
- pathBasename
- CreateEntityModal.ts
- AreaId
- PlotGridBeatsView.ts
- PlotGridReader.ts
- PlotGridCharactersView.ts
- Decision.ts
- WritingArea
- PlotGridArea
- CustomBeatsEditor
- FillBeatSectionsModal

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 117 edges
2. `StoryGraphView` - 79 edges
3. `PlotGridView` - 63 edges
4. `plural()` - 51 edges
5. `PlotGridState` - 45 edges
6. `ManuscriptView` - 43 edges
7. `Scene` - 39 edges
8. `cellValue()` - 37 edges
9. `BookSetupView` - 36 edges
10. `BookConfigService` - 32 edges

## Surprising Connections (you probably didn't know these)
- `SecretBeatLinkProposal` --references--> `Beat`  [EXTRACTED]
  src/services/secretMatchingLogic.ts → src/models/Beat.ts
- `PlotlinesView` --references--> `FeatherFlamePlugin`  [EXTRACTED]
  src/areas/connections/PlotlinesView.ts → src/main.ts
- `FeatherFlameMainView` --references--> `PlotlinesView`  [EXTRACTED]
  src/views/FeatherFlameMainView.ts → src/areas/connections/PlotlinesView.ts
- `CharactersView` --references--> `FeatherFlamePlugin`  [EXTRACTED]
  src/areas/worldbuilding/CharactersView.ts → src/main.ts
- `CharactersView` --references--> `ArcDefinitionWriter`  [EXTRACTED]
  src/areas/worldbuilding/CharactersView.ts → src/services/arcDefinitionWriter.ts

## Import Cycles
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 4-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/services/StoryGraphReader.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/worldbuilding/CharactersView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts -> src/areas/worldbuilding/CharactersView.ts`
- 4-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 4-file cycle: `src/main.ts -> src/services/BookService.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 4-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/main.ts`
- 4-file cycle: `src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/views/books/BeatsPreviewHelper.ts -> src/settings.ts`

## Communities (50 total, 12 thin omitted)

### Community 1 - "PlotGridView"
Cohesion: 0.06
Nodes (16): renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId, fromCustomTabId() (+8 more)

### Community 2 - "StructureManager"
Cohesion: 0.06
Nodes (33): BooksSettingsState, ALL_STRUCTURE_PRESETS, cloneStructureProfile(), createDefaultStructureSettings(), createProfileFromPreset(), DEFAULT_FIELD_MAP, EMPTY_STRUCTURE_PRESET, SANDERSON_9_ARC_ELEMENTS (+25 more)

### Community 3 - "BookCustomizeInlineView.ts"
Cohesion: 0.22
Nodes (6): ALL_LIBRARY_ITEMS, isCustomBeatPresetId(), normalizeBeatPresetId(), renderBeatsPreview(), BeatSystemConfirmModal, BookCustomizeInlineView

### Community 4 - "ManuscriptView"
Cohesion: 0.08
Nodes (19): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+11 more)

### Community 5 - "CharactersView.ts"
Cohesion: 0.08
Nodes (37): CharactersView, ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, renderArcFoundationCards(), CreateEntityField, EditableFieldHost, EditableFieldRowCallbacks (+29 more)

### Community 6 - "StoryGraphReader"
Cohesion: 0.11
Nodes (15): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, BeatSegment, GraphScene, GraphYMode, StoryBeat (+7 more)

### Community 7 - "StoryBeatsPresets.ts"
Cohesion: 0.12
Nodes (16): BeatLibraryItem, LoadedBeatTab, CLASSIC_DRAMATIC_BEATS, CLASSIC_DRAMATIC_DESC, createDefaultStoryBeatsSettings(), CUSTOM_BEAT_MODEL_DESC, HEROS_JOURNEY_BEATS, HEROS_JOURNEY_DESC (+8 more)

### Community 8 - "BookConfigService"
Cohesion: 0.18
Nodes (4): BookFileConfig, FileEntry, RoleAssignment, BookConfigService

### Community 9 - "PlotGridReader"
Cohesion: 0.11
Nodes (22): BeatSectionIssue, Decision, ParsedBeatBody, frontmatterValue(), hasFrontmatterKey(), DecisionGraphLayer, parseDecisionIdList(), mappingCellKey() (+14 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.09
Nodes (44): createEmptyBookConfig(), FolderInfo, RoleSuggestion, analyzeSystemFields(), BOOK_CLASS_ALIASES, BOOK_CONFIG_KEYS, bookConfigToFrontmatter(), buildFrontmatterDiff() (+36 more)

### Community 11 - "PlotGridView.ts"
Cohesion: 0.16
Nodes (36): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader(), addColumnResizeHandle(), addResizableTableColumns() (+28 more)

### Community 12 - "BookSetupView"
Cohesion: 0.17
Nodes (9): BookRole, BookSetupDraft, buildFieldCreationPlan(), buildRepairPlan(), defaultValueFor(), fieldDecisionKey(), hasExistingBeatFiles(), safeFileName() (+1 more)

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.09
Nodes (26): EVENTS, FieldMappingColumnOption, FieldMappingModal, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton (+18 more)

### Community 14 - "QuickEditModal.ts"
Cohesion: 0.12
Nodes (30): CellEntryOptions, renderCellEntries(), computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), EntryEditCallbacks, EntryGroupSpec, EntryListOptions (+22 more)

### Community 15 - "beatSectionsLogic.ts"
Cohesion: 0.06
Nodes (47): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), ConfidenceIconWidget, createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo (+39 more)

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.14
Nodes (4): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, FeatherFlameSidebarView, normalizePath()

### Community 17 - "BookConfig.ts"
Cohesion: 0.09
Nodes (22): BOOK_ROLES, ConfirmSubTab, FieldAnalysis, FieldFix, FileRepair, FileStatus, FixKind, PreviewBeat (+14 more)

### Community 18 - "Secret.ts"
Cohesion: 0.18
Nodes (19): renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderValidationBoxList(), PlotGridSecretsViewCallbacks, renderPlotGridSecretsView(), renderRevealLadder(), SECRET_EVENT_CHIP_LABELS (+11 more)

### Community 19 - "openQuestionsLogic.ts"
Cohesion: 0.29
Nodes (15): renderDecisionsView(), buildDecisionGraphLayers(), collectOpenQuestions(), computeLegendSummary(), computeSupersededMap(), ConfidenceSummaryCounts, emptyConfidence(), findDecisionById() (+7 more)

### Community 20 - "createPropertyGrid"
Cohesion: 0.13
Nodes (10): CreateAreaModal, CreateAreaOptions, createPropertyGrid(), createPropertyRow(), SubcolumnActionChoice, SubcolumnModal, SubcolumnModalChoice, SubcolumnModalOptions (+2 more)

### Community 21 - "main.ts"
Cohesion: 0.20
Nodes (13): BeatSectionFillTarget, SceneDetailsCallbacks, SwimlaneGroupBy, TimelineOrder, IRREGULAR_PLURALS, plural(), CharactersFocusTarget, SceneStatus (+5 more)

### Community 22 - "FeatherFlameSidebarView.ts"
Cohesion: 0.11
Nodes (23): AREA_ORDER, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_DATA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE_LEGACY, FEATHER_FLAME_INNER_SIDEBAR_VIEW_TYPE (+15 more)

### Community 23 - "PlotGridDrawer.ts"
Cohesion: 0.37
Nodes (12): renderEntryGroups(), renderEditableFieldBox(), PlotGridDrawerOptions, renderBeatContent(), renderCellContent(), renderCharacterContent(), renderColumnContent(), renderPlotGridDrawer() (+4 more)

### Community 26 - "QuickEditModal"
Cohesion: 0.19
Nodes (6): ModalSegmentItem, renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect(), QuickEditModal, PlotGridSelection

### Community 27 - "StoryBeats.ts"
Cohesion: 0.15
Nodes (8): FeatherFlameProject, ProjectsData, BeatDefinition, BeatLibraryCategory, BeatSourceKind, BeatSystemConfig, StoryBeatsSettings, ProjectManager

### Community 28 - "ModalShell.ts"
Cohesion: 0.14
Nodes (13): LinkSecretBeatsModal, buildModalShell(), closeActiveSelectMenus(), createModalSection(), InlinePropSaveOptions, ModalShellOptions, PropRowSpec, renderStyledSelect() (+5 more)

### Community 29 - "PlotGridState"
Cohesion: 0.11
Nodes (6): PlotGridHeaderCallbacks, PlotGridOverviewCallbacks, PlotGridState, PlotGridCustomArea, PlotGridTabId, PlotGridDecisionsViewCallbacks

### Community 31 - "Scene"
Cohesion: 0.27
Nodes (4): renderAutocompleteInput(), renderTagPillInput(), SceneDetails, Scene

### Community 32 - "BookService"
Cohesion: 0.12
Nodes (9): BookService, ClassAnalysis, CreateBookOptions, CreatedBook, EXPECTED_CLASS_ATTRIBUTES, FolderInspectionReport, FolderStatus, ImportBookOptions (+1 more)

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.16
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, CONFIDENCE_OPTIONS, ConfirmModal, ArcDefinitionUpdate

### Community 34 - "FeatherFlameMainView.ts"
Cohesion: 0.16
Nodes (7): getActiveTab(), TabDef, TABS_BY_AREA, WorldbuildingArea, BoardGroupBy, BoardMode, FeatherFlameLayout

### Community 37 - "PlotlinesView"
Cohesion: 0.24
Nodes (4): getSubplotColor(), PlotlinesSortMode, PlotlinesView, SUBPLOT_HUES

### Community 39 - "pathBasename"
Cohesion: 0.39
Nodes (3): createEmptyDraft(), pathBasename(), BooksSettingSection

### Community 40 - "CreateEntityModal.ts"
Cohesion: 0.27
Nodes (4): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField()

### Community 42 - "PlotGridBeatsView.ts"
Cohesion: 0.33
Nodes (8): renderTensionTempoBars(), TensionTempoOptions, PlotGridBeatsViewCallbacks, renderPlotGridBeatsView(), statusPillClass(), parseEntryConfidence(), isTrajectoryValueFormat(), parseTrajectoryValue()

### Community 43 - "PlotGridReader.ts"
Cohesion: 0.13
Nodes (19): DrawerTabMode, allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationIssue, ValidationResult, ColumnStatus (+11 more)

### Community 44 - "PlotGridCharactersView.ts"
Cohesion: 0.43
Nodes (6): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec

### Community 45 - "Decision.ts"
Cohesion: 0.20
Nodes (6): DecisionModal, DECISION_STATUS_LABELS, DECISION_STATUS_ORDER, DecisionForm, DecisionStatus, DecisionWriter

## Knowledge Gaps
- **138 isolated node(s):** `SUBPLOT_HUES`, `PlotlinesSortMode`, `ValidationIssue`, `AnyColumn`, `MARGIN` (+133 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **12 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructureManager`, `BookCustomizeInlineView.ts`, `ManuscriptView`, `CharactersView.ts`, `StoryGraphReader`, `StoryBeatsPresets.ts`, `BookConfigService`, `PlotGridReader`, `bookSetupLogic.ts`, `PlotGridView.ts`, `BookSetupView`, `QuickEditModal.ts`, `beatSectionsLogic.ts`, `FeatherFlameSidebarView`, `BookConfig.ts`, `main.ts`, `FeatherFlameSidebarView.ts`, `SceneReader`, `StoryBeats.ts`, `PlotGridState`, `WritingBoard`, `Scene`, `BookService`, `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `pathBasename`, `AreaId`, `Decision.ts`, `WritingArea`, `PlotGridArea`?**
  _High betweenness centrality (0.344) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `StoryGraphReader`, `WritingArea`, `main.ts`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **Why does `plural()` connect `main.ts` to `StoryGraphView`, `StructureManager`, `BookCustomizeInlineView.ts`, `ManuscriptView`, `CharactersView.ts`, `StoryGraphReader`, `plotGridMappingLogic.ts`, `QuickEditModal.ts`, `FeatherFlameSidebarView`, `BookConfig.ts`, `openQuestionsLogic.ts`, `FeatherFlameSidebarView.ts`, `FeatherFlamePlugin`, `ModalShell.ts`, `WritingBoard`, `Scene`, `PlotlinesView`, `TimelineView`, `PlotGridBeatsView.ts`, `PlotGridReader.ts`, `PlotGridCharactersView.ts`, `FillBeatSectionsModal`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **What connects `SUBPLOT_HUES`, `PlotlinesSortMode`, `ValidationIssue` to the rest of the system?**
  _138 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.0772635814889336 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.06210526315789474 - nodes in this community are weakly interconnected._
- **Should `StructureManager` be split into smaller, more focused modules?**
  _Cohesion score 0.05593607305936073 - nodes in this community are weakly interconnected._