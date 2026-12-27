---
name: przeglad-projektu
description: Okresowy przegląd FeatherFlame i podział jednego zbyt dużego pliku. Użyj, gdy użytkownik prosi o przegląd projektu, porządki albo podział dużego pliku.
---

# Przegląd projektu

Użytkownik nie programuje: pisz po polsku, krótko i prostym językiem.
Jedno uruchomienie = jeden plik.

## 1. Stan repozytorium
- Sprawdź gałąź i `git status`. Przy niezapisanych zmianach zatrzymaj się i zapytaj.
- Nie usuwaj cudzych zmian ani stashy.

## 2. Przegląd (bez czytania całych plików)
- Uruchom `npm run gates` i `npm run review`.
- Pokaż do 5 największych plików i zaproponuj jeden do podziału: nazwa, liczba linii,
  proponowane nowe pliki, ryzyko.
- **Poczekaj na zgodę użytkownika.**

## 3. Podział
- Nowa gałąź `podzial-<nazwa-pliku>`.
- Tylko przenoszenie kodu: bez zmian w działaniu, wyglądzie, nazwach klas CSS i tekstach.
- Trzymaj się zasad z `AGENTS.md`. Czytaj fragmenty pliku, które przenosisz.
- CSS: zachowaj kolejność reguł i dopisz nowe pliki w `esbuild.config.mjs` w miejscu starego.
  `styles.css` po buildzie ma być identyczny.
- W `scripts/size-baseline.json` i `scripts/ui-baseline.json` możesz tylko przenieść lub obniżyć
  istniejące limity dla dzielonego pliku. Nigdy ich nie podnoś.

## 4. Sprawdzenie
- `npm run build`, `npm test`, `npm run gates`. Przy błędzie napraw go albo wycofaj podział.
- Zrób commit. Nie wypychaj i nie scalaj bez prośby.
- Napisz: co przeniesiono, co kliknąć w Obsidianie, żeby to sprawdzić.
