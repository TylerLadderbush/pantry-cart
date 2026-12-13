-- Whether the requesting user said they already had this ingredient at
-- generation time, for the AI recipe generator's shopping list (every
-- ingredient tagged false is "needed," full stop - that's the whole list).
-- Nullable and meaningless for Spoonacular/user-created recipes, which
-- have no "on hand" concept at all - only ever set for source = 'ai'.
alter table public.recipe_ingredients
  add column on_hand boolean;
