---
copilot-command-context-menu-enabled: true
copilot-command-slash-enabled: true
copilot-command-context-menu-order: 40
copilot-command-model-key: ""
copilot-command-last-used: 0
---
Stwórz nową notatkę typu Project (plan implementacji) na podstawie notatki Vision.

Notatka Vision:
{activeNote}

## Szablon notatki Project

Wygeneruj plan w dokładnie tym formacie:

```markdown
---
file_type: project
obszar: [skopiuj z Vision]
status: planowane
priorytet: średni
tags: []
last_updated: [dzisiejsza data YYYY-MM-DD]
---

## Cel
[Jednozdaniowy opis co ma być zrobione — na podstawie Vision]

## Zadania

### Faza 1 — Analiza
- [ ] Sprawdź powiązany kod przez graphify-out/GRAPH_REPORT.md
- [ ] Zidentyfikuj pliki do modyfikacji
- [ ] Potwierdź z użytkownikiem plan przed implementacją

### Faza 2 — Implementacja
- [ ] [Konkretne zadanie 1]
- [ ] [Konkretne zadanie 2]
- [ ] [Konkretne zadanie 3]

### Faza 3 — Weryfikacja
- [ ] Sprawdź czy nie ma regresji w powiązanych modułach
- [ ] Zaktualizuj dokumentację

## Pliki do modyfikacji (wstępnie)
- `src/features/[moduł]/[plik].tsx` — [powód]

## Zależności
[Co musi być gotowe zanim zaczniesz]

## Powiązane
- [[nazwa notatki Vision]]
```

## Zasady
- Zadania muszą być konkretne i wykonalne
- Faza 1 zawsze zaczyna od analizy przez GRAPH_REPORT
- Nie dodawaj zadań których nie da się zweryfikować
- Zaproponuj nazwę pliku na końcu
