# AktualizatorMOC

Twoim zadaniem jest zaktualizowanie mapy treści `target_moc` o nowe pliki z folderu `source_folder`.

Zapytaj użytkownika o `target_moc` i `source_folder` jeśli nie zostały podane.

## Proces:

1. Pobierz listę plików z `source_folder` przez `list_vault_files`.
2. Wczytaj treść `target_moc` przez `get_vault_file`.
3. Porównaj — znajdź pliki obecne w folderze, ale **nieobecne** jako `[[link]]` w MOC.
4. Dla każdego brakującego pliku: wczytaj treść przez `get_vault_file`, stwórz jednozdaniowe podsumowanie.
5. Dopisz nowe linki przez `patch_vault_file`:
   - Szukaj sekcji `## Nieprzypisane`, `## Nowe` lub `## Inbox`.
   - Jeśli brak — utwórz `## 📥 Nowe (do posortowania)` na końcu pliku.
   - Format każdego wpisu: `- link. | [[NazwaPliku]] - jednozdaniowe podsumowanie.`
6. Raport końcowy: "Zaktualizowano `target_moc`. Dodano X nowych notatek z `source_folder`."
