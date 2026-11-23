-- ZENNVY — esquema principal. Todas as tabelas de usuário têm RLS ligado.
-- Convenção: o dono de qualquer linha é `user_id` (= auth.uid()). Catálogos públicos (foods, recipes) são somente leitura para clientes.

create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- ───────────── utilidades ─────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ───────────── perfil ─────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  birth_date date,
  sex text check (sex in ('female','male','unspecified')) default 'unspecified',
  height_cm numeric(5,1) check (height_cm is null or height_cm between 50 and 260),
  start_weight_kg numeric(5,2) check (start_weight_kg is null or start_weight_kg between 20 and 400),
  goal_weight_kg numeric(5,2) check (goal_weight_kg is null or goal_weight_kg between 20 and 400),
  objective text check (objective in ('lose','maintain','gain')) default 'maintain',
  activity_level text check (activity_level in ('sedentary','light','moderate','active','very_active')) default 'light',
  personal_goals text,
  has_nutritional_followup boolean not null default false,
  practices_activity boolean not null default false,
  dietary_restrictions text[] not null default '{}',
  timezone text not null default 'America/Sao_Paulo',
  -- metas nutricionais: `goals_source` diz se são estimadas, manuais ou de um profissional
  goal_kcal integer check (goal_kcal is null or goal_kcal between 500 and 10000),
  goal_protein_g integer check (goal_protein_g is null or goal_protein_g between 0 and 600),
  goal_carbs_g integer check (goal_carbs_g is null or goal_carbs_g between 0 and 1200),
  goal_fat_g integer check (goal_fat_g is null or goal_fat_g between 0 and 400),
  goals_source text check (goals_source in ('estimated','manual','professional')),
  water_goal_ml integer not null default 2000 check (water_goal_ml between 500 and 10000),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────── consentimentos (LGPD) ─────────────
create table public.consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('health_data','ai_processing','location','progress_photos','medication_context')),
  granted boolean not null,
  policy_version text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

-- ───────────── medicamentos ─────────────
create table public.medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('tirzepatide','other')),
  name text not null check (char_length(name) between 1 and 120),
  dose text check (dose is null or char_length(dose) <= 80), -- informado pelo usuário; o app nunca sugere dose
  notes text check (notes is null or char_length(notes) <= 500),
  active boolean not null default true,
  started_on date,
  created_at timestamptz not null default now()
);
create index on public.medications (user_id);

-- ───────────── evolução corporal ─────────────
create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5,2) check (weight_kg is null or weight_kg between 20 and 400),
  waist_cm numeric(5,1), abdomen_cm numeric(5,1), hip_cm numeric(5,1), chest_cm numeric(5,1),
  arm_cm numeric(5,1), thigh_cm numeric(5,1), calf_cm numeric(5,1),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (coalesce(weight_kg, waist_cm, abdomen_cm, hip_cm, chest_cm, arm_cm, thigh_cm, calf_cm) is not null)
);
create index on public.body_measurements (user_id, measured_on desc);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  taken_on date not null default current_date,
  storage_path text not null, -- bucket privado `progress-photos`, prefixo = user_id
  angle text check (angle in ('front','side','back','other')) default 'front',
  created_at timestamptz not null default now()
);
create index on public.progress_photos (user_id, taken_on desc);

-- ───────────── catálogo de alimentos (Zennvy Food) ─────────────
create table public.foods (
  id uuid primary key default gen_random_uuid(),
  barcode text check (barcode is null or barcode ~ '^[0-9]{8,14}$'),
  name text not null check (char_length(name) between 1 and 300),
  brand text,
  category text,
  image_url text,
  ingredients_text text,
  serving_size_g numeric(7,2) check (serving_size_g is null or serving_size_g > 0),
  serving_description text,
  per_unit text not null default 'g' check (per_unit in ('g','ml')), -- base dos valores 'por 100': gramas (sólidos) ou ml (bebidas)
  kcal_100g numeric(7,2) check (kcal_100g is null or kcal_100g between 0 and 950),
  protein_100g numeric(6,2) check (protein_100g is null or protein_100g between 0 and 100),
  carbs_100g numeric(6,2) check (carbs_100g is null or carbs_100g between 0 and 100),
  sugars_100g numeric(6,2) check (sugars_100g is null or sugars_100g between 0 and 100),
  fat_100g numeric(6,2) check (fat_100g is null or fat_100g between 0 and 100),
  saturated_fat_100g numeric(6,2) check (saturated_fat_100g is null or saturated_fat_100g between 0 and 100),
  fiber_100g numeric(6,2) check (fiber_100g is null or fiber_100g between 0 and 100),
  sodium_mg_100g numeric(8,2) check (sodium_mg_100g is null or sodium_mg_100g between 0 and 40000),
  -- proveniência e confiabilidade
  source text not null check (source in ('open_food_facts','manufacturer','taco','user','manual_admin')),
  source_ref text,           -- id do registro na fonte (ex.: código OFF)
  source_url text,
  license text,              -- ex.: 'ODbL 1.0 / DbCL 1.0' (OFF), 'CC BY-NC-ND' etc.
  confidence text not null default 'imported' check (confidence in ('verified','imported','user_submitted','flagged')),
  countries text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_by uuid references auth.users(id) on delete cascade, -- alimentos privados somem com a conta (LGPD)
  source_updated_at timestamptz,
  last_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (visibility = 'public' or created_by is not null)
);
create unique index foods_barcode_public_uq on public.foods (barcode) where barcode is not null and visibility = 'public';
-- índice único não-parcial: permite upsert (on_conflict) pela API; NULLs em source_ref não conflitam
create unique index foods_source_ref_uq on public.foods (source, source_ref);
create index foods_name_trgm on public.foods using gin (name gin_trgm_ops);
create index foods_brand_trgm on public.foods using gin (brand gin_trgm_ops);
create index foods_category_idx on public.foods (category);
create index foods_created_by_idx on public.foods (created_by) where created_by is not null;

