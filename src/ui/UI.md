# FeatherFlame — biblioteka UI (src/ui/)

Zanim napiszesz nowy element UI, sprawdź tutaj, czy czegoś nie można reuse'ować.
Nie dodawaj nowych kolorów hex ani wartości px dla `border-radius`/`font-size` —
używaj zmiennych CSS Obsidiana i edytuj pliki w `src/styles/` (nie rootowy `styles.css`).

## Spis funkcji

| Potrzebujesz | Użyj | Przykład |
|---|---|---|
| Ikona pewności (confidence) z tooltipem i `aria-label` | `renderConfidenceIcon(el, value)` z `src/ui/confidenceIcon.ts` | `QuickEditModal.ts`, `ConfidenceCounters.ts` |
| Wspólna powłoka modala (nagłówek z breadcrumbs/X, przewijane ciało, przypięta stopka) | `buildModalShell(modal, options)` z `src/ui/modalShell.ts` | `QuickEditModal.ts`, `SubcolumnModal.ts`, `ArcDefinitionModal.ts`, `DecisionModal.ts`, `CreateEntityModal.ts`, `FieldMappingModal.ts`, `SceneDetails.ts` |
| Sekcja modala z podziałem i nagłówkiem wielkimi literami | `createModalSection(container, title, options)` z `src/ui/modalShell.ts` | Wszystkie modale powyżej |
| Siatka 2-kolumnowa dla właściwości | `createPropertyGrid(container)` z `src/ui/propertyGrid.ts` | `FieldMappingModal.ts`, `SubcolumnModal.ts`, `CreateAreaModal.ts` |
| Wiersz właściwości: [ikona + etykieta] oraz [slot wartości] | `createPropertyRow(grid, spec)` z `src/ui/propertyGrid.ts` | `FieldMappingModal.ts`, `SubcolumnModal.ts` |
| Klikalna wartość tekstowa/liczbowa/kolorowa w siatce właściwości | `renderInlinePropValue(slot, opts)` z `src/ui/propertyGrid.ts` | `FieldMappingModal.ts`, `SubcolumnModal.ts` |
| Niestandardowe menu rozwijane (pływające, opcjonalna wyszukiwarka, grupy) | `renderStyledSelect(slot, options)` z `src/ui/select.ts` | `FieldMappingModal.ts`, `MoveUnassignedEntriesModal.ts` |
| Pigułka wyboru (dropdown) w wierszu właściwości | `renderPropSelect(slot, options)` z `src/ui/select.ts` | `FieldMappingModal.ts` |
| Zamknięcie wszystkich otwartych menu rozwijanych | `closeActiveSelectMenus()` z `src/ui/select.ts` | Wywoływane w `buildModalShell` przy zamykaniu modala |
| Edytor wielolinijkowy w stylu sekcji OPIS (auto-wysokość, zapis po blur / Ctrl+Enter) | `renderNarrativeTextarea(container, options)` z `src/ui/textarea.ts` | `QuickEditModal.ts` |
| Każdy przycisk, także z ikoną. Rodzaje: `modal`, `modal-sec`, `pg-action`, `ghost`, `icon`, `danger`, `base` (jednorazowy: wygląd z `cls`). Warianty: `default`, `cta`, `warning` / `danger` | `createButton(parent, kind, options)` z `src/ui/button.ts` | `CreateAreaModal.ts`, `QuickEditModal.ts`, `PlotGridDrawer.ts`, `src/areas/writing/` |
| Jednolity stan pusty / placeholder (karta lub kompaktowy tekst kursywą) | `renderEmptyState(parent, options)` z `src/ui/emptyState.ts` | Wspólne placeholdery i puste listy |
| Znacznik statusu (`open`/`partial`/`resolved`/`blocked`), etykieta typu (`arc`/`subplot`/`mechanic`/`secret`), licznik (`neutral`/`highlighted`) | `renderStatusBadge`, `renderTypeLabel`, `renderCounter` z `src/ui/badges.ts` | PlotGrid, Decisions, listy |
| Segmentowy przełącznik widoków w pigułce (`role="tablist"`) | `renderViewSwitcher(parent, options)` z `src/ui/viewSwitcher.ts` | Przełączanie trybów (np. Columns / Table / Graph) |

## Zasady

- Nie twórz nowego komponentu bez zapytania — najpierw sprawdź powyższą tabelę.
- Brak nowych kolorów hex ani wartości `border-radius`/`font-size` w px w TS/CSS. Używaj tokenów `--ff-*` z `src/styles/tokens.css` (opartych na zmiennych Obsidiana).
- Edytuj pliki w `src/styles/`; plik `styles.css` w katalogu głównym jest nadpisywany przy buildzie.
- Uruchom `npm run gates` przed zakończeniem pracy.
