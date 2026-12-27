---
file_type: Doc
obszar: writing
tags: [plotgrid, writer, frontmatter, saving, cells, secrets, mappings, arc-definitions, decisions]
last_updated: 2026-12-18
---

# PlotGridWriter — Zapis danych z PlotGrid do plików

## Co to jest

`PlotGridWriter` (`src/services/plotGridWriter.ts`, ~2700 linii) to serwis odpowiedzialny za **zapisywanie zmian** z UI PlotGrid do plików Markdown (frontmatter). Obsługuje: komórki siatki (Arc/Subplot/Mechanic), zdarzenia sekretów, mapowania pól, definicje arcy, usuwanie encji, porządkowanie kolumn.

## Jak to działa

### Główne metody publiczne

| Metoda | Opis |
|--------|------|
| `saveCellEntries(beatFilePath, colId, sub, colType, entries, statuses)` | Zapisuje listę wpisów komórki + ich pewność (`_stan`) |
| `saveSecretEvents(beatFilePath, secretId, events)` | Zapisuje zdarzenia sekretu (`seed`/`partial`/`reveal`/`undermine`) |
| `saveFieldMappings(bookFilePath, mappings)` | Zapisuje `plotgrid_field_map` w pliku książki |
| `deleteEntity(filePath)` | Usuwa plik encji (beat, arc, subplot, mechanic, secret, decision, character, scene) + czyści referencje w beaty |
| `reorderColumns(bookFilePath, colIds)` | Zmienia kolejność kolumn (aktualizuje `column_order` w plikach Arc/Subplot/Mechanic) |
| `renameColumn(oldId, newId, colType)` | Zmienia nazwę kolumny — przepisuje klucze w beaty + aktualizuje plik właściciela |
| `hideColumn(colId, hidden)` | Dodaje/usuwa z `plotgrid_hidden_columns` w Book |
| `toggleHiddenSecrets(bookFilePath, hidden)` | `plotgrid_hidden_secrets` w Book |
| `saveSubcolumn(ownerFilePath, slug, label?)` | Dodaje podkolumnę do Arc/Subplot/Mechanic |
| `deleteSubcolumn(ownerFilePath, slug)` | Usuwa podkolumnę — czyści wpisy w beaty, robi backup |
| `renameSubcolumn(ownerFilePath, oldSlug, newSlug)` | Zmienia slug podkolumny — przepisuje klucze w beaty |

### Zapis komórek (`saveCellEntries`)

```typescript
// entries: string[] — wartości wpisów
// statuses: ('pewne'|'czesciowo'|'robocze'|'puste')[] — równoległa lista
```

Logika:
1. Czyta beat przez `PlotGridReader` (lub cache)
2. Buduje klucz docelowy: `arc_<id>`, `arc_<id>_<sub>`, `subplot_<id>_<sub>`, `mechanic_<id>_<sub>` (historycznie `kom_<id>`)
3. Zapisuje `entries` jako listę YAML (nawet 1 element = lista)
4. Zapisuje `statuses` do klucza `_stan` (np. `arc_merharin_rana_stan: [PEWNE, ROBOCZE]`)
5. Używa `processFrontMatter` (Obsidian API) — bezpieczny, atomowy zapis

### Zapis sekretów (`saveSecretEvents`)

```typescript
// events: { kind: 'seed'|'partial'|'reveal'|'undermine', beatFilePath }[]
```

Zapisuje do beatów klucze: `secret_seed`, `secret_partial`, `secret_reveal`, `secret_undermine` (listy ID sekretów).

### Usuwanie encji (`deleteEntity`)

1. Usuwa plik (Obsidian `vault.delete`)
2. Dla kolumn (Arc/Subplot/Mechanic): czyści odpowiednie klucze `arc_<id>*` / `subplot_<id>*` / `mechanic_<id>*` we **wszystkich** beatach
3. Dla sekretu: czyści `secret_*` we wszystkich beatach
4. Dla beat: czyści `beat:` w scenach
5. Robi backupy w `.feather-flame/backups/` przed destrukcyjnymi zmianami

### Mapowania pól (`saveFieldMappings`)

Serializuje `PlotGridFieldMapping[]` do JSON w jednym polu YAML `plotgrid_field_map` w pliku książki. Format:

```yaml
plotgrid_field_map: >-
  [{"pole":"WplywLukMerharina","typ":"cell","cel":"arc_merharin_rana"},{"pole":"Wskazowka","typ":"secret","cel":"S1","zdarzenie":"pelne"}]
```

## Powiązania

- Używa: `app.vault`, `app.fileManager.processFrontMatter`, `PlotGridReader` (do odczytu przed zapisem), `BookConfigService` (do Book)
- Wywoływany z: `PlotGridView` (handelery drawera, modale), `QuickEditModal`, `FieldMappingModal`, `SubcolumnModal`, `ArcDefinitionModal`, `CreateEntityModal`, `MoveUnassignedEntriesModal`
- Komunikuje się z: `DecisionWriter` (decyzje), `ArcDefinitionWriter` (fundament arcy)

## Znane problemy

- **Brak transakcyjności** — sekwencja zapisów (beat + book + inne beatty) nie jest atomowa; awaria w połowie zostaje niespójny stan.
- `deleteEntity` iteruje po **wszystkich** beatach przy usuwaniu kolumny — wolne przy dużej liczbie beatów (100+).
- Backupy (`.feather-flame/backups/`) rosną nieskończenie — brak polityki retencji / czyszczenia.
- `renameColumn` / `renameSubcolumn` — przepisywanie kluczy w pętli po beatach; brak progress indicatora.
- Mapowania pól (`plotgrid_field_map`) zapisywane jako JSON-string w YAML — trudne do recenzji w git diff.