create table public.food_corrections (
  id uuid primary key default gen_random_uuid(),
  food_id uuid not null references public.foods(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  proposed jsonb not null,
  reason text check (reason is null or char_length(reason) <= 500),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now()
);
create index on public.food_corrections (user_id);

-- ───────────── receitas (Zennvy Recipes) ─────────────
create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (category in ('doces','salgados','bebidas')),
  subcategory text,
  title text not null,
  description text,
  image_url text,
  image_credit text,
  prep_minutes integer check (prep_minutes is null or prep_minutes between 0 and 1440),
  difficulty text check (difficulty in ('facil','medio','dificil')),
  servings integer not null check (servings between 1 and 100),
  -- [{ "name": "...", "grams": 120, "household": "1 xícara", "food_id": "uuid|null" }]
  ingredients jsonb not null check (jsonb_typeof(ingredients) = 'array'),
  steps text[] not null,
  kcal_serving numeric(7,1) not null check (kcal_serving >= 0),
  protein_g numeric(6,1) not null check (protein_g >= 0),
  carbs_g numeric(6,1) not null check (carbs_g >= 0),
  fat_g numeric(6,1) not null check (fat_g >= 0),
  fiber_g numeric(6,1) not null default 0 check (fiber_g >= 0),
  tags text[] not null default '{}',
  ingredient_names text not null default '', -- nomes dos ingredientes (minúsculas) para filtro por ingrediente
  nutrition_method text not null check (nutrition_method in ('computed_from_foods','source_provided')),
  source_name text not null,
  source_url text,
  license text,
  validation_status text not null default 'pending' check (validation_status in ('pending','validated','rejected')),
  created_at timestamptz not null default now()
);
create index recipes_cat_idx on public.recipes (category, validation_status);
create index recipes_title_trgm on public.recipes using gin (title gin_trgm_ops);
create index recipes_tags_gin on public.recipes using gin (tags);

create table public.recipe_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

-- ───────────── diário alimentar ─────────────
create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_on date not null,
  meal text not null check (meal in ('breakfast','morning_snack','lunch','afternoon_snack','dinner','supper')),
  status text not null default 'consumed' check (status in ('planned','consumed')),
  food_id uuid references public.foods(id) on delete set null,
  recipe_id uuid references public.recipes(id) on delete set null,
  name text not null check (char_length(name) between 1 and 300), -- snapshot do nome
  grams numeric(8,2) check (grams is null or grams > 0),
  servings numeric(6,2) check (servings is null or servings > 0),
  -- snapshot dos valores no momento do registro (mudanças futuras no catálogo não reescrevem o histórico)
  kcal numeric(8,1) not null check (kcal >= 0),
  protein_g numeric(7,2) not null default 0 check (protein_g >= 0),
  carbs_g numeric(7,2) not null default 0 check (carbs_g >= 0),
  fat_g numeric(7,2) not null default 0 check (fat_g >= 0),
  fiber_g numeric(7,2) not null default 0 check (fiber_g >= 0),
  is_estimate boolean not null default false, -- true = veio de análise por IA / foto
  photo_path text,
  created_at timestamptz not null default now()
);
create index on public.food_entries (user_id, logged_on);

create table public.favorite_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now()
);
create index on public.favorite_meals (user_id);

-- ───────────── hidratação ─────────────
create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_at timestamptz not null default now(),
  logged_on date not null,
  amount_ml integer not null check (amount_ml between 1 and 5000)
);
create index on public.water_logs (user_id, logged_on);

