-- Public bucket: recipe photos need to be viewable by anyone (same trust
-- model as the avatars bucket) - uploads still only ever go through our own
-- server (service_role key). Limit is a bit higher than avatars' since
-- recipe photos are shown larger and are often higher-resolution food
-- photography.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-images', 'recipe-images', true, 4194304, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- A user-submitted recipe (unlike a Spoonacular one, which starts sparse
-- from search caching and fills in lazily via the recipe detail page) must
-- have its essential fields from the moment it's created - there's no
-- later "detail fetch" to catch it up. Spoonacular-sourced rows are exempt
-- since they're deliberately allowed to start sparse. Ingredients aren't
-- checked here since that's a cross-table requirement (public.recipe_
-- ingredients) that a single-table check constraint can't express -
-- enforced at the application layer instead (see lib/user-recipes.ts).
alter table public.recipes
  add constraint user_recipes_require_essential_fields check (
    source != 'user' or (
      summary is not null
      and instructions is not null
      and image_url is not null
      and ready_in_minutes is not null
    )
  );
