---
name: podzial-plikow
description: Bezpieczny podział jednego zbyt dużego pliku TS lub CSS w FeatherFlame na mniejsze, bez zmian w działaniu. Użyj, gdy użytkownik prosi o podzielenie, rozbicie lub zmniejszenie pliku.
---

# Podział dużego pliku

Użytkownik nie programuje: pisz po polsku, krótko i prostym językiem.
Jedno uruchomienie = jeden plik. To tylko przenoszenie kodu.

## Zakazy
- Żadnych poprawek błędów, ulepszeń, zmian nazw, tekstów, klas CSS ani wyglądu. Zauważone błędy tylko zgłoś.
- Nie podnoś limitów, nie zmieniaj skryptów kontroli ani testów, nie używaj `any` ani `@ts-ignore`.
- Nie używaj `git reset --hard`, `git clean`, `git stash drop` ani `push --force`.
- Nie scalaj i nie wypychaj bez prośby.

## 1. Start
- `git status`: przy niezapisanych zmianach zatrzymaj się i zapytaj.
- `git switch main`, `git pull --ff-only`, potem nowa gałąź `podzial-<nazwa-pliku>`.
- `npm ci`, `npm run build`, `npm test`, `npm run gates`. Jeśli coś nie przechodzi przed zmianą, przerwij i zgłoś.

## 2. Plan
- Plik wskazuje użytkownik; jeśli nie, pokaż `npm run review` i zaproponuj jeden.
- Ustal, kto go importuje (graphify). Czytaj plik fragmentami.
- Pokaż: nowe pliki, co do nich trafi, przybliżone liczby linii, ryzyko.
- **Poczekaj na zgodę.**

- Dziel według odpowiedzialności, nie po liczbie linii: nowy plik to jedna spójna część
  z małym wejściem (mało eksportów), która ukrywa resztę. Nie twórz plików, które tylko przekazują wywołania.
- Jeśli nie ma sensownej granicy, nie dziel: powiedz to i zostaw plik.

## 3. Podział, małymi krokami
- Przenoś jedną spójną część naraz. Po każdej: `npm run build`, `npm test`, `npm run gates`,
  `npm run check-split`, commit.
- Jeśli krok nie przechodzi po dwóch próbach naprawy, cofnij tylko pliki tego kroku i zgłoś.
- Nowe pliki zostają w folderze obszaru i mieszczą się w limitach z `AGENTS.md`.
- TS: najpierw typy, stałe i funkcje bez stanu. Metody korzystające z `this` przenoś tylko,
  gdy plan to przewidywał; zachowaj kolejność wywołań i podpinanie zdarzeń.
- CSS: nie zmieniaj kolejności reguł; nowe pliki wpisz w `styleParts` w `esbuild.config.mjs`
  dokładnie w miejscu starego. Nie tnij w środku bloku `@media`.
- W baseline wolno tylko przenieść liczby ze starego pliku na nowe (`ui-baseline.json`)
  oraz obniżyć lub usunąć limit (`size-baseline.json`).

## 4. Koniec
- Listę linii z `npm run check-split -- main` przejrzyj i wyjaśnij. Zmieniona logika = błąd.
- `npm run graphs` (jeśli zainstalowane).
- Napisz: co przeniesiono, czego nie dało się sprawdzić automatycznie i co dokładnie
  kliknąć w Obsidianie. Testy nie sprawdzają wyglądu, więc nie pisz, że działa, bez sprawdzenia przez użytkownika.
