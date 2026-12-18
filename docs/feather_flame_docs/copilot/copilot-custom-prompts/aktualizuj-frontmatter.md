---
copilot-command-context-menu-enabled: true
copilot-command-slash-enabled: true
copilot-command-context-menu-order: 10
copilot-command-model-key: ""
copilot-command-last-used: 0
---
Przeanalizuj frontmatter tej notatki i zaktualizuj go zgodnie z poniższymi zasadami.

Notatka do aktualizacji:
{activeNote}

## Zasady frontmatter projektu Firefly docs

Dozwolone pola i ich wartości:

**file_type** (wymagane):
- `doc` — dokumentacja opisująca faktyczny stan kodu
- `vision` — pomysł lub specyfikacja docelowego zachowania
- `index` — plik indeksowy obszaru (zazwyczaj główny plik folderu)
- `project` — plan implementacji z zadaniami

**obszar** (wymagane):
- dashboard, connections, writing, worldbuilding, databases, texteditor, settings, architecture, design-system, data-model, global-layout, bugs-and-problems

**status** (opcjonalne, dla vision i project):
- `pomysł` — wstępny pomysł, nieplanowany
- `planowane` — zaplanowane do implementacji
- `w toku` — aktualnie implementowane
- `zrobione` — zaimplementowane i zweryfikowane
- `odrzucone` — odrzucony pomysł

**priorytet** (opcjonalne, dla project):
- `wysoki`, `średni`, `niski`

**tags** (opcjonalne): lista tagów tematycznych

**last_updated** (opcjonalne): data w formacie YYYY-MM-DD

## Zadanie
1. Przeczytaj treść notatki
2. Oceń które pola frontmatter są brakujące lub nieprawidłowe
3. Zaproponuj poprawiony frontmatter
4. NIE zmieniaj treści notatki — tylko frontmatter
5. Zwróć gotowy blok YAML frontmatter do wklejenia
