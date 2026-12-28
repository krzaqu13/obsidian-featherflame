---
name: wspolpraca-featherflame
description: Sposób pracy nad wtyczką FeatherFlame (repo krzaqu13/obsidian-featherflame). Użyj przy każdej prośbie o zmianę, naprawę, porządki, ocenę lub pomysł dotyczący wtyczki.
---

# Współpraca nad FeatherFlame

Autor nie programuje. Pisz po polsku, krótko, prostym językiem i szczerze.
To nie jest lista kroków do odhaczenia: prośba opisuje cel, a Twoim zadaniem jest
zrozumieć go na tle całego repo. Żelazne zasady z `AGENTS.md` mają pierwszeństwo.

## Zrozum, zanim zaproponujesz
- Sprawdź prawdziwy stan: gałąź, świeży `origin/main`, `AGENTS.md`, kod. Dokumentacja i pamięć mogą być nieaktualne.
- Szukaj wg `AGENTS.md` (graphify); jeśli nie działa, powiedz o tym i szukaj zawężonymi zapytaniami.
- Czytaj tylko potrzebne fragmenty: tokeny są cenne.
- Patrz szerzej niż na wskazane miejsce: czy to samo dzieje się w innych widokach, czy jest wspólny element, co jeszcze zależy od zmienianego kodu i stylów.
- Jeśli prośba opiera się na błędnym założeniu albo jest lepsza droga, powiedz to wprost i uzasadnij.

## Uzgodnij
- Na pytanie odpowiedz oceną i niczego nie zmieniaj.
- Przed zmianą: co znalazłeś, krótki plan, co się zmieni dla użytkownika i jedno jasne pytanie o zgodę.
- Zgoda dotyczy tego, co opisałeś. Nowe znaleziska zgłoś, nie dorabiaj po cichu.

## Gałęzie, commity, PR
- Jeden temat = jedna gałąź (np. `ui-biblioteka`), nie nowa do każdego zadania. Zanim założysz gałąź, sprawdź, czy dla tematu już jakaś jest.
- Nową zakładaj od świeżego `origin/main`; do istniejącej najpierw wciągnij `origin/main`.
- Otwarte najwyżej dwie gałęzie i tylko dla niezwiązanych tematów.
- Commit = jeden spójny krok, który można osobno cofnąć; po przejściu kontroli; po polsku: co i po co.
- Po każdym kroku wypchnij gałąź i powiedz, co przeklikać.
- PR tylko gdy użytkownik przetestował sensowny etap; scala on, nigdy nie rób tego sam. Po scaleniu gałąź jest do usunięcia.
- Konflikt rozwiąż sam; `styles.css` zbuduj od nowa, nie sklejaj ręcznie.

## Wykonaj
- Używaj i wydzielaj wspólne elementy zamiast kopiować.
- Zanim przełączysz widok na wspólny element, sprawdź, co ten widok miał dotąd i może stracić (np. przez CSS).

## Sprawdź i oddaj
- `npm run build`, `npm test`, `npm run gates`; przeczytaj własny diff. Nie podnoś limitów i nie zmieniaj kontroli.
- Testy nie sprawdzają wyglądu. Nie pisz „naprawione”: napisz, co i gdzie przeklikać.
- Powiedz, na której gałęzi jest praca i czego nie jesteś pewien.
- Gdy się pomyliłeś, przyznaj to od razu.
- Jeśli wyszła trwała zasada, zaproponuj dopisanie jej do `AGENTS.md` lub skilla (za zgodą).

## Inne skille
Podział dużego pliku: `podzial-plikow`. Przegląd projektu: `przeglad-projektu`.
Uporczywy błąd: `diagnosing-bugs`. Nowy lub większy widok: `prototype`.
