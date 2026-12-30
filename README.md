# Certyfikat Polski C1 — trener (strona główna)

Statyczna aplikacja (HTML/CSS/JS, bez budowania i bez backendu): https://k1t92.github.io/cv/

**Działy:** Start (dashboard) · Egzamin próbny · Słuchanie · Czytanie · Gramatyka · Pisanie · Mówienie · Słownictwo · Moje błędy · Powtórki · Statystyki · Ustawienia.

- **Egzamin próbny** — tryb egzaminacyjny: limity czasu (słuchanie 30, czytanie 60, gramatyka 60, pisanie 90, mówienie do 20 min), brak podpowiedzi, autozapis i wznowienie, wynik z progiem 60% w każdej części, przegląd odpowiedzi, historia. Pisanie i mówienie — samoocena według kryteriów egzaminu (bez AI). Słuchanie jest dostępne dopiero po dodaniu materiałów z pytaniami.
- **Tryb nauki** — ćwiczenia z wyjaśnieniami; na poziomie C1 wyjaśnienia są po rosyjsku (`data/wyjasnienia-ru.js`), w pozostałych po polsku.
- **Moje błędy i Powtórki** — każda błędna odpowiedź trafia do dziennika i do powtórek w odstępach 1 → 3 → 7 → 14 → 30 dni.
- **Trening dnia** — dobierany do najsłabszych kategorii z ostatnich 30 dni.
- **Dane** — `localStorage` pod kluczem `pl-c1:data` (domena jest wspólna z innymi aplikacjami), nagrania w IndexedDB; eksport/import JSON w Ustawieniach. Dane ze starej wersji strony są przenoszone automatycznie.

Ćwiczenia i teksty są oryginalne, przygotowane na wzór formatu egzaminu — to nie są oficjalne zadania.

## Struktura
- `js/store.js` — dane użytkownika, migracje, powtórki, eksport/import, IndexedDB.
- `js/core.js` — router, nawigacja, indeks ćwiczeń, silnik sesji ćwiczeń.
- `js/analytics.js` — statystyki, gotowość, plan dnia. `js/views.js` — widoki. `js/exam.js` — egzamin. `js/studio.js` — pisanie, mówienie, słuchanie.
- `data/*.js` — ćwiczenia (`T`, `R`, `W` z `data/bank.js`), `teoria.js` (kategorie + teoria po rosyjsku), `leksyka-c1.js`, `egzamin-zadania.js`, `wyjasnienia-ru.js`.

## Dodawanie ćwiczeń
W `data/wlasne.js`:

```js
T("gramatyka", "C1", "moj-temat", "Tytuł tematu", "Polecenie.", [
  ["Zdanie z luką ___ .", "*poprawna|błędna|błędna", "Wyjaśnienie reguły."],   // wybór
  ["Wpisz formę ___ (czasownik).", "=forma|inna poprawna", "Wyjaśnienie."]      // wpisywanie
]);
```
Nowy temat przypisz do kategorii w `data/teoria.js` (pole `topics`). Rosyjskie wyjaśnienie: `WYJ_RU["c1-moj-temat-1"] = "…"`.

## Kontrola jakości
`node tools/validate.js` — format, jedna poprawna odpowiedź, duplikaty, obecność wyjaśnień.

## Armenian Speaking Trainer
`armenian/index.html` — один HTML-файл без зависимостей, тренажёр разговорного восточноармянского (интерфейс на русском).
Алфавит (39 букв и сочетаний) изучается внутри уроков: до 4 новых букв из фраз урока, вопросы «буква ↔ звук», «прочитай слово»; отдельная вкладка «Обучение → Алфавит».
Откройте файл в браузере или по адресу https://k1t92.github.io/cv/armenian/. Прогресс хранится в localStorage; экспорт/импорт JSON в Настройках.
Учебные данные — массивы `INITIAL_PHRASES`, `SUBSTITUTIONS`, `QUESTIONS`, `DIALOGUES`, `SITUATIONS` в начале скрипта.

## Шахматы (`chess.html`)
Партии хранятся в IndexedDB (`chessReview`), с Chess.com запрашивается только текущий месяц. Анализ: пул однопоточных
Stockfish, черновик на глубине 10, затем полная глубина начиная с ошибок; оценки кэшируются по FEN, движку и глубине.
`node tools/test-chess.cjs` — сценарные тесты в браузере (нужен Playwright).

**Дебюты и прогресс** — `chess-openings.js` (логика), `chess-repertoire.js` (курс: ходы и пояснения), `chess-opening-stats.json`
(частота ответов по партиям Chess.com с рейтингом до 600 и примеры партий). После правки курса:
`node tools/check-repertoire.mjs --engine` (легальность, пояснения, оценка Stockfish), затем `node tools/test-chess-openings.cjs`.
При изменении этих файлов поднимайте `APP_VERSION` и `?v=` в импортах, иначе браузеры возьмут старые копии из кэша.
