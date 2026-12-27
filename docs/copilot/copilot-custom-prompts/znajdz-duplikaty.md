---
copilot-command-context-menu-enabled: true
copilot-command-slash-enabled: true
copilot-command-context-menu-order: 50
copilot-command-model-key: ""
copilot-command-last-used: 0
---
Przejrzyj notatki z podanego folderu i znajdź duplikaty lub nakładające się treści.

Notatki do analizy:
{FolderPath}

## Co szukać

1. **Duplikaty tematyczne** — dwie notatki opisujące to samo zagadnienie
2. **Nakładające się sekcje** — notatki które częściowo pokrywają ten sam temat
3. **Notatki do scalenia** — kandydaci do połączenia w jeden plik
4. **Notatki przestarzałe** — opisują coś co już nie istnieje lub zostało zmienione

## Format raportu

### Duplikaty (do scalenia)
- `plik-a.md` + `plik-b.md` — [powód: oba opisują X]

### Nakładające się treści
- `plik-a.md` (sekcja Y) ↔ `plik-b.md` (sekcja Z) — [co się pokrywa]

### Przestarzałe
- `plik.md` — [dlaczego prawdopodobnie nieaktualne]

### Rekomendacje
[Co scalić, co usunąć, co zaktualizować]

NIE edytuj ani nie usuwaj plików — tylko analiza i rekomendacje.
