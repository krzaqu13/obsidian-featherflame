---
file_type: Doc
obszar: settings
tags: [books, settings, specyfikacja, adaptacja]
last_updated: 2026-11-23
---

# Moduł Books w ustawieniach — adaptacja do wtyczki Obsidian

Dokument adaptuje specyfikację `Moduł Books w ustawieniach - specyfikacja.md` (aplikacja Electron/React,
`src/features/...`) do realiów tego repozytorium: wtyczki Obsidian pisanej w vanilla TypeScript.

**Decyzje zatwierdzone przed implementacją:** rozbudować istniejący moduł, nie zastępiać go;
plik `Class: Book` jako źródło prawdy, stan UI w `plugin.settings` przez `saveData()`.

## 1. Co się zmienia względem oryginału i dlaczego

| Oryginalna specyfikacja | Adaptacja w tym repozytorium | Powód (zasada projektu) |
|---|---|---|
| React (`.tsx`), hooki, JSX | vanilla DOM: `Setting`, `ButtonComponent`, `Modal`, `createDiv/createEl`, `setIcon` | `AGENTS.md`: tylko natywne API Obsidian, zakaz React/Vue |
| `src/features/settings/books/` + `src/features/writing/books/` | logika w `src/services/`, typy w `src/models/`, UI w istniejącym `src/views/books/` | `AGENTS.md`: `services/` = logika i stan, `views/` = UI, brak wrapperów `src/featherflame` |
| IPC `vault:scan/read/write/...`, `electron/main.ts` | `app.vault`, `app.metadataCache`, `app.fileManager` | wtyczka nie ma backendu; zakaz Node `fs` w kodzie wtyczki |
| `localStorage` (`story-spine-settings`, draft, mapa vaultów) | `plugin.settings.books.activeBookPath` i `plugin.settings.books.setupDraft` + `saveData()` | jedno źródło stanu wtyczki, zgodne z dokumentacją Obsidian |
| Podgląd stanu w `SettingsContext` | odczyt z pliku książki w vaulcie przy każdej aktywacji | pliki Markdown są źródłem prawdy |
| `Class: Book` + pola `folder_*`, płaskie `field_map_<Pole>` | bez zmian, z dodatkowym legacy `Class: Project` | zgodność z istniejącymi książkami i wzorcem z specyfikacji |
| Wymagane klucze `id/name/column_order` | klucze zgodne z `EXPECTED_CLASS_ATTRIBUTES` w `BookService` (`Nazwa`, `ColumnOrder`, `Order`, …) + aliasy EN/PL | nie oznaczać poprawnych plików FeatherFlame jako uszkodzonych |
| Ikony Lucide React | `setIcon` z natywnych ikon Obsidian | brak zależności React |
| `books.css` z tokenami `--accent-*` itd. | dopisek w `src/styles.css` z użyciem zmiennych Obsidian (`--background-*`, `--text-*`, `--accent`, `--radius-*`) | jeden plik stylów wtyczki |
| Testy `scripts/books-scan.test.mjs` | `tests/book-setup.test.ts` (`node --test --import tsx`), czysta logika bez importu `obsidian` | istniejący harness testowy repozytorium |

## 2. Zakres funkcjonalny (bez zmian co do celu)

1. Wybór aktywnej książki spośród plików `Class: Book` w vaulcie. Obie tryby kreatora (od zera i z
   istniejącego folderu) mają zakładki sześciu klas plików; w trybie „od zera" każda zakładka ma
   przełącznik „plik przykładowy" (`includeSamples` w drafcie), a zakładka Beats dodatkowo wybór systemu
   beatów — pliki beatów są generowane z wybranego profilu.
2. Tworzenie nowej książki (struktura 6 folderów + pliki startowe przez istniejący `BookService.createBook`).
3. Przejęcie istniejącego folderu bez modyfikacji frontmattera plików (chyba że użytkownik zatwierdzi poprawki).
4. Automatyczne przypisanie 6 ról na podstawie `Class` i nazwy folderu; uzupełniamy tylko puste role.
5. Podgląd beatów z realnych plików (zwinięty domyślnie, jeden kwadratowy przycisk).
6. Analiza frontmattera z mapowaniem pól systemowych, w zakładkach ról.
7. Opcjonalne poprawki z podglądem frontmattera przed i po zmianach; zapis po zatwierdzeniu, bez kopii zapasowych.
8. Edycja zapisanej książki w tym samym kreatorze.

## 3. Mapa plików (stan docelowy)

| Plik | Rola |
|---|---|
| `src/models/BookConfig.ts` | `BookRole`, `ROLE_DEFS`, `BookFileConfig`, `BookSetupDraft`, typy skanu i poprawek |
| `src/services/bookSetupLogic.ts` | czyste helpery: normalizacja ścieżek/tekstu, parse/generate book file, inferencja ról, skan, analiza pól, plany poprawek |
| `src/services/BookConfigService.ts` | operacje na vaulcie: wczytanie plików, inferencja, skan, apply fixes, podgląd beatów |
| `src/views/books/BookSetupView.ts` | kreator/edycja książki w ustawieniach (create/existing, zakładki ról, confirm) |
| `src/views/books/FixPreviewModal.ts` | modal z planem poprawek, podglądem przed/po i wyborem plików |
| `src/views/books/BooksSettingSection.ts` | rozszerzenie: karta aktywnej książki, wybór, skan, wejście w kreator |
| `src/settings.ts`, `src/main.ts` | `books` w ustawieniach wtyczki + instancja `BookConfigService` |
| `src/styles.css` | style `feather-flame-book-setup-*` |
| `tests/book-setup.test.ts` | testy czystej logiki |

