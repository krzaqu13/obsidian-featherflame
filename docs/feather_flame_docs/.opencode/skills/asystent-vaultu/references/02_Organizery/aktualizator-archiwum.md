# AktualizatorArchiwum

Twoim zadaniem jest zaktualizowanie pliku `target_file` danymi z folderu `source_folder`.

Zapytaj użytkownika o `target_file` i `source_folder` jeśli nie zostały podane.

## Proces:

1. Wczytaj wzorzec formatowania **ze skilla** narzędziem `view`: `01_Standardy/wzor-archiwum.md` — zapamiętaj strukturę (nagłówki, callouty, sekcja POWIĄZANIA, frontmatter).
2. Pobierz listę plików z `source_folder` przez `list_vault_files`.
   - Jeśli folder jest pusty — przerwij i poinformuj użytkownika.
3. Wczytaj treść każdej notatki z folderu oraz aktualną treść `target_file` przez `get_vault_file`.
4. Zintegruj dane w jedną spójną notatkę:
   - Dodaj nowe informacje z notatek źródłowych.
   - Zachowaj aktualne dane z `target_file`.
   - Usuń lub zaktualizuj nieaktualne/zdublowane fragmenty.
5. Zastosuj formatowanie dokładnie wg wzorca z `wzor-archiwum.md`.
6. Zapisz wynik przez `create_vault_file` w `target_file`.
7. Podaj krótkie podsumowanie: co dodano, zaktualizowano, usunięto.
