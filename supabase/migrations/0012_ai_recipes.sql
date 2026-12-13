-- Generated recipes get their own source value, distinct from 'user', so
-- the recipe detail page can show "Created by PantryCart AI" instead of
-- "By {username}" - see REQUIREMENTS.md's AI Recipe Generator design
-- notes. Both existing shape constraints from 0007_create_recipes.sql need
-- an 'ai' branch alongside 'user' and 'spoonacular'. user_id stays set (to
-- whoever generated and saved it) for ownership, even though the public
-- label never shows their name.
alter table public.recipes drop constraint recipes_source_check;
alter table public.recipes add constraint recipes_source_check
  check (source in ('spoonacular', 'user', 'ai'));

alter table public.recipes drop constraint recipes_check;
alter table public.recipes add constraint recipes_check check (
  (source = 'user' and user_id is not null and spoonacular_id is null)
  or (source = 'spoonacular' and user_id is null and spoonacular_id is not null)
  or (source = 'ai' and user_id is not null and spoonacular_id is null)
);

-- An AI-generated recipe has no Spoonacular-style lazy detail fetch to
-- catch it up later either, so it needs the same essential-fields
-- guarantee a user-submitted recipe already has.
alter table public.recipes drop constraint user_recipes_require_essential_fields;
alter table public.recipes add constraint user_recipes_require_essential_fields check (
  source not in ('user', 'ai') or (
    summary is not null
    and instructions is not null
    and image_url is not null
    and ready_in_minutes is not null
  )
);

-- One row per generation attempt, successful or not - a failed attempt
-- still costs real OpenAI tokens, so it still counts toward the daily cap.
-- The rate check is just "count this user's rows since midnight Eastern
-- today" - no reset/cron job needed, since old rows simply stop being
-- counted once the day rolls over.
create table public.recipe_generations (
  generation_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Postgres never auto-indexes foreign key columns, and the rate check
-- always filters by user_id plus a created_at range - a composite index
-- serves that lookup directly.
create index recipe_generations_user_id_created_at_idx
  on public.recipe_generations (user_id, created_at);

alter table public.recipe_generations enable row level security;

-- Same model as every other table: only our server (service_role) can
-- touch this.
grant select, insert, update, delete on public.recipe_generations to service_role;
