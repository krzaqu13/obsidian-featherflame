---
file_type: Vision
obszar: writing
status: pomysł
priorytet: niski
tags: [plotgrid, import, xlsx]
last_updated: 2026-12-12
---

## Pomysł / cel

Polecenie wtyczki, które wczytuje arkusz PlotGrid (.xlsx) i tworzy lub aktualizuje projekt książki, tak jak robi to skrypt `tools/xlsx_to_featherflame.py`.

## Jak ma działać (docelowo)

- Polecenie „Importuj z arkusza PlotGrid” na pliku .xlsx w vaulcie.
- Deklaratywne mapowanie kolumn (zakładka → klasa pliku, kolumna → pole lub kolumna siatki), zapisywane w pliku książki.
- Podgląd różnic: nowe, zmienione, nietknięte pliki; tryb „tylko dodawaj” i „aktualizuj”; kopia zapasowa w `.feather-flame/backups/` przed zapisem.
- Statusy wiersza mapowane na znaczniki wpisów (`[?]` na `(?)`), z ostrzeżeniem, że arkusz daje status wiersza, nie komórki.
- Ograniczenia: wtyczka jest desktop-only, ale odczyt .xlsx wymaga biblioteki (np. SheetJS), czyli nowej zależności. To decyzja do świadomego podjęcia.
- Kryteria akceptacji: import tego samego arkusza dwa razy nie tworzy duplikatów ani nie zmienia ręcznie edytowanych wpisów w trybie „tylko dodawaj”.

## Kontekst

Skrypt referencyjny i mapowanie są w paczce PlotGrid v3.6. Wartość pojawia się, jeśli arkusz ma dalej żyć obok wtyczki; jeśli nie, wystarczy skrypt.
