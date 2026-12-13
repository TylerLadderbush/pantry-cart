-- Admin status is a row in this table, never a flag on users - see
-- REQUIREMENTS.md 3.4.4. No application code path writes to this table;
-- it can only be granted by someone with direct database access.
create table public.admins (
  user_id uuid primary key references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;
grant select, insert, update, delete on public.admins to service_role;

-- Soft-delete - hidden content stays in the table (so an admin action can
-- be undone and the audit trail below has something to point at) rather
-- than being erased outright. Every query that lists recipes/comments
-- needs to start filtering these out.
alter table public.recipes add column hidden_at timestamptz;
alter table public.recipe_comments add column hidden_at timestamptz;

-- Deactivating a user (3.4.1) locks the account out and hides their
-- content, but the row itself stays - same soft-delete reasoning as
-- above, and it's what a "reactivate" admin action would undo.
alter table public.users add column deactivated_at timestamptz;

-- A regular user flagging a recipe or comment - exactly one target per
-- report, same "exactly one of X/Y" shape already used for
-- recipes.source elsewhere in this schema.
create table public.content_reports (
  report_id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references public.users(id) on delete cascade,
  recipe_id uuid references public.recipes(recipe_id) on delete cascade,
  comment_id uuid references public.recipe_comments(comment_id) on delete cascade,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'resolved', 'dismissed')),
  resolved_by uuid references public.users(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (recipe_id is not null and comment_id is null)
    or (recipe_id is null and comment_id is not null)
  )
);

-- Every lookup is "pending reports for this target" or "this reporter's
-- own reports" - both filtered/joined on these columns.
create index content_reports_recipe_id_idx on public.content_reports (recipe_id);
create index content_reports_comment_id_idx on public.content_reports (comment_id);
create index content_reports_reporter_user_id_idx on public.content_reports (reporter_user_id);
create index content_reports_status_idx on public.content_reports (status);

alter table public.content_reports enable row level security;
grant select, insert, update, delete on public.content_reports to service_role;

-- The audit trail - one row per admin action, regardless of kind. "hide"
-- is a combined action (hides the content AND resolves every pending
-- report on that same target, done at the application level, not here)
-- - "dismiss" only ever closes the one report being reviewed, with no
-- effect on the content or any other report pointing at it.
create table public.admin_actions (
  action_id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.users(id) on delete cascade,
  action text not null check (
    action in ('hide_recipe', 'unhide_recipe', 'hide_comment', 'unhide_comment',
               'deactivate_user', 'reactivate_user', 'dismiss_report')
  ),
  recipe_id uuid references public.recipes(recipe_id) on delete cascade,
  comment_id uuid references public.recipe_comments(comment_id) on delete cascade,
  target_user_id uuid references public.users(id) on delete cascade,
  report_id uuid references public.content_reports(report_id) on delete set null,
  created_at timestamptz not null default now()
);

create index admin_actions_admin_id_idx on public.admin_actions (admin_id);

alter table public.admin_actions enable row level security;
grant select, insert, update, delete on public.admin_actions to service_role;