-- ───────────── atividades (Zennvy Move) ─────────────
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('run','walk','treadmill')),
  started_at timestamptz not null,
  duration_s integer not null check (duration_s > 0),
  distance_m numeric(10,1) not null check (distance_m >= 0),
  avg_pace_s_per_km numeric(7,1),
  best_pace_s_per_km numeric(7,1),
  avg_speed_kmh numeric(5,2),
  kcal_estimated integer,
  calorie_model text,
  weight_kg_used numeric(5,2),
  elevation_gain_m numeric(7,1),
  elevation_loss_m numeric(7,1),
  min_alt_m numeric(7,1),
  max_alt_m numeric(7,1),
  elevation_source text check (elevation_source in ('gps','dem','none')),
  incline_pct numeric(4,1),
  avg_heart_rate integer check (avg_heart_rate is null or avg_heart_rate between 30 and 230),
  splits jsonb,           -- [{km, distanceM, durationS, paceSPerKm, elevationGainM, partial}]
  route jsonb,            -- [[lat,lng,alt|null,activeMs,accuracy], ...]  (somente GPS)
  gps_quality jsonb,      -- contadores de leituras rejeitadas, precisão média
  source text not null default 'web' check (source in ('web','native','manual','device')),
  created_at timestamptz not null default now()
);
create index on public.activities (user_id, started_at desc);

-- ───────────── Zennvy AI ─────────────
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);
create index on public.ai_messages (user_id, created_at desc);

-- limite de uso da IA (por usuário/dia) para proteger a chave do Gemini
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  primary key (user_id, day)
);

-- ═════════════ RLS ═════════════
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.medications enable row level security;
alter table public.body_measurements enable row level security;
alter table public.progress_photos enable row level security;
alter table public.foods enable row level security;
alter table public.food_corrections enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_favorites enable row level security;
alter table public.food_entries enable row level security;
alter table public.favorite_meals enable row level security;
alter table public.water_logs enable row level security;
alter table public.activities enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_usage enable row level security;

-- perfil: usuário lê/atualiza o seu (a criação é feita pelo trigger; exclusão via cascade ao apagar a conta)
create policy profiles_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- tabelas "do usuário": CRUD apenas nas próprias linhas
do $$
declare t text;
begin
  foreach t in array array['consents','medications','body_measurements','progress_photos','recipe_favorites','food_entries','favorite_meals','water_logs','activities','food_corrections']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t||'_sel', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t||'_ins', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t||'_upd', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t||'_del', t);
  end loop;
end $$;

-- mensagens de IA: ler e apagar as próprias; inserção somente pelo servidor (service role)
create policy ai_messages_sel on public.ai_messages for select to authenticated using (user_id = (select auth.uid()));
create policy ai_messages_del on public.ai_messages for delete to authenticated using (user_id = (select auth.uid()));
create policy ai_usage_sel on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- alimentos: catálogo público legível por todos os autenticados; privados só pelo dono.
-- Escrita: usuários criam apenas alimentos próprios, privados e marcados como `user`.
create policy foods_select on public.foods for select to authenticated
  using (visibility = 'public' or created_by = (select auth.uid()));
create policy foods_insert_own on public.foods for insert to authenticated
  with check (created_by = (select auth.uid()) and visibility = 'private' and source = 'user' and confidence = 'user_submitted');
create policy foods_update_own on public.foods for update to authenticated
  using (created_by = (select auth.uid()) and visibility = 'private')
  with check (created_by = (select auth.uid()) and visibility = 'private' and source = 'user' and confidence = 'user_submitted');
create policy foods_delete_own on public.foods for delete to authenticated
  using (created_by = (select auth.uid()) and visibility = 'private');

-- receitas: somente validadas, somente leitura para clientes (importação via service role)
create policy recipes_select on public.recipes for select to authenticated using (validation_status = 'validated');

-- ═════════════ Storage (fotos privadas) ═════════════
insert into storage.buckets (id, name, public) values ('progress-photos','progress-photos', false), ('meal-photos','meal-photos', false)
on conflict (id) do nothing;

create policy "own folder read" on storage.objects for select to authenticated
  using (bucket_id in ('progress-photos','meal-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('progress-photos','meal-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own folder update" on storage.objects for update to authenticated
  using (bucket_id in ('progress-photos','meal-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own folder delete" on storage.objects for delete to authenticated
  using (bucket_id in ('progress-photos','meal-photos') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ═════════════ Busca de alimentos (relevância + acentos) ═════════════
create or replace function public.search_foods(q text, max_rows integer default 30, cat text default null)
returns setof public.foods
language sql stable security invoker set search_path = public as $$
  select f.* from public.foods f
  where (f.visibility = 'public' or f.created_by = (select auth.uid()))
    and (cat is null or f.category = cat)
    and (f.name ilike '%' || q || '%' or f.brand ilike '%' || q || '%' or f.barcode = q)
  order by
    (f.barcode = q) desc,
    greatest(similarity(f.name, q), similarity(coalesce(f.brand, ''), q)) desc,
    (f.confidence = 'verified') desc,
    f.name
  limit least(max_rows, 100)
$$;

-- ═════════════ Privilégios mínimos (defesa em profundidade além do RLS) ═════════════
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
-- catálogos: clientes só leem (alimentos próprios privados têm políticas específicas)
revoke insert, update, delete on public.recipes from authenticated;
revoke insert, update, delete, truncate on public.ai_messages, public.ai_usage from authenticated;
grant select, delete on public.ai_messages to authenticated;
grant select on public.ai_usage to authenticated;
revoke delete, truncate on public.profiles from authenticated; -- exclusão da conta é feita pelo servidor (cascade)
revoke insert, update, delete on public.recipes from authenticated;
