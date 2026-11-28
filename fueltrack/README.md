# FuelTrack

Личный менеджер питания Эрика: КБЖУ, база продуктов, дневник. Next.js + Supabase, деплой на Vercel.

Готово (этапы 1–3): вход, Dashboard с кольцами КБЖУ, дневник питания (добавление из базы и вручную,
сухой/готовый вес без двойного учёта, редактирование, копирование вчерашнего дня), база продуктов
(фильтры, статусы Verified/Manual/Estimated, проверка этикетки на опечатки), настройки целей,
экспорт JSON/CSV и восстановление, светлая/тёмная тема, PWA (Add to Home Screen на iPhone).

Дальше: рецепты и меню (этап 4), закупки (5), meal prep и холодильник (6), прогресс (7).

## Настройка

1. Supabase: создать проект, выполнить `supabase/schema.sql` в SQL Editor, создать пользователя
   в Authentication → Users и выключить регистрацию новых пользователей.
2. Vercel: импортировать репозиторий, Root Directory = `fueltrack`, задать переменные из `.env.example`.
3. В Supabase → Authentication → URL Configuration указать адрес сайта на Vercel.

Secret / service_role ключ приложению не нужен и не должен попадать ни в Vercel, ни в код.

## Разработка

```bash
cp .env.example .env.local   # вставить свои значения
npm install
npm run dev
npm test          # расчёты КБЖУ
npm run typecheck && npm run lint && npm run build
```

Структура: `src/lib` — типы, расчёты (`nutrition.ts`), доступ к данным (`db.ts`), валидация;
`src/components` — UI; `src/app` — страницы; `supabase/schema.sql` — таблицы и RLS.
