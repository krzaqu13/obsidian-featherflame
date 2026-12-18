---
copilot-command-context-menu-enabled: true
copilot-command-slash-enabled: true
copilot-command-context-menu-order: 20
copilot-command-model-key: ""
copilot-command-last-used: 0
---
Przejrzyj wszystkie notatki z podanego folderu i sprawdź ich frontmatter.

Notatki do sprawdzenia:
{FolderPath}

## Co sprawdzić w każdej notatce

1. **Czy ma frontmatter?** — jeśli nie, to błąd krytyczny
2. **Czy ma pole `file_type`?** — wymagane: doc / vision / index / project
3. **Czy ma pole `obszar`?** — wymagane
4. **Czy `status` jest ustawiony?** — wymagane dla vision i project
5. **Czy `last_updated` jest aktualne?**

## Format raportu

Zwróć tabelę markdown:

| Plik | file_type | obszar | status | Problemy |
|------|-----------|--------|--------|----------|
| nazwa.md | doc | databases | — | brak last_updated |

Na końcu podaj:
- Liczbę plików bez frontmatter
- Liczbę plików z brakującymi wymaganymi polami
- Listę plików wymagających pilnej poprawy (krytyczne błędy)

NIE edytuj plików — tylko raport.
