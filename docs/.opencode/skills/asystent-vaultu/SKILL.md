---
name: asystent-vaultu
description: >
  Ogólny router do wszystkich narzędzi i promptów vaultu w Obsidianie,
  podzielonych na grupy. Użyj tego skilla zawsze gdy użytkownik chce użyć
  jakiegokolwiek narzędzia do pracy z Obsidianem — organizowania, tworzenia,
  analizowania notatek, lub ogólnie "posprzątać", "stworzyć", "przeanalizować"
  vault. Triggery: "użyj narzędzia", "uruchom prompt", "organizery",
  "tworzenie", "analiza", "vault", "Obsidian", "notatki", "MOC", "archiwum",
  "Inbox", "segreguj", "aktualizuj", "analizuj", "stwórz MOC", "znajdź
  duplikaty", "przeglądaj", "posprzątaj", "wzmianki", "linki", "duplikaty".
metadata:
  copilot-enabled-agents: opencode
---
WAŻNA INSTRUKCJA DLA AGENTA: Nie wywołuj funkcji/narzędzia `Skill` dla poniższych modułów. Są to pliki tekstowe na dysku, a nie osobne skille systemowe. Aby do nich sięgnąć, odczytaj bezpośrednio ich treść jako plik z folderu `references/`.
# Asystent Vaultu — Router

## Krok 1: Zapytaj o grupę narzędzi

Gdy skill zostanie wywołany, wyświetl użytkownikowi menu grup:

> „Którą grupę narzędzi chcesz użyć?
> 1. **Standardy** — wzory i szablony formatowania (MOC, Archiwum)
> 2. **Organizery** — zarządzanie i porządkowanie vaultu
> 3. **Tworzenie** — generowanie nowych notatek i struktur
> 4. **Analiza** — badanie i analiza zawartości vaultu"

## Krok 2: Zapytaj o konkretne narzędzie

Po wyborze grupy, wyświetl listę narzędzi z danej grupy:

### Grupa 1 — Standardy (`01_Standardy/`)
> „Które narzędzie?
> 1. **WzorArchiwum** — wzorzec formatowania pliku-archiwum
> 2. **WzórMOC** — wzorzec formatowania Mapy Treści"

### Grupa 2 — Organizery (`02_Organizery/`)
> „Które narzędzie?
> 1. **AktualizatorArchiwum** — aktualizuje plik-archiwum danymi z folderu
> 2. **AktualizatorMOC** — dopisuje brakujące notatki do istniejącego MOC
> 3. **LacznikNotatek** — tworzy dwustronne linki dla wskazanej notatki
> 4. **OdchudzaczMOC** — skraca i oczyszcza przeładowany MOC
> 5. **Segregator** — przenosi pliki z Inboxu do właściwych folderów
> 6. **StraznikDuplikatow** — znajduje i łączy zduplikowane notatki
> 7. **WyszukiwaczWzmianek** — usuwa notatkę i czyści po niej wzmianki"

### Grupa 3 — Tworzenie (`03_Tworzenie/`)
> „Które narzędzie?
> 1. **GeneratorMOC** — buduje Mapę Treści dla wskazanego tematu lub folderu
> 2. **Hub-Expander** — rozbudowuje istniejący hub o nowe powiązania
> 3. **InżynierArchiwum** — wyciąga powtarzające się terminy do nowych notatek"

### Grupa 4 — Analiza (`04_Analiza/`)
> „Które narzędzie?
> 1. **AsystentPrzegladu** — wspiera przegląd i rewizję notatek
> 2. **BadaczArchiwum** — głęboka analiza wybranego archiwum
> 3. **DetektywSprzecznosci** — wyszukuje sprzeczności między notatkami
> 4. **GeneratorPytan** — generuje pytania do wskazanej notatki lub folderu
> 5. **SzperaczArchiwum** — przeszukuje archiwum pod kątem powiązań"

## Krok 3: Wczytaj plik narzędzia i wykonaj

Po wyborze narzędzia, wczytaj odpowiedni plik

| Grupa      | Narzędzie            | Ścieżka pliku w skilla                              |
| ---------- | -------------------- | --------------------------------------------------- |
| Standardy  | WzorArchiwum         | `references/01_Standardy/wzor-archiwum.md`          |
| Standardy  | WzórMOC              | `references/01_Standardy/wzor-moc.md`               |
| Organizery | AktualizatorArchiwum | `references/02_Organizery/aktualizator-archiwum.md` |
| Organizery | AktualizatorMOC      | `references/02_Organizery/aktualizator-moc.md`      |
| Organizery | LacznikNotatek       | `references/02_Organizery/lacznik-notatek.md`       |
| Organizery | OdchudzaczMOC        | `references/02_Organizery/odchudzacz-moc.md`        |
| Organizery | Segregator           | `references/02_Organizery/segregator.md`            |
| Organizery | StraznikDuplikatow   | `references/02_Organizery/straznik-duplikatow.md`   |
| Organizery | WyszukiwaczWzmianek  | `references/02_Organizery/wyszukiwacz-wzmianek.md`  |
| Tworzenie  | GeneratorMOC         | `references/03_Tworzenie/generator-moc.md`          |
| Tworzenie  | Hub-Expander         | `references/03_Tworzenie/hub-expander.md`           |
| Tworzenie  | InżynierArchiwum     | `references/03_Tworzenie/inzynier-archiwum.md`      |
| Analiza    | AsystentPrzegladu    | `references/04_Analiza/asystent-przegladu.md`       |
| Analiza    | BadaczArchiwum       | `references/04_Analiza/badacz-archiwum.md`          |
| Analiza    | DetektywSprzecznosci | `references/04_Analiza/detektyw-sprzecznosci.md`    |
| Analiza    | GeneratorPytan       | `references/04_Analiza/generator-pytan.md`          |
| Analiza    | SzperaczArchiwum     | `references/04_Analiza/szperacz-archiwum.md`        |

Po wczytaniu pliku — wykonaj dokładnie to, co w nim napisano.

## Zasada wzorców

Każde narzędzie, które w swoich instrukcjach odwołuje się do wzorców formatowania (np. WzorMOC, WzorArchiwum), **zawsze** powinno wczytać odpowiedni plik **ze skilla** (narzędziem `view`, nie `get_vault_file`):

- Wzorzec MOC → `01_Standardy/wzor-moc.md`
- Wzorzec Archiwum → `01_Standardy/wzor-archiwum.md`

Jeśli instrukcja narzędzia wskazuje inną ścieżkę do wzorca, zignoruj ją i użyj ścieżek powyżej.
