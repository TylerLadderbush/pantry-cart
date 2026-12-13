-- One shared table for every "N attempts per rolling time window" rate
-- limit in the app (login, signup, password changes, comments, favorites,
-- ratings) - the recipe generator's own daily cap stays on its separate
-- recipe_generations table, since that one resets at a fixed midnight
-- Eastern boundary rather than a rolling window, a different enough shape
-- to not share this one.
--
-- identifier is an IP address for login/signup (no account exists yet to
-- key against before signup succeeds) and a user_id for everything else
-- (already authenticated by that point) - stored as text either way since
-- the two aren't the same type, so there's no foreign key on this column.
create table public.rate_limit_attempts (
  attempt_id uuid primary key default gen_random_uuid(),
  kind text not null check (
    kind in ('login', 'signup', 'password_change', 'comment', 'favorite', 'rating')
  ),
  identifier text not null,
  created_at timestamptz not null default now()
);

-- Every lookup filters by kind + identifier + a created_at floor.
create index rate_limit_attempts_lookup_idx
  on public.rate_limit_attempts (kind, identifier, created_at);

alter table public.rate_limit_attempts enable row level security;

-- Same model as every other table: only our server (service_role) can
-- touch this.
grant select, insert, update, delete on public.rate_limit_attempts to service_role;
