# Graph Report - featherflame  (2026-12-18)

## Corpus Check
- 118 files · ~121,553 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1428 nodes · 4634 edges · 45 communities (34 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 64 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `54972a91`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StoryGraphView
- PlotGridView
- StructurePresets.ts
- BeatDefinition
- ManuscriptView
- CharactersView.ts
- settings.ts
- StoryBeatsPresets.ts
- BookConfigService
- PlotGridReader
- bookSetupLogic.ts
- PlotGridMatrixView.ts
- BookSetupView
- plotGridMappingLogic.ts
- EntryConfidence.ts
- beatSectionsLogic.ts
- FeatherFlameSidebarView
- BookSetupView.ts
- QuickEditModal.ts
- openQuestionsLogic.ts
- ModalShell.ts
- plural
- main.ts
- PlotGridDrawer.ts
- FeatherFlamePlugin
- SceneReader
- QuickEditModal
- ProjectManager
- StructureManager
- PlotGridState
- WritingBoard
- StoryBeatsSettingSection
- BookService
- ArcDefinitionModal.ts
- FeatherFlameMainView.ts
- SubcolumnChoiceModal
- FeatherFlameMainView
- PlotlinesView
- TimelineView
- FieldMappingModal
- createModalSection
- PlotGridView.ts
- PlotGridCharactersView.ts
- Decision.ts
- WritingArea

## God Nodes (most connected - your core abstractions)
1. `FeatherFlamePlugin` - 118 edges
2. `StoryGraphView` - 82 edges
3. `PlotGridView` - 63 edges
4. `plural()` - 51 edges
5. `PlotGridState` - 45 edges
6. `ManuscriptView` - 43 edges
7. `Scene` - 39 edges
8. `cellValue()` - 37 edges
9. `BookSetupView` - 36 edges
10. `BookConfigService` - 32 edges

## Surprising Connections (you probably didn't know these)
- `PlotGridMatrixViewCallbacks` --references--> `GridCol`  [EXTRACTED]
  src/areas/writing/plotgrid/views/PlotGridMatrixView.ts → src/areas/writing/plotgrid/state/PlotGridState.ts
- `SecretBeatLinkProposal` --references--> `Beat`  [EXTRACTED]
  src/services/secretMatchingLogic.ts → src/models/Beat.ts
- `PlotlinesView` --references--> `FeatherFlamePlugin`  [EXTRACTED]
  src/areas/connections/PlotlinesView.ts → src/main.ts
- `FeatherFlameMainView` --references--> `PlotlinesView`  [EXTRACTED]
  src/views/FeatherFlameMainView.ts → src/areas/connections/PlotlinesView.ts
- `PlotGridArea` --references--> `PlotGridView`  [EXTRACTED]
  src/areas/plotgrid/PlotGridArea.ts → src/areas/writing/PlotGridView.ts

## Import Cycles
- 3-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 3-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 3-file cycle: `src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/ProjectSelector.ts -> src/main.ts`
- 3-file cycle: `src/services/dataJsonHygieneLogic.ts -> src/settings.ts -> src/views/DataJsonHygieneModal.ts -> src/services/dataJsonHygieneLogic.ts`
- 3-file cycle: `src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts`
- 3-file cycle: `src/main.ts -> src/services/plotGridWriter.ts -> src/services/arcDefinitionWriter.ts -> src/main.ts`
- 3-file cycle: `src/main.ts -> src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/main.ts`
- 3-file cycle: `src/areas/writing/WritingArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`
- 3-file cycle: `src/areas/connections/PlotlinesView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/connections/PlotlinesView.ts`
- 3-file cycle: `src/layout/FeatherFlameLayout.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/layout/FeatherFlameLayout.ts`
- 3-file cycle: `src/areas/plotgrid/PlotGridArea.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/plotgrid/PlotGridArea.ts`
- 4-file cycle: `src/areas/worldbuilding/CharactersView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts -> src/areas/worldbuilding/CharactersView.ts`
- 4-file cycle: `src/areas/worldbuilding/WorldbuildingArea.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/worldbuilding/WorldbuildingArea.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/main.ts -> src/views/FeatherFlameSidebarView.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/StoryGraphView.ts -> src/services/StoryGraphReader.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/StoryGraphView.ts`
- 4-file cycle: `src/areas/writing/TimelineView.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts -> src/areas/writing/TimelineView.ts`
- 4-file cycle: `src/settings.ts -> src/views/books/BooksSettingSection.ts -> src/views/books/BookSetupView.ts -> src/views/books/BeatsPreviewHelper.ts -> src/settings.ts`
- 4-file cycle: `src/areas/writing/SceneDetails.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingBoard.ts -> src/areas/writing/SceneDetails.ts`
- 4-file cycle: `src/areas/writing/WritingArea.ts -> src/areas/writing/WritingBoard.ts -> src/main.ts -> src/views/FeatherFlameMainView.ts -> src/areas/writing/WritingArea.ts`

## Communities (45 total, 11 thin omitted)

### Community 0 - "StoryGraphView"
Cohesion: 0.05
Nodes (16): ACT_COLORS, ConnectionItem, LayerFlag, MARGIN, StoryGraphView, BeatSegment, GraphScene, GraphYMode (+8 more)

### Community 1 - "PlotGridView"
Cohesion: 0.06
Nodes (16): renderPlotGridHeader(), renderPlotGridTopbarControls(), showCreateMenu(), showOptionsMenu(), buildPlotGridTabs(), CORE_TAB_DEFS, CorePlotGridTabId, fromCustomTabId() (+8 more)

### Community 2 - "StructurePresets.ts"
Cohesion: 0.12
Nodes (17): ALL_STRUCTURE_PRESETS, cloneStructureProfile(), createDefaultStructureSettings(), createProfileFromPreset(), DEFAULT_FIELD_MAP, EMPTY_STRUCTURE_PRESET, SANDERSON_9_ARC_ELEMENTS, SANDERSON_9_BEATS (+9 more)

### Community 3 - "BeatDefinition"
Cohesion: 0.11
Nodes (13): BeatDefinition, ALL_LIBRARY_ITEMS, ClassAnalysis, CreateBookOptions, CreatedBook, EXPECTED_CLASS_ATTRIBUTES, FolderInspectionReport, FolderStatus (+5 more)

### Community 4 - "ManuscriptView"
Cohesion: 0.08
Nodes (19): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+11 more)

