---
file_type: Doc
obszar: docs
tags: [system-dokumentacji, frontmatter, szablony, konwencje]
last_updated: 2026-12-18
---

# System Dokumentacji FeatherFlame — Instrukcje Główne

Ten plik jest **jedynym źródłem prawdy** o strukturze, frontmatterze i zasadach dokumentacji w tym vault. Wszystkie inne pliki (`Wytyczne plików — *.md`, szablony w `00-project/`) muszą być spójne z tym dokumentem.

---

## 1. Architektura katalogów (topologia)

```
docs/feather_flame_docs/
├── 00-project/              # Szablony plików (tylko tu!)
│   ├── doc-file-template.md          # → typ: Doc
│   ├── doc-file-template-bug.md      # → typ: Bug
│   ├── doc-file-template-vision.md   # → typ: Vision
│   ├── doc-file-template-project.md  # → typ: Project
│   └── doc-file-template-index.md    # → typ: Index
├── 01-design-system/        # Tokeny, motywy, typografia
├── 02-architecture/         # Stan globalny, IPC, system kart, warstwa Electron
├── 03-areas/                # Domeny funkcjonalne (mapa 1:1 na src/areas/)
│   ├── Connections/
│   ├── Dashboard/
│   ├── Databases/
│   ├── Settings/
│   ├── Texteditor/
│   ├── Worldbuilding/
│   └── Writing/
├── 03-data-model/           # Modele danych, frontmatter klas (Book, Beat, Arc, itd.)
├── 04-global-layout/        # Left/Right Sidebar, globalne panele
├── 05-bugs-and-problems/    # Wzorce przekrojowe (nie pojedyncze bugi!)
├── 06-doc-databases/        # (opcjonalnie) bazy danych dokumentacyjnych
├── copilot/                 # Własne skille automatyzujące vault
├── MetadataMenu/            # Konfiguracja klas Metadata Menu
├── DOCS_SYSTEM.md           # TEN PLIK
├── Wytyczne plików — frontmatter klas.md
├── Wytyczne plików — statusy i stan siatki.md
├── Wytyczne plików — zasady ogólne.md
└── Indexs.base              # (jeśli istnieje) zapytania Dataview/Waypoint
```

**Zasada:** Numeracja folderów (00–06) = kolejność od ogólnego do szczegółowego. Nie zmieniaj kolejności.

---

## 2. Typy plików (`file_type`) i ich frontmatter

| `file_type` | Przeznaczenie | Wymagane pola frontmatter | Opcjonalne pola | Gdzie żyje |
|-------------|---------------|---------------------------|-----------------|------------|
| **Doc** | Co już działa (stan obecny) | `file_type`, `obszar`, `tags[]`, `last_updated` | — | W folderze obszaru (np. `03-areas/Writing/`) |
| **Bug** | Co jest zepsute w kodzie | `file_type`, `obszar`, `status`, `tags[]`, `last_updated`, `priorytet` | — | W folderze obszaru LUB `05-bugs-and-problems/` (wzorce) |
| **Vision** | Co ma powstać (pomysł/plan) | `file_type`, `obszar`, `status`, `priorytet`, `tags[]`, `last_updated` | — | W folderze obszaru |
| **Project** | Plan realizacji Vision | `file_type`, `obszar`, `status`, `priorytet`, `tags[]`, `source`, `last_updated` | — | W folderze obszaru (obok Doc/Bug/Vision) |
| **Index** | Spis treści + embed `.base` | `file_type`, `obszar` (opcjonalne), `bugs_count`, `docs_count`, `projects_count`, `vision_count` | — | Na poziomie folderu (np. `01-design-system/01-design-system.md`) |

### Pola frontmatter — definicje

| Pole | Format | Zasady |
|------|--------|--------|
| `file_type` | `Doc` \| `Bug` \| `Vision` \| `Project` \| `Index` | **Zawsze pierwszy** po `---`. Dokładnie taka wielkość liter. |
| `obszar` | `design-system` \| `architecture` \| `connections` \| `dashboard` \| `databases` \| `text-editor` \| `settings` \| `worldbuilding` \| `writing` \| `data-model` \| `global-layout` \| `bugs-and-problems` \| `docs` | Mniejszościowe, myślniki. Dla `Index` opcjonalne (indeksy zbiorcze). |
| `status` | Bug: `otwarty` \| `w trakcie` \| `zamknięty` · Vision/Project: `pomysł` \| `zaplanowane` \| `zrealizowane` | Tylko dla Bug/Vision/Project. Doc nie ma statusu. |
| `priorytet` | `krytyczny` \| `wysoki` \| `średni` \| `niski` | Tylko Bug/Vision/Project. |
| `tags` | `[]` — lista stringów | Zawsze tablica, nawet pusta. |
| `last_updated` | `YYYY-MM-DD` | Aktualizuj przy każdej edycji treści. |
| `source` | `[[Wikilink do Vision]]` | Tylko Project. Wikilink do pliku Vision, z którego powstał plan. |
| `*_count` | liczba | Tylko Index. Automatyzowane przez Waypoint/Dataview. |

