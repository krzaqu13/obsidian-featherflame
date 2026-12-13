---
file_type: Vision
obszar: writing
status: pomysł
priorytet: wysoki
tags: [plotgrid, frontmatter, walidacja]
last_updated: 2026-12-12
---

## Pomysł / cel

Odczyt kluczy frontmattera ma być niewrażliwy na wielkość liter, zapis kanoniczny. Dziś część parserów czyta tylko `nazwa`, `kolor`, `stan`, a lista wymaganych kluczy (kreator książki) używa `Nazwa`, `Kolor`, `Stan`.

## Jak ma działać (docelowo)

- Odczyt: `nazwa`/`Nazwa`, `kolor`/`Kolor`, `stan`/`Stan`, `title`/`Title`/`Nazwa` w beatach itd. traktowane jako ten sam klucz; przy kolizji wygrywa wariant kanoniczny.
- Zapis: zawsze klucze kanoniczne w postaci, jaką pisze `ei()` (`nazwa`, `kolor`, `stan`, `title`, `column_order`, `podkolumny`, `tytul`, `prawda`, `kto_wie`).
- Walidacja: info „Odczytano `Nazwa` jako `nazwa`” z przyciskiem „Ujednolicić klucze” (podgląd, kopia zapasowa).
- Kryteria akceptacji: beat z `Nazwa: X` i plikiem `Y.md` pokazuje nazwę X; łuk z `Kolor` i `Stan` pokazuje kolor i stan; żadna z tych zmian nie wymaga edycji pliku.

## Kontekst

Z lektury kodu: `parseBeat` bierze nazwę z `title`, `Title`, `name`, `Name` (bez `Nazwa`), `parseArc` czyta `kolor` i `stan` małymi, a `requiredKeys` w kreatorze porównuje bez wielkości liter. Skutek to ciche cofanie się do nazwy pliku lub koloru domyślnego. Do potwierdzenia na realnym vaulcie.