### Community 5 - "CharactersView.ts"
Cohesion: 0.08
Nodes (36): CharactersView, ArcFoundationField, FOUNDATION_FIELDS, FoundationSaveHandler, renderArcFoundationCards(), CreateEntityField, EditableFieldHost, EditableFieldRowCallbacks (+28 more)

### Community 6 - "settings.ts"
Cohesion: 0.16
Nodes (16): BooksSettingsState, StoryBeatsSettings, ProjectStructureSettings, applySafeDataJsonRepairs(), buildDataJsonHygienePlan(), DataJsonHygieneIssue, DataJsonHygienePlan, duplicateProfileGroups() (+8 more)

### Community 7 - "StoryBeatsPresets.ts"
Cohesion: 0.12
Nodes (17): BeatLibraryCategory, BeatLibraryItem, BeatSourceKind, BeatSystemConfig, CLASSIC_DRAMATIC_BEATS, CLASSIC_DRAMATIC_DESC, createDefaultStoryBeatsSettings(), CUSTOM_BEAT_MODEL_DESC (+9 more)

### Community 8 - "BookConfigService"
Cohesion: 0.19
Nodes (4): BookFileConfig, FileEntry, RoleAssignment, BookConfigService

### Community 9 - "PlotGridReader"
Cohesion: 0.11
Nodes (21): Decision, ParsedBeatBody, frontmatterValue(), hasFrontmatterKey(), DecisionGraphLayer, parseDecisionIdList(), mappingCellKey(), toAttributeText() (+13 more)

### Community 10 - "bookSetupLogic.ts"
Cohesion: 0.06
Nodes (58): ConfirmSubTab, createEmptyBookConfig(), FieldAnalysis, FieldFix, FileRepair, FileStatus, FixKind, FolderInfo (+50 more)

### Community 11 - "PlotGridMatrixView.ts"
Cohesion: 0.19
Nodes (32): ArcMirrorTableCallbacks, isUncertainStatus(), renderArcMirrorTable(), renderCellEntriesInteractive(), ColumnMenuCallback, openColumnMenuFromHeader(), addColumnResizeHandle(), addResizableTableColumns() (+24 more)

