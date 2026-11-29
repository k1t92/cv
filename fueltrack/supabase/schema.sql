-- FuelTrack: схема базы данных Supabase (этапы 1–3).
-- Как применить: Supabase → SQL Editor → New query → вставить весь файл → Run.
-- Скрипт можно запускать повторно: он ничего не удаляет и пропускает то, что уже создано.
--
-- Безопасность: в каждой таблице включён Row Level Security.
-- Строку видит и меняет только её владелец (user_id = auth.uid()).
-- Анонимный (не вошедший) пользователь не имеет доступа ни к одной таблице.

-- ─────────────────────────── общие функции
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─────────────────────────── настройки пользователя
create table if not exists public.settings (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  display_name   text not null default 'Erik' check (char_length(display_name) <= 60),
  kcal_goal      integer not null default 2900 check (kcal_goal between 0 and 10000),
  protein_goal   integer not null default 140 check (protein_goal between 0 and 1000),
  fat_goal       integer not null default 70 check (fat_goal between 0 and 1000),
  carbs_goal     integer not null default 400 check (carbs_goal between 0 and 2000),
  partner_name   text not null default 'Girlfriend' check (char_length(partner_name) <= 60),
  partner_ratio  numeric(4, 3) not null default 0.33 check (partner_ratio > 0 and partner_ratio <= 1),
  stores         text[] not null default array['Lidl', 'Carrefour', 'Biedronka'],
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ─────────────────────────── база продуктов
-- Все пищевые значения указаны на 100 г продукта в состоянии nutrition_basis
-- (например, рис — на 100 г СУХОГО). Пустое значение = данных нет (не 0).
create table if not exists public.products (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name_pl          text not null check (char_length(name_pl) between 1 and 120),
  brand            text check (char_length(brand) <= 80),
  store            text check (char_length(store) <= 60),
  category         text not null default 'inne'
                     check (category in ('mieso', 'ryby', 'nabial', 'zbozowe', 'owoce', 'warzywa', 'tluszcze', 'przekaski', 'inne')),
  kcal             numeric(6, 1) check (kcal between 0 and 900),
  protein          numeric(5, 1) check (protein between 0 and 100),
  fat              numeric(5, 1) check (fat between 0 and 100),
  carbs            numeric(5, 1) check (carbs between 0 and 100),
  sugars           numeric(5, 1) check (sugars between 0 and 100),
  fiber            numeric(5, 1) check (fiber between 0 and 100),
  nutrition_basis  text not null default 'as_sold' check (nutrition_basis in ('as_sold', 'dry', 'raw', 'cooked')),
  cooked_yield     numeric(5, 2) check (cooked_yield > 0 and cooked_yield <= 10),
  price_pln        numeric(8, 2) check (price_pln >= 0),
  package_g        numeric(8, 1) check (package_g > 0),
  barcode          text check (char_length(barcode) <= 32),
  photo_url        text,
  source           text not null default 'manual' check (source in ('verified', 'manual', 'estimated')),
  source_note      text check (char_length(source_note) <= 200),
  favorite         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists products_user_name_idx on public.products (user_id, name_pl);
-- seed_key: откуда загружен продукт из справочника (например, usda-sr28:05062) — защита от повторной загрузки.
alter table public.products add column if not exists seed_key text check (char_length(seed_key) <= 60);
create unique index if not exists products_user_seed_idx on public.products (user_id, seed_key);

-- ─────────────────────────── дневник: приёмы пищи
create table if not exists public.meals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on    date not null,
  kind        text not null check (kind in ('breakfast', 'lunch', 'dinner', 'snack')),
  name        text check (char_length(name) <= 80),
  eaten_at    time,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists meals_user_date_idx on public.meals (user_id, eaten_on);

-- ─────────────────────────── дневник: продукты в приёме пищи
-- Пищевые значения копируются из продукта в момент записи (снимок),
-- чтобы история не менялась, если продукт потом отредактируют или удалят.
-- grams_input — сколько ввёл пользователь в состоянии input_state;
-- grams_basis — тот же вес, пересчитанный в состояние, к которому относятся КБЖУ.
-- КБЖУ всегда считается только от grams_basis, поэтому двойного учёта нет.
create table if not exists public.meal_items (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  meal_id          uuid not null,
  product_id       uuid,
  name             text not null check (char_length(name) between 1 and 120),
  input_state      text not null default 'basis' check (input_state in ('basis', 'cooked', 'portion')),
  grams_input      numeric(7, 1) not null check (grams_input > 0 and grams_input <= 10000),
  grams_basis      numeric(7, 1) not null check (grams_basis > 0 and grams_basis <= 10000),
  kcal_100         numeric(6, 1) check (kcal_100 between 0 and 900),
  protein_100      numeric(5, 1) check (protein_100 between 0 and 100),
  fat_100          numeric(5, 1) check (fat_100 between 0 and 100),
  carbs_100        numeric(5, 1) check (carbs_100 between 0 and 100),
  source           text not null default 'manual' check (source in ('verified', 'manual', 'estimated')),
  position         integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  foreign key (meal_id, user_id) references public.meals (id, user_id) on delete cascade,
  foreign key (product_id, user_id) references public.products (id, user_id) on delete set null (product_id)
);
create index if not exists meal_items_meal_idx on public.meal_items (meal_id);
create index if not exists meal_items_product_idx on public.meal_items (product_id);

-- ─────────────────────────── блюда (шаблоны): набор продуктов с граммовками по умолчанию
create table if not exists public.dishes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  kind        text check (kind in ('breakfast', 'lunch', 'dinner', 'snack')),
  note        text check (char_length(note) <= 300),
  favorite    boolean not null default false,
  seed_key    text check (char_length(seed_key) <= 60),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (id, user_id)
);
create unique index if not exists dishes_user_seed_idx on public.dishes (user_id, seed_key);

create table if not exists public.dish_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dish_id     uuid not null,
  product_id  uuid not null,
  grams       numeric(7, 1) not null check (grams > 0 and grams <= 10000),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  foreign key (dish_id, user_id) references public.dishes (id, user_id) on delete cascade,
  foreign key (product_id, user_id) references public.products (id, user_id) on delete cascade
);
create index if not exists dish_items_dish_idx on public.dish_items (dish_id);
create index if not exists dish_items_product_idx on public.dish_items (product_id);

-- ─────────────────────────── триггеры updated_at
do $$
declare t text;
begin
  foreach t in array array['settings', 'products', 'meals', 'meal_items', 'dishes', 'dish_items'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end;
$$;

-- ─────────────────────────── Row Level Security
do $$
declare t text;
begin
  foreach t in array array['settings', 'products', 'meals', 'meal_items', 'dishes', 'dish_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "owner_all" on public.%I', t);
    execute format(
      'create policy "owner_all" on public.%I for all to authenticated '
      'using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
