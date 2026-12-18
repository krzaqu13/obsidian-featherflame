---
file_type: Bug
obszar: writing
status: otwarty
tags: [architecture, isolated-nodes, graphify, missing-edges, components, widgets]
last_updated: 2026-12-18
priorytet: średni
---

> [!info] Jak wypełnić (usuń ten callout po wypełnieniu)
> Plik typu `bug` opisuje coś, co **istnieje w kodzie, ale nie działa prawidłowo** — niepodłączony komponent, błędne zachowanie, dług techniczny, stub udający działającą funkcję.
> `severity`: krytyczny / wysoki / średni / niski
> `status`: otwarty / w trakcie / zamknięty
> `obszar`: dashboard / connections / writing / worldbuilding / databases / text-editor / settings / architecture / design-system / data-model / global-layout

## Problem

Graphify wykrył **65 izolowanych węzłów** (≤1 krawędź) w grafie Writing — możliwe brakujące krawędzie, nieużywane komponenty lub luki w dokumentacji.

Lista (częściowa z graphify):
- `CellEntryOptions` — typ opcji komórki, gdzie używany?
- `NotionThOptions` — opcje nagłówka tabeli Notion, gdzie używany?
- `SecretChipOptions` — opcje chipa sekretu, gdzie używany?
- `TensionTempoOptions` — opcje pasków napięcia/tempa, gdzie używany?
- `DrawerTabMode` — typ trybu drawera (cell/column), eksportowany z PlotGridState
- `ConfidenceIconWidget` — widget pewności (w `beatSectionEditorExtension` I `PlotGridDrawer`)
- `EmptySectionPlaceholderWidget` — placeholder pustej sekcji (w `beatSectionEditorExtension`)
- `MarkerLineInfo` — info o linii markera (w `beatSectionEditorExtension`)
- `ModalHeaderButton` — przycisk w nagłówku modalnym (w `QuickEditModal`)
- `EntryEditCallbacks` — callbacki edycji wpisu (w `QuickEditModal`)
- `FieldMappingColumnOption`, `FieldMappingModalOptions`, `FieldMappingSecretOption` — opcje FieldMappingModal
- `TEXT_MODES`, `TYPES`, `EVENTS` — stałe w `QuickEditModal`
- `SubcolumnActionChoice`, `SubcolumnModalChoice`, `SubcolumnModalOptions`, `SubcolumnPickerModal` — typy SubcolumnModal
- `ArcDefinitionModalOptions`, `ArcDefinitionSubmitPayload`, `CONFIDENCE_OPTIONS` — typy ArcDefinitionModal
- `CreateEntityOptions`, `CreateAreaOptions`, `HERO_KEYS`, `iconForField` — CreateEntityModal
- `PlotGridHeaderCallbacks`, `PlotGridHeaderOptions` — PlotGridHeader
- `PlotGridOverviewCallbacks`, `QUESTION_KIND_LABELS` — PlotGridOverview
- `ValidationBadgeOptions` — ValidationBadge
- `SecretChipOptions` — SecretChip
- `TensionTempoOptions` — TensionTempoBars
- `NotionThOptions` — NotionTableHeader
- `ColumnMenuCallback`, `openColumnMenuFromHeader` — ColumnHeaderMenu
- `ArcMirrorTableCallbacks`, `renderArcMirrorTable` — ArcMirrorTable
- `CellEntryOptions`, `renderCellEntries`, `renderCellEntriesInteractive`, `ColumnMenuCallback` — PlotGridDrawer
- `EntryGroupSpec`, `EntryListOptions`, `renderAddEntryUI`, `renderEditableEntryList`, `renderEmptyEntries` — EditableEntryList
- `ArcFoundationField`, `FOUNDATION_FIELDS`, `FoundationSaveHandler` — ArcFoundationCards
- `EditableFieldType`, `EditableFieldRow` — EditableFieldRow
- `CreateAreaModal`, `CreateAreaOptions`, `slugifyAreaName` — CreateAreaModal
- `MoveUnassignedEntriesModal` — MoveUnassignedEntriesModal
- `LinkSecretBeatsModal` — LinkSecretBeatsModal
- `DecisionModal`, `DecisionForm` — DecisionModal
- `QuickEditModal` — QuickEditModal
- `FieldMappingModal` — FieldMappingModal
- `SubcolumnModal`, `SubcolumnPickerModal` — SubcolumnModal
- `ArcDefinitionModal` — ArcDefinitionModal
- `CreateEntityModal` — CreateEntityModal
- `ModalShell`, `buildModalShell`, `ModalShellOptions`, `closeActiveSelectMenus`, `createModalSection`, `InlinePropSaveOptions` — ModalShell

## Gdzie w kodzie

Rozproszone po `src/areas/writing/plotgrid/components/`, `src/areas/writing/plotgrid/drawer/`, `src/areas/writing/beatSectionEditorExtension.ts`

## Jak naprawić

1. **Przejrzyj każdy typ** — czy jest eksportowany i używany poza plikiem definicji?
2. **Dodaj brakujące importy** w plikach, które z nich korzystają (graphify nie wykrył krawędzi)
3. **Usuń nieużywane typy** — jeśli typ zdefiniowany, ale nigdzie nie używany
4. **Przenieś wspólne typy** do `src/areas/writing/plotgrid/types.ts` lub `src/models/PlotGridUI.ts` — unifikacja `ConfidenceIconWidget`, `DrawerTabMode`, `PlotGridSelection` itp.
5. **Widgety** (`ConfidenceIconWidget`, `EmptySectionPlaceholderWidget`, `SecretChip`, `TensionTempoBars`, `ValidationBadge`) → wyciągnij do `src/ui/widgets/` jako wspólne komponenty

## Kontekst

- Graphify: "65 isolated node(s) — These have ≤1 connection - possible missing edges or undocumented components."
- Wskazuje na **rozproszoną architekturę komponentów** bez centralnego rejestru typów/widgetów
- Duplikacja: `ConfidenceIconWidget` w `beatSectionEditorExtension` I `PlotGridDrawer` (wszystko w jednym pliku)
- `ModalShell` to hub (27 edges) — ale jego opcje/typy (`ModalShellOptions`, `InlinePropSaveOptions`) są izolowane

> [!idea] [[PlotGridComponents]]
> Przegląd wszystkich 32 komponentów — ujednolicenie typów i wyciągnięcie widgetów.
> [!idea] [[beatSectionEditorExtension]]
> Źródło duplikatu `ConfidenceIconWidget` / `EmptySectionPlaceholderWidget`.