`BookCustomizeInlineView` i `BookService` zostają — kreator z specyfikacji dodaje warstwę konfiguracji
książki, nie zastępuje edytora elementów fabularnych. Pojedynczym wejściem do kreatora jest przycisk
„Nowa książka" w nagłówku (tryb „Przejmij folder" wybierany jest przełącznikiem w kreatorze).
Stary `BookCreateModal` został usunięty po zatwierdzeniu — karty aktywnej książki w ustawieniach są
zwartą, jednowierszową wersją (szczegóły i liczniki w jednym wierszu).

## 4. Dane

- `BookFileConfig` w pliku `<root>/<Nazwa>.md`: `Class: Book`, `schema_version`, `beats_system`,
  `folder_<role>`, `field_map_<Pole>: <klucz>`, opcjonalnie `field_aliases` i `custom_area_*`.
- `plugin.settings.books`:
  - `activeBookPath: string | null` — **tylko** jednorazowa migracja do znacznika `active: true` w pliku książki; po migracji jest czyszczony,
  - `setupDraft: BookSetupDraft | null` — niedokończony formularz; `null` = kreator zamknięty.
- Aktywna książka, profil struktury (`structure_profile`) i systemy beatów (`story_beats`) są zapisywane w pliku `Class: Book`. Ustawienia wtyczki trzymają tylko kopie robocze tych danych.
- Draft jest zapisywany przy każdej zmianie pól; anulowanie go czyści i **nie zmienia** aktywnej książki.
- `setupDraft.systemFieldDecisions` (`${role}:${field}` → `create`/`ignore`) decyduje, co zrobić z polem
  systemowym, dla którego skan nie znalazł klucza: domyślnie `create`, czyli dodanie atrybutu do plików
  roli przy zapisie książki (przez `applyFixes`); `ignore` zachowuje brak mapowania.
- Przycisk „Zdejmij" czyści `activeBookPath`; nie przełącza automatycznie na kolejną książkę i nie usuwa
  plików z vaultu.
- Aktywna książka jest ustawiana dopiero po udanym zapisie i ponownym odczycie pliku (walidacja).
- Nie ma już wpisów projektów w `localStorage`. `ProjectManager` jest widokiem zgodności na pliki
  `Class: Book`: `getActiveProject()` czyta aktywny plik i jego konfigurację, `id`/`filePath` to ścieżka
  książki, `rootFolder` pochodzi z `folder_<role>`, dane widoków (`title`, `icon`, `color`,
  `beatModelName`, `customBeats`) zapisują się w frontmatterze książki.
- Stare dane projektów są jednorazowo importowane do plików książek przy `onLayoutReady`, po czym
  klucz `feather-flame-projects` jest usuwany z `localStorage`.
- Ostatnia zakładka kreatora (w obu trybach) to „Zatwierdź i zapisz". Podsumowanie ma podzakładki:
  „Pliki" (do dodania/usunięcia), „Frontmatter książki" (diff `+`, `-`, `~`) i „Pliki fabularne"
  (frontmatter plików przykładowych i plan poprawek). Wybór podzakładki jest
  zapisywany w `draft.confirmSubTab`.
- Pod polem „Aktywna książka" wyświetlana jest lista wszystkich zapisanych książek (`Class: Book`),
  nie tylko aktywnej — nieaktywne mają przycisk „Ustaw".
- `src/views/books/scrollUtils.ts` zachowuje `scrollTop` przewijalnego przodka przy każdym rebuildie DOM
  (`containerEl.empty()`), co eliminuje skakanie na górę ustawień po kliknięciach.
- Przełączanie zapisanych książek wyłącznie z listy rozwijanej w sekcji „Konfiguracja książki".
  Stara lista kart projektów została usunięta z ustawień na życzenie — razem z nią zniknął przycisk
  „Dostosuj elementy" (`BookCustomizeInlineView` pozostaje w repozytorium, ale nie jest podłączony).

## 5. Pułapki przeniesione z oryginału (i ich Obsidian-odpowiedniki)

1. Pliki rozpoznajemy po `file.path` (ma rozszerzenie), nie po `basename`.
2. Ścieżki z UI mogą mieć `\` — zawsze normalizujemy do `/` przed porównaniem (`normPath`, `pathIsInside`).
3. Oryginalny `vault:read` nie rzuca przy braku pliku — w Obsidian używamy `getAbstractFileByPath`, nie próbujemy czytać „na ślepo".
4. Skan podfolderu nie zmienia korzenia vaultu — wtyczka nie ma pojęcia `activeVaultRoot`.
5. Auto-przypisanie uzupełnia tylko puste pola; świadome czyszczenie zapisujemy jako `manuallyCleared` w drafcie.
6. Auto-skan nie zależy od przypisań w Depends efektu — w vanilla DOM nie ma efektów; odświeżamy jawnie po zmianie folderu książki.
7. Mapowanie pól systemowych zapisujemy wyłącznie w pliku książki (`field_map_*`).
8. Wynik skanu to podgląd; poprawki wymagają zatwierdzenia w modalu. Kopii zapasowych nie tworzymy.

## 6. Weryfikacja

`npm run build` (tsc + esbuild, aktualizuje `main.js` i `styles.css`), `npm test`, ewentualnie `npm run lint`.