---

## 3. Szablony — jak tworzyć nowe pliki

**Zawsze kopiuj z `00-project/`** — nie pisz frontmattera od pamięci.

### Procedura:
1. Otwórz właściwy szablon w `00-project/`
2. Skopiuj całą treść (frontmatter + sekcje + callout instrukcyjny)
3. Wklej w nowym pliku w odpowiednim folderze obszaru
4. Wypełnij frontmatter (wszystkie pola!)
5. Usuń callout `> [!info] Jak wypełnić...`
6. Napisz treść zgodnie z sekcjami szablonu

### Mapowanie szablon → typ:
- `doc-file-template.md` → `Doc`
- `doc-file-template-bug.md` → `Bug`
- `doc-file-template-vision.md` → `Vision`
- `doc-file-template-project.md` → `Project`
- `doc-file-template-index.md` → `Index`

---

## 4. Indeksy (`file_type: Index`) i Waypoint

Każdy folder obszarowy (np. `03-areas/Writing/`) ma swój plik indeksu o nazwie `<folder>.md` (np. `Writing.md`).

### Struktura indeksu:
```yaml
---
file_type: Index
obszar: writing          # nazwa folderu
bugs_count: 0
docs_count: 0
projects_count: 0
vision_count: 0
---
```

```markdown
Krótki opis obszaru (1-2 zdania).

![[Indexs.base#writing]]   # embed sekcji z Indexs.base (jeśli plik istnieje)

%% Begin Waypoint %%
- [[Plik 1]]
- [[Plik 2]]
%% End Waypoint %%
```

**Nigdy nie edytuj sekcji między `%% Begin Waypoint %%` a `%% End Waypoint %%` ręcznie.** Uruchamiasz komendę Waypointa (lub Dataview), która wygeneruje listę automatycznie na podstawie `file_type` i `obszar` w frontmatterach.

Pola `*_count` są aktualizowane przez ten sam mechanizm (lub ręcznie, jeśli nie masz automatyzacji).

---

## 5. Zasady pisania treści (konwencje)

### Ogólne:
- **Czas teraźniejszy** dla `Doc` (opisujesz co *jest*, nie co *będzie*).
- **Czas przyszły / tryb warunkowy** dla `Vision` / `Project`.
- **Bez lania wody** — konkretne nazwy funkcji, plików, sygnatur.
- **Wikilinki** do innych plików dokumentacji, kodu (jeśli masz pliki z kodem w vault), issue GitHub.

### Callouty List (obowiązkowe dla kluczowych informacji):
| Prefiks | Użycie |
|---------|--------|
| `info. [[link]]` | Link do szczegółów / pliku źródłowego |
| `idea. [[link]]` | Pomysł, sugestia, eksploracja |
| `! [[link]]` | Wymaga dopracowania / tech debt / known issue |

### Sekcja POWIĄZANIA (opcjonalna, na końcu):
```markdown
## POWIĄZANIA

**Główne**
- link. | `[[InnyPlik]]` - krótki komentarz dlaczego to ważne.

**Bugi**
- link. | `[[BugX]]` - blokuje ten element.
```

### NOTATKI AUTORA (opcjonalnie):
```markdown
### NOTATKI AUTORA
> [!note] Przypomnienie
> Sprawdzić czy nowy token CSS nie łamie motywu Classic Ivory.
```

---

## 6. Frontmatter klas danych (Book, Beat, Arc, itd.)

**To nie jest dokumentacja wtyczki** — to schematy danych, które wtyczka czyta/zapisuje. Pełna specyfikacja w:

- `Wytyczne plików — frontmatter klas.md` — pola każdej klasy
- `Wytyczne plików — statusy i stan siatki.md` — osie statusowe, pewność wpisów, widoczność kolumn
- `Wytyczne plików — zasady ogólne.md` — zasady folderów, nazw, hierarchii, rozszerzania modelu

**Kluczowe zasady (skrót):**
1. Pliki `.md` w folderze książki = **jedyny źródło prawdy**. `data.json` = tylko UI robocze.
2. `Class` zawsze pierwszy w frontmatterze, case-sensitive (`Beat`, nie `beat`).
3. Nowe klucze = **małe litery ASCII + myślniki** (`podkolumny`, `zalezy_od`). Historyczne PascalCase (`Order`, `Act`) zostają dla kompatybilności.
4. Wartość komórki siatki = **zawsze lista** (nawet 1 element).
5. Linki w YAML = pełna ścieżka + alias + cudzysłów: `pov: "[[Postacie/Merharin|Merharin]]"`.
6. Daty = `DD-MM-RRRR`.
7. `Class: Test` = ignorowane przez reader (do eksperymentów).

