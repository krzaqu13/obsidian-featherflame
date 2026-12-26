# Graph Report - featherflame-writing-hIutZL  (2026-12-26)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 334 nodes · 776 edges · 10 communities (5 shown, 5 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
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

## God Nodes (most connected - your core abstractions)
1. `StoryGraphView` - 77 edges
2. `ManuscriptView` - 42 edges
3. `SceneReader` - 30 edges
4. `StoryGraphReader` - 26 edges
5. `WritingBoard` - 22 edges
6. `TimelineView` - 21 edges
7. `SceneDetails` - 18 edges
8. `WritingArea` - 12 edges
9. `buildFormattingToolbar()` - 12 edges
10. `upsertBeatSectionContent()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `StoryGraphView` --references--> `StoryGraphReader`  [EXTRACTED]
  src/areas/writing/StoryGraphView.ts → src/services/StoryGraphReader.ts
- `WritingArea` --references--> `StoryGraphView`  [EXTRACTED]
  src/areas/writing/WritingArea.ts → src/areas/writing/StoryGraphView.ts
- `ManuscriptView` --references--> `SceneReader`  [EXTRACTED]
  src/areas/writing/ManuscriptView.ts → src/services/SceneReader.ts
- `WritingArea` --references--> `ManuscriptView`  [EXTRACTED]
  src/areas/writing/WritingArea.ts → src/areas/writing/ManuscriptView.ts
- `TimelineView` --references--> `SceneReader`  [EXTRACTED]
  src/areas/writing/TimelineView.ts → src/services/SceneReader.ts

## Import Cycles
- None detected.

## Communities (10 total, 5 thin omitted)

### Community 3 - "Community 3"
Cohesion: 0.10
Nodes (18): buildFormattingToolbar(), clearFormatting(), indentLines(), outdentLines(), setLinePrefix(), toggleLinePrefix(), toggleNumberedList(), wrapSelection() (+10 more)

### Community 4 - "Community 4"
Cohesion: 0.12
Nodes (26): buildSectionId(), escapeRegExp(), ExpectedBeatSection, fillMissingBeatSections(), findSectionMarkerRange(), foldPolishAscii(), formatSectionEntry(), formatSectionMarker() (+18 more)

### Community 5 - "Community 5"
Cohesion: 0.10
Nodes (10): allowBeatMarkerMutation, buildBeatSectionDecorations(), collectMarkerLines(), ConfidenceIconWidget, createBeatSectionEditorExtension(), EmptySectionPlaceholderWidget, formatFallbackLabel(), MarkerLineInfo (+2 more)

### Community 8 - "Community 8"
Cohesion: 0.13
Nodes (6): ConfirmModal, renderAutocompleteInput(), renderTagPillInput(), renderPills(), SceneDetails, updateIntensityColor()

### Community 9 - "Community 9"
Cohesion: 0.29
Nodes (10): ActChapterValue, compareActChapter(), compareScenesByActChapter(), EPILOGUE_ACT, getActDisplayLabel(), isEpilogueAct(), isPrologueAct(), isPureNumericActChapter() (+2 more)

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `StoryGraphView` connect `Community 0` to `Community 3`, `Community 6`, `Community 7`?**
  _High betweenness centrality (0.419) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.0687719298245614 - nodes in this community are weakly interconnected._
- **Why does `ManuscriptView` connect `Community 2` to `Community 1`, `Community 3`, `Community 6`?**
  _High betweenness centrality (0.204) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.10609756097560975 - nodes in this community are weakly interconnected._
- **Why does `SceneReader` connect `Community 1` to `Community 2`, `Community 3`, `Community 6`?**
  _High betweenness centrality (0.128) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.13630229419703105 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.10384068278805121 - nodes in this community are weakly interconnected._