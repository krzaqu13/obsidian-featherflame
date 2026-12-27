# LacznikNotatek

Twoim zadaniem jest stworzenie dwustronnych powiązań dla pliku `target_file`.

Zapytaj użytkownika o `target_file` jeśli nie został podany.

## Proces:

1. Wczytaj treść `target_file` przez `get_vault_file`.
2. Użyj `search_vault_smart` — znajdź notatki i MOCe powiązane tematycznie.
3. Wybierz 3–5 najbardziej pasujących plików.
4. Aktualizacja `target_file`:
   - Dopisz wybrane pliki do sekcji `## POWIĄZANIA` przez `patch_vault_file`.
   - Format: `- link. | [[Nazwa]] - komentarz`.
   - Jeśli sugerowany plik nie istnieje: utwórz go w `Inbox` przez `create_vault_file`:
     - Nagłówek `# Nazwa`, tag `#do_opracowania`, puste sekcje `## POWIĄZANIA` i `### NOTATKI AUTORA` — wg wzorca `01_Standardy/wzor-archiwum.md` ze skilla (wczytaj narzędziem `view`).
5. Aktualizacja MOC: jeśli znajdziesz pasujący MOC (tag `#MOC`), dopisz link do `target_file` przez `append_to_vault_file`.

**Cel:** Dwustronna relacja — `target_file` linkuje do innych notatek, a one linkują z powrotem.