---

## 7. Cykl życia dokumentacji

```mermaid
flowchart LR
    A[Vision: pomysł] -->|status: zaplanowane| B[Project: plan zadań]
    B -->|wszystkie [x] gotowe| C[Doc: opis gotowej funkcji]
    C -->|znaleziono problem| D[Bug: opis błędu]
    D -->|naprawiono| C
    A -->|odrzucony/nieaktualny| E[archiwum / usunięcie]
```

- `Vision.status` śledzi **cykl życia pomysłu**, nie implementacji.
- `Project` tworzony **tylko** gdy Vision ma `status: zaplanowane` i jest wystarczająco duży.
- `Doc` powstaje **po** wdrożeniu (lub aktualizuje się przy każdej zmianie).
- `Bug` dotyczy **istniejącego kodu** — nie planów.

---

## 8. Automatyzacja (Copilot Skills)

W `copilot/skills/asystent-vaultu/` masz gotowe skrypty:
- `generator-moc.md` — tworzy MOC z indeksem
- `aktualizuj-frontmatter.md` — masowe poprawianie frontmatterów
- `audyt-frontmatter-folderu.md` — sprawdza spójność
- `nowa-notatka-project.md` / `nowa-notatka-vision.md` — tworzy plik z szablonu
- `znajdz-duplikaty.md` — wykrywa duplikaty

**Używaj ich zamiast ręcznego kopiowania.** Zapewniają spójność frontmattera.

---

## 9. Checklista przy dodawaniu nowego obszaru (np. `03-areas/NewFeature/`)

- [ ] Utwórz folder `03-areas/NewFeature/`
- [ ] Utwórz plik indeksu `NewFeature.md` z `file_type: Index`, `obszar: new-feature`, polami `*_count: 0`
- [ ] Dodaj sekcję w `Indexs.base` (jeśli używasz) dla `new-feature`
- [ ] Dodaj `new-feature` do listy dozwolonych wartości `obszar` w **wszystkich** szablonach w `00-project/`
- [ ] Dodaj `new-feature` do listy w `DOCS_SYSTEM.md` (tabela w sekcji 2)
- [ ] Jeśli nowa klasa danych → zaktualizuj `Wytyczne plików — frontmatter klas.md` + `zasady ogólne.md` + `statusy i stan siatki.md`

---

## 10. Czego NIE robić

| ❌ Nie rób | ✅ Zamiast tego |
|------------|-----------------|
| Pisz frontmatter od pamięci | Kopiuj z `00-project/` |
| Mieszaj `Doc` z `Vision` w jednym pliku | Oddzielne pliki, oddzielne typy |
| Edytujesz sekcję Waypoint ręcznie | Uruchamiaj komendę Waypoint/Dataview |
| Tworzysz `Project` bez `Vision` | Najpierw `Vision` ze `status: zaplanowane` |
| Używasz `status` w `Doc` | `Doc` nie ma statusu — postęp w `Project` |
| Pomijasz `last_updated` | Aktualizuj przy każdej edycji treści |
| Tworzysz własne klucze frontmatter w klasach danych bez aktualizacji 3 plików `Wytyczne...` | Przejdź procedurą z sekcji 7 wytycznych ogólnych |

---

## 11. Referencje szybkie

| Plik | Co zawiera |
|------|------------|
| `00-project/doc-file-template.md` | Szablon `Doc` |
| `00-project/doc-file-template-bug.md` | Szablon `Bug` |
| `00-project/doc-file-template-vision.md` | Szablon `Vision` |
| `00-project/doc-file-template-project.md` | Szablon `Project` |
| `00-project/doc-file-template-index.md` | Szablon `Index` |
| `Wytyczne plików — frontmatter klas.md` | Schematy Book, Beat, Arc, Subplot, Mechanic, Secret, Decision, Scene, Character |
| `Wytyczne plików — statusy i stan siatki.md` | 3 osie statusowe, 4 stany pewności, widoczność kolumn, decyzje, walidacja |
| `Wytyczne plików — zasady ogólne.md` | Foldery, nazwy plików, frontmatter rules, hierarchia, procedura rozszerzania modelu |
| `copilot/skills/asystent-vaultu/references/01_Standardy/wzor-archiwum.md` | Wzorzec notatki archiwalnej |
| `copilot/skills/asystent-vaultu/references/01_Standardy/wzor-moc.md` | Wzorzec MOC (Mapa Pojęć) |

---

**Ostatnia aktualizacja tego pliku:** `2026-12-18` — wersja bazowa dla FeatherFlame. Przy każdej zmianie systemu dokumentacji aktualizuj ten plik jako pierwszy.