### Community 12 - "BookSetupView"
Cohesion: 0.17
Nodes (11): BookRole, BookSetupDraft, buildFieldCreationPlan(), buildRepairPlan(), defaultValueFor(), fieldDecisionKey(), hasExistingBeatFiles(), isCustomBeatPresetId() (+3 more)

### Community 13 - "plotGridMappingLogic.ts"
Cohesion: 0.11
Nodes (25): EVENTS, FieldMappingColumnOption, FieldMappingModalOptions, FieldMappingSecretOption, TEXT_MODES, TYPES, ModalHeaderButton, ModalShellRefs (+17 more)

### Community 14 - "EntryConfidence.ts"
Cohesion: 0.15
Nodes (25): CellEntryOptions, renderCellEntries(), computeConfidenceCounts(), ConfidenceCounts, renderConfidenceCounters(), EntryEditCallbacks, EntryGroupSpec, EntryListOptions (+17 more)

### Community 15 - "beatSectionsLogic.ts"
Cohesion: 0.06
Nodes (48): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), ConfidenceIconWidget, createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo (+40 more)

### Community 16 - "FeatherFlameSidebarView"
Cohesion: 0.12
Nodes (7): FeatherFlameFileBrowserView, FeatherFlameInnerSidebarView, asList(), asText(), FeatherFlameSidebarView, linkAlias(), normalizePath()

### Community 17 - "BookSetupView.ts"
Cohesion: 0.15
Nodes (11): BOOK_ROLES, createEmptyDraft(), mergeAssignments(), pathBasename(), DEFAULT_ROLE_FOLDER, emptyFilesByRole(), SAMPLE_FILES, BooksSettingSection (+3 more)

### Community 18 - "QuickEditModal.ts"
Cohesion: 0.11
Nodes (30): BEAT_STATUS_CHOICES, CONFIDENCE_COLORS, STATUS_CHOICES, renderSecretChip(), renderSecretLegend(), SecretChipOptions, renderTensionTempoBars(), TensionTempoOptions (+22 more)

### Community 19 - "openQuestionsLogic.ts"
Cohesion: 0.26
Nodes (16): renderDecisionsView(), buildDecisionGraphLayers(), collectOpenQuestions(), computeLegendSummary(), computeSupersededMap(), ConfidenceSummaryCounts, emptyConfidence(), findDecisionById() (+8 more)

### Community 20 - "ModalShell.ts"
Cohesion: 0.10
Nodes (22): CreateAreaModal, CreateAreaOptions, buildModalShell(), closeActiveSelectMenus(), createPropertyGrid(), createPropertyRow(), InlinePropSaveOptions, ModalSegmentItem (+14 more)

### Community 21 - "plural"
Cohesion: 0.13
Nodes (19): getSubplotColor(), PlotlinesSortMode, SUBPLOT_HUES, renderAutocompleteInput(), renderTagPillInput(), SceneDetails, SceneDetailsCallbacks, SwimlaneGroupBy (+11 more)

### Community 22 - "main.ts"
Cohesion: 0.10
Nodes (19): BeatSectionFillTarget, FillBeatSectionsModal, AREA_ORDER, AreaId, FEATHER_FLAME_EVENT_AREA_CHANGED, FEATHER_FLAME_EVENT_SELECT_COLUMN, FEATHER_FLAME_EVENT_TAB_CHANGED, FEATHER_FLAME_FILE_BROWSER_VIEW_TYPE (+11 more)

### Community 23 - "PlotGridDrawer.ts"
Cohesion: 0.22
Nodes (15): renderEntryGroups(), renderEditableFieldBox(), PlotGridDrawerCallbacks, PlotGridDrawerOptions, renderBeatContent(), renderCellContent(), renderCharacterContent(), renderColumnContent() (+7 more)

### Community 24 - "FeatherFlamePlugin"
Cohesion: 0.09
Nodes (4): PlotGridArea, FeatherFlamePlugin, FeatherFlameSettingTab, renderProjectSelector()

### Community 26 - "QuickEditModal"
Cohesion: 0.19
Nodes (5): renderInlinePropValue(), renderNarrativeTextarea(), renderPropSelect(), QuickEditModal, PlotGridSelection

### Community 27 - "ProjectManager"
Cohesion: 0.17
Nodes (4): FeatherFlameProject, ProjectsData, ProjectManager, BookCustomizeInlineView

### Community 29 - "PlotGridState"
Cohesion: 0.12
Nodes (6): PlotGridHeaderCallbacks, PlotGridOverviewCallbacks, QuickEditModalOptions, PlotGridState, PlotGridTabId, PlotGridDecisionsViewCallbacks

### Community 33 - "ArcDefinitionModal.ts"
Cohesion: 0.16
Nodes (6): ArcDefinitionModal, ArcDefinitionModalOptions, ArcDefinitionSubmitPayload, CONFIDENCE_OPTIONS, ConfirmModal, ArcDefinitionUpdate

### Community 34 - "FeatherFlameMainView.ts"
Cohesion: 0.15
Nodes (8): getActiveTab(), TabDef, TABS_BY_AREA, WorldbuildingArea, BoardGroupBy, BoardMode, FEATHER_FLAME_EVENT_DATA_CHANGED, FeatherFlameLayout

### Community 40 - "createModalSection"
Cohesion: 0.17
Nodes (6): CreateEntityModal, CreateEntityOptions, HERO_KEYS, iconForField(), LinkSecretBeatsModal, createModalSection()

### Community 43 - "PlotGridView.ts"
Cohesion: 0.14
Nodes (26): DrawerTabMode, GridCol, PlotGridData, allSecretIds(), AnyColumn, kindsOfSecret(), validatePlotGrid(), ValidationIssue (+18 more)

### Community 44 - "PlotGridCharactersView.ts"
Cohesion: 0.43
Nodes (6): buildRoleColumns(), getCharacterRoleText(), normAscii(), PlotGridCharactersViewCallbacks, renderPlotGridCharactersView(), RoleColumnSpec

### Community 45 - "Decision.ts"
Cohesion: 0.20
Nodes (6): DecisionModal, DECISION_STATUS_LABELS, DECISION_STATUS_ORDER, DecisionForm, DecisionStatus, DecisionWriter

## Knowledge Gaps
- **130 isolated node(s):** `SUBPLOT_HUES`, `PlotlinesSortMode`, `ValidationIssue`, `AnyColumn`, `MARGIN` (+125 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `FeatherFlamePlugin` connect `FeatherFlamePlugin` to `StoryGraphView`, `PlotGridView`, `StructurePresets.ts`, `BeatDefinition`, `ManuscriptView`, `CharactersView.ts`, `settings.ts`, `StoryBeatsPresets.ts`, `BookConfigService`, `PlotGridReader`, `bookSetupLogic.ts`, `BookSetupView`, `beatSectionsLogic.ts`, `FeatherFlameSidebarView`, `BookSetupView.ts`, `plural`, `main.ts`, `PlotGridDrawer.ts`, `SceneReader`, `ProjectManager`, `StructureManager`, `WritingBoard`, `StoryBeatsSettingSection`, `BookService`, `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `PlotlinesView`, `TimelineView`, `PlotGridView.ts`, `Decision.ts`, `WritingArea`?**
  _High betweenness centrality (0.354) - this node is a cross-community bridge._
- **Why does `StoryGraphView` connect `StoryGraphView` to `FeatherFlameMainView.ts`, `FeatherFlameMainView`, `WritingArea`, `plural`, `FeatherFlamePlugin`?**
  _High betweenness centrality (0.094) - this node is a cross-community bridge._
- **Why does `PlotGridView` connect `PlotGridView` to `PlotGridView.ts`, `Decision.ts`, `beatSectionsLogic.ts`, `PlotGridDrawer.ts`, `FeatherFlamePlugin`, `QuickEditModal`, `PlotGridState`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **What connects `SUBPLOT_HUES`, `PlotlinesSortMode`, `ValidationIssue` to the rest of the system?**
  _130 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StoryGraphView` be split into smaller, more focused modules?**
  _Cohesion score 0.050997425997425995 - nodes in this community are weakly interconnected._
- **Should `PlotGridView` be split into smaller, more focused modules?**
  _Cohesion score 0.06018518518518518 - nodes in this community are weakly interconnected._
- **Should `StructurePresets.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11827956989247312 - nodes in this community are weakly interconnected._