# Problem Specifications

## Project Overview

PantryCart is an intelligent cooking application designed to aid users in discovering recipes, track meals, and achieve dietary goals with AI suggestions. PantryCart can analyze ingredients users have at home and generate recipe ideas or provide small shopping lists to create new delicious dishes. Users can also browse a wide selection of recipes, with the ability to filter by cuisine type and then export the calorie and macronutrient information to third party fitness or health applications. Developed as a semester-long capstone project, PantryCart aims to simplify meal planning, promote healthy habits, while making cooking more enjoyable and convenient.

## Project Description

PantryCart was created to address challenges people face when deciding what to cook. Many people struggle with meal inspiration and hitting their dietary goals. PantryCart provides a smart, adaptive solution through AI-driven recommendations and meal suggestions. Users can input a list of ingredients and the system will suggest meals that can be made with on hand items or meals that can be made by purchasing a few additional items from the store. The app allows users to browse by recipe category such as cuisine types (Example: Mexican, Italian, Indian) or by specific dietary needs, food allergies, or calorie amount. Each recipe includes detailed nutritional information which can be exported to third party health applications.

The system will be developed using a Next.js Stack with data stored remotely in supabase. Recipe and nutritional data will be fetched via free or low-cost APIs. The application will feature user account management, recipe ratings, favoriting of recipes, and a clean and easy to use interface. The project will be developed by me solo over a school semester using free or low-cost hosting such as Vercel. Its success will be measured by system responsiveness, reliability and accuracy of recipe generations.

## 1. Project Overview

An ai powered smart cooking app designed to help users discover recipes, track meals and help manage their dietary goals. Recipes will be pulled from an api, as well as generated via the use of ai to generate a recipe with ingredients users have on hand, or generate a small shopping list to make other recipes using on hand items. Users can also freely browse recipes from an api as well as export calorie and macros to other calorie-tracking apps.

## 2. Stakeholder Identification

- **Users** - Users will be able to use the PantryCart to generate recipes using ai, create recipes for others to view, track nutrition and manage recipes.
- **Administrators** - Will be responsible for managing users and recipes.
- **Developers** - Responsible for maintaining and building the app.

## 3. Functional Requirements

### 3.1 User Management

- 3.1.1: Users can register and log in securely
- 3.1.2: Users can manage their profiles. Identity is split into a permanent, unique username (set once at signup, never editable - avoids other users being confused by a renamed identity, or someone else claiming a freed-up handle) and a freely-editable display_name (cosmetic, not unique) plus email (also editable).
- 3.1.3: Users can change their password once logged in, and must re-enter their current password to do so (prevents a hijacked session alone from being enough to lock out the real owner).

### 3.2 User Functionality

- 3.2.1: Users can favor recipes, view previous recipes
- 3.2.2: Users can create recipes
- 3.2.3: Users can rate recipes
- 3.2.4: Users can comment on a recipe
- 3.2.5: Users can give a list of ingredients and get a generated response of what they can make or optionally can view recipes containing items they have with a small shopping list to make other recipes.
- 3.2.6: Users can browse recipes by categories, recipe name, cuisine type (Mexican,Thai, Italian,Etc), filter by allergies, or ingredients.
- 3.2.7: Users can view step by step instructions on how to prepare a recipe

### 3.3 Nutritional Tracking

- 3.3.1: The app will display calories of each recipe
- 3.3.2: The app will be able to filter recipes by nutritional info.

### 3.4 Administrators

- 3.4.1: Admins will be able to delete user accounts.
- 3.4.2: Admins will be able to delete inappropriate or inaccurate recipes.
- 3.4.3: Admins will be able to remove user comments
- 3.4.4: Admin status is tracked via a separate admins table (referencing a user's id) rather than a flag on the users table, so no application code path can ever grant admin access to an account - it can only be granted manually via direct database access.

## 4. Non-Functional Requirements

- **Performance** - Standard requests (browsing, filtering, auth) must receive responses in under 2 seconds. AI-generated content (recipe generation, shopping lists) is exempt from this target and should instead complete in under 15 seconds with a loading indicator shown to the user.
- **Scalability** - Should support at least 1000 registered users. Since recipe/nutrition data comes from a free-tier third-party API with a limited daily request quota, API responses should be cached so actual call volume stays well under that limit regardless of registered user count.
- **Usability** - The app should have a easy to use interface
- **Consistency** - Shared UI elements that appear on multiple pages (e.g. the top header bar on authenticated pages) must be implemented as a single shared component, never copy-pasted per page. Per-page copies drift out of alignment over time as one gets edited and the other doesn't; a shared component makes drift structurally impossible.
- **Security** - User data should be encrypted and stored securely.
- **Availability** - Should maintain a high uptime

## 5. Use Cases / User Stories

- As a person looking to keep a healthy lifestyle I want an app that helps me find new recipes with what I have on hand so that I can maintain my fitness goals.
- As a person who is getting into cooking I want an app that helps me find new and creative ideas to cook each night while also having a way to store recipes I love.
- As a user with allergies, I want to filter out recipes containing peanuts so I can cook safely.
- As a busy student, I want to generate a shopping list for 3 days of meals so I can shop quickly and prepare meals easily.

## 6. Constraints

List limitations such as time, budget, resources, technology stack, or regulations.

- **Time**: Must be completed within one school semester (5 months)
- **Budget**: limited to free or low cost api and hosting
- **Resources**: Solo development team
- **Technology stack**: Next.js
- **Stretch goals**: Third-party fitness/health app export (calorie/macro sync) has no dedicated time in the 14-week schedule below. It stays in scope as an aspirational feature but is the first thing to cut if any earlier benchmark runs long.

## 7. Data Requirements

Describe the data inputs, outputs, storage, and processing needs.

**Inputs:**

- The system must store a permanent username, an editable display name, an editable email, passwords, and favorite recipes, and create recipes in a secure database.
- Takes user input for a list of on hand items
- User-submitted recipe ratings and comments.

**Outputs:**

- The system must be able to output a list of recipes and be able to filter the output to search for specific types of recipes, and must also be able to retrieve favorite recipes.
- Nutritional information of a recipe that is able to be exported.
- Custom shopping lists for generated recipes based on user inputs.
- Favorite recipes.

**Storage:**

- Stores profile data (including an optional profile picture in Supabase Storage), favorite recipes, recipe list, user-created recipes, recipe ratings, and recipe comments.
- A separate admins table tracks which user ids have admin privileges (see 3.4.4).

**Processing:**

- Api calls to fetch nutritional and recipe data.
- Shopping list and recipe generation logic.

## Solution Process and Design

### Use Case Diagram (UCD)

The use case diagram demonstrates the two main actors (users and admins) functionality within the core of the app. The primary actor the user has most of the apps functionality for example: account management, recipe browsing, recipe generation, shopping list generation, and the ability to create and interact with recipes. The admin has small amounts of things to do for management of the app such as deleting accounts, comments, or recipes.

### System Context Diagram (SCD)

The System Context Diagram provides a very high level overview of how PantryCart interacts with the actors and external API's. The SCD also shows how data will flow between these parts.

## Benchmark Specification

### Benchmark 1 - User Management

- [x] Create a simple landing page
- [x] Backend routes for user authentication (register/login/logout, session tokens)
- [x] Create login/signup pages
- [x] Connect authentication routes to the frontend so login/signup is possible from the UI
- [x] Create FE for account page (view permanent username, edit display name and email, logout)
- [x] Change password while logged in (requires re-entering current password) - also revokes every other active session for the account, so a compromised session elsewhere doesn't survive the change.
- [x] Upload/delete profile pictures (server-side resized/cropped to a 400x400 square via sharp, stored in Supabase Storage, default stock image shown until a user uploads their own)
- [x] General hardening pass from a self-review: rate limiting on login/signup/password-change (and separately on comments/favorites/ratings, to bound spam from one account), size limits on user-submitted recipe fields, and stricter validation of data the AI generator's save step accepts from the client. Signup's duplicate-email response was also made generic rather than confirming an email is already registered. Dependency versions bumped to current patched releases as part of the same pass.
- [x] Create admin functionality for app management. `/admin` page (hidden from non-admins behind a 404, not a 403 - existence of admin tooling isn't revealed) shows the pending reports queue and a user list. Regular users report a recipe or a comment (`POST /api/recipes/[recipeId]/report`, `POST /api/recipes/[recipeId]/comments/[commentId]/report`, rate-limited 50/2hr per account) via a plain prompt-based reason entry. An admin's "Hide" action is combined (see Admin Functionality - Design Notes above): it soft-deletes the content (`hidden_at`), resolves the report being reviewed, and auto-resolves every other pending report on that same target; "Dismiss" only closes the one report reviewed. Deactivating a user (3.4.1) cascades to hide all their recipes/comments and immediately ends their sessions; login additionally checks `deactivated_at` after password verification (checked only once credentials are confirmed correct, so the check itself can't be used to probe whether an unrelated account exists). Every admin action is logged to `admin_actions`. Hidden recipes/comments are filtered out of every existing read path (search, favorites, comments list, the recipe detail page itself).

### Benchmark 2 - Recipe search implementation, creation, and interaction

- [x] Connect external api to backend routes, make api routes for fetching recipes and filtering them (Spoonacular, with a reactive database cache in public.recipes to minimize API usage, fetched in batches via infinite scroll on the home page to further limit API calls).
- [x] Make routes for favoriting recipes (star a recipe from the home page, view/search favorites on the profile page).
- [x] Recipe detail page (/recipes/[recipeId]) showing every public.recipes field - handles both Spoonacular recipes (fetches and caches full detail + ingredients from Spoonacular on first view) and user recipes (already fully populated, no external call).
- [x] Make routes for rating a recipe (public.recipe_ratings, one rating per user per recipe). Works for both Spoonacular and user recipes; when a recipe has zero local ratings, falls back to Spoonacular's own spoonacular_score (already cached from the detail fetch above - no extra API call) scaled to a 1-5 star equivalent.
- [x] Make routes for commenting on a recipe (public.recipe_comments, author's display name + avatar shown per comment). User-submitted only - no Spoonacular equivalent.
- [x] Make routes for user made recipes (POST /api/recipes, with an upload form at /recipes/new - image uploaded/resized via the same sharp+Supabase Storage pattern as avatars, into a new recipe-images bucket). Required fields (name, description, instructions, ingredients, image, ready time) are enforced both in the route and via a DB check constraint; macros and separate prep/cook times are optional. Renders on /recipes/[recipeId] using the exact same template as Spoonacular recipes - summary/instructions render as plain escaped text rather than HTML, since this is real user input.
- [x] Nutrition-based filtering (3.3.2) - search accepts an optional `maxCalories`, applied both to Spoonacular's own search (passed straight through as its own query param) and to our own cached user/AI recipes (`calories <= maxCalories` - a recipe with no stored calorie value never matches, rather than risk showing one as satisfying a limit it might not). The AI generator also accepts the same limit as a prompted target (see "Calorie accuracy fix" under the AI Recipe Generator design notes below - calories is no longer a single schema-bounded value, so this is best-effort with one automatic retry rather than a hard schema guarantee).

### Benchmark 3 - Recipe and shopping list generation

- [x] Create AI based recipe generator. `POST /api/recipes/generate` (OpenAI `gpt-5.4-nano`, structured output, Zod-validated) generates a preview from two optional free-text inputs (ingredients on hand / direction for the dish); `POST /api/recipes/generate/save` persists it (`source = 'ai'`) and favorites it in one call - the only point an AI recipe ever reaches `public.recipes`. New header tab, `/recipes/generate` page, reuses the exact same `RecipeView` component as every other recipe's detail page (extracted as part of this work). Rate-limited per user per day via a `recipe_generations` log table.
- [x] Shopping list, bundled into generation rather than a second pass: each generated ingredient is tagged `onHand` by the model itself from the user's stated ingredients, in the same structured response - no separate matching logic. Persists with the saved recipe (`recipe_ingredients.on_hand` column) and renders as its own "Shopping List" section in `RecipeView`, on both the unsaved preview and the saved recipe's detail page. A dedicated `/recipes/shopping-list` page (new header link) covers the case where listing ingredients is the point rather than optional - same underlying form/endpoints as `/recipes/generate`, just with ingredients required client-side. Common pantry staples (salt, pepper, oil, butter, water) are always treated as on-hand and excluded from the shopping list, and a stated quantity is weighed against what the recipe actually needs rather than treating any mention of an ingredient as "fully have it."
- [x] Basic hardening against malicious input to the AI generator (e.g. attempts to manipulate the model into ignoring its instructions or producing inappropriate content) - bounded input length, moderation of generated content before anything is saved publicly, and structural safeguards in how the underlying AI request is built. Reasonable precautions for a project at this scale; not represented as a complete guarantee against a sufficiently determined attempt, which is a general limitation of any LLM-based feature.

## Proposed Tools for Implementation

- **Programming Languages**: JavaScript / TypeScript
- **Frameworks**: Next.js, React, Tailwind, Axios
- **Database**: PostgreSQL (Supabase)
- **Storage**: Supabase Storage (S3-compatible, no separate cloud vendor/credentials to manage)
- **Project Management Tool**: Github board
- **Source Control Tool**: GitHub
- **API**: Spoonacular - https://spoonacular.com/food-api

## Weekly Schedule

### Week 1 - Initial Project Setup

- [x] Setup github repo
- [x] Setup hosting of frontend and backend
- [x] Create a simple landing page

### Week 2 - User Authentication

- [x] Backend routes for user authentication (register/login/logout, session tokens)
- [x] Create login/signup pages
- [x] Connect authentication routes to the frontend so login/signup is possible

### Week 3 - User Profiles

- [x] Create FE for account page (view permanent username, edit display name and email, logout)
- [x] Change password while logged in (requires re-entering current password)
- [x] Upload/delete profile pictures (server-side resized/cropped to a 400x400 square via sharp, stored in Supabase Storage, default stock image shown until a user uploads their own)

### Week 4 & 5 - Recipe Browsing + Filtering

- [x] Connect external api to backend routes, make api routes for fetching recipes and filtering them (Spoonacular, with a reactive database cache in public.recipes to minimize API usage, fetched in batches via infinite scroll on the home page to further limit API calls).

### Week 6 - Favorites, Ratings, and Comments

- [x] Make routes for favoriting recipes (star a recipe from the home page, view/search favorites on the profile page).
- [x] Recipe detail page (/recipes/[recipeId]) showing every public.recipes field - handles both Spoonacular recipes (fetches and caches full detail + ingredients from Spoonacular on first view) and user recipes (already fully populated, no external call).
- [x] Make routes for rating a recipe (public.recipe_ratings, one rating per user per recipe). Works for both Spoonacular and user recipes; when a recipe has zero local ratings, falls back to Spoonacular's own spoonacular_score (already cached from the detail fetch above - no extra API call) scaled to a 1-5 star equivalent.
- [x] Make routes for commenting on a recipe (public.recipe_comments, author's display name + avatar shown per comment). User-submitted only - no Spoonacular equivalent.

### Week 7 - User Created Recipes

- [x] Make routes for user made recipes (POST /api/recipes, with an upload form at /recipes/new - image uploaded/resized via the same sharp+Supabase Storage pattern as avatars, into a new recipe-images bucket). Required fields (name, description, instructions, ingredients, image, ready time) are enforced both in the route and via a DB check constraint; macros and separate prep/cook times are optional. Renders on /recipes/[recipeId] using the exact same template as Spoonacular recipes - summary/instructions render as plain escaped text rather than HTML, since this is real user input.

### Week 8 & 9 - AI Recipe Generator

- [x] Create AI based recipe generator - see Benchmark 3 above for the full breakdown.

### Week 10 & 11 - AI Shopping List

- [x] Shopping list, bundled into generation rather than a second pass - see Benchmark 3 above.

### Week 12 - Admin Functionality

- [x] Make admin routes for app management - see Benchmark 1 above for the full breakdown.

### Week 13 - Testing and Debugging

- [ ] Extra spare time for polishing of routes or adding additional functionality if time permits.

### Week 14 - Final Deployment

- [ ] Ensure that the app functions properly under load and fix any errors.

## AI Recipe Generator - Design Notes

Captured ahead of building Weeks 8-11, so the schema/flow decisions are settled before code is written.

### Confirmed design

- **Same fields as a user-created recipe, but its own distinct `source`.** A generated recipe is validated and stored using the exact same required/optional fields already enforced for `POST /api/recipes` (name, description, instructions, ingredients, image, ready time required; servings, prep/cook time, and macros optional) - see Week 7. This means it renders on `/recipes/[recipeId]` through the same template as every other recipe with no new UI needed for viewing one. **Attribution confirmed: "Created by PantryCart AI"**, not "By {username}" - which means it can't reuse `source = 'user'` (that's specifically what produces the "By" label). Needs a third `source` value (e.g. `'ai'`), which touches three existing constraints from `supabase/migrations/0007_create_recipes.sql` and `0011_user_recipes.sql`:
  - The `source` column's own check (`check (source in ('spoonacular', 'user'))`) needs `'ai'` added.
  - The shape constraint (`(source='user' and user_id is not null and spoonacular_id is null) or (source='spoonacular' and ...)`) needs an `'ai'` branch - same shape as `'user'` (`user_id` still set, to the person who generated and saved it, for ownership even though the public label doesn't show their name; `spoonacular_id` still null).
  - `user_recipes_require_essential_fields` is currently gated on `source != 'user'` - needs to cover `source not in ('user', 'ai')` instead, so AI-generated recipes get the same essential-fields guarantee (no Spoonacular-style lazy-fill exists for them either).
  - The detail page's label logic (`recipe.source === "spoonacular" ? "From Spoonacular" : "By ${authorDisplayName}"`) needs a third branch for `source === "ai"`.
- **Structured, schema-forced output.** The model is called with a JSON schema (via tool-use / forced function-calling, not free-text parsing) matching those same fields, then validated with Zod before anything touches the database - the same validation tool already used for auth forms (`lib/auth/definitions.ts`). A response that fails validation is retried once rather than silently saved broken.
- **Realistic, not hallucinated.** The prompt explicitly constrains the model to generate a real, cookable combination of ingredients and technique - not a nonsensical pairing. This is a prompting constraint, not a verification step; there's no practical way to confirm a generated recipe "already exists" somewhere without defeating the point of generating a new one.
- **Preview first, persisted on save.** A generated recipe is NOT inserted into `public.recipes` (the main, searchable table everyone else's queries hit) at generation time. It's only written there - at which point it becomes a real recipe, viewable, favoritable, ratable, and commentable by anyone - when the requesting user favorites it (confirmed: favoriting is the single save mechanism, not a separate "like" feature). This means the "favorite" action for a not-yet-saved generated recipe does double duty: insert the recipe (+ its ingredients) *and* create the favorite row in the same request, rather than the usual favorite route that only ever expects an already-existing `recipe_id`. Needs its own route (or a flag on the existing one) rather than reusing `PUT /api/favorites/[recipeId]` unmodified.
  - **Confirmed: client state, not a staging table.** The generated preview lives only in the browser (React state) until saved - no DB row at all until the user favorites it, no cleanup/expiry story to build for abandoned previews. `public.recipes` itself - the table every search/favorite/rating/comment query already touches - only ever gets a row once a human has actually chosen to keep it. Tradeoff accepted: an unsaved preview is lost on refresh/navigation.
  - **Confirmed and implemented: warn before losing an unsaved preview, via two mechanisms covering every way of leaving.** The browser's native `beforeunload` event covers real browser-level navigation (closing the tab, typing a new URL, refresh, back/forward) - modern browsers show their own generic "Leave site? Changes may not be saved" wording there, not customizable for security reasons. Separately, clicking an in-app link (e.g. the header's Home/Account links) doesn't fire `beforeunload` at all, since it's a client-side route change, not a real navigation - Next.js App Router has no built-in "confirm before navigating" hook, so this is covered by a capture-phase click listener on `document` that runs *before* Next's own `Link` click handler (attached in the bubble phase), checks whether the click was on a link to a different page, and shows a custom `confirm()` - canceling it calls `preventDefault`/`stopPropagation` so Next never sees the click at all. Regenerating/saving are both button clicks, not anchor clicks, so they're naturally unaffected by either mechanism.
- **Input form - confirmed: two optional free-text boxes, at least one required.** Box 1: ingredients the user already has (e.g. "chicken"). Box 2: a direction/preference for the dish (e.g. "something italian"). Either can be empty, but not both - the model should produce a reasonable recipe from just one box filled in, or both together (e.g. "chicken" + "something italian" -> a dish like chicken parmesan), the same way it should handle no ingredient list at all.
- **Shopping list is part of the same generation, not a second pass.** Rather than generating a recipe and then separately matching its ingredient list against the DB, the model itself tags each ingredient it outputs as something the user said they already have vs. something they'd need to get (e.g. given "chicken and rice," it might generate a burrito recipe, mark chicken/rice as on-hand, and tortillas/beans as needed). The "shopping list" is simply every ingredient tagged as needed. This relies on trusting the model's own tagging rather than building separate fuzzy-matching logic.

### Still to decide

- **Provider/model - confirmed: OpenAI, `gpt-5-nano` for everything.** Account funded, key tested live (both tests run directly, not assumed):
  - **Structured output: confirmed working.** A real call with the full `response_format: json_schema` shape returned valid JSON matching the schema exactly.
  - **Vision input: confirmed working on the same model.** A real call with an image attached got back an accurate description of it - no need for a separate vision model like `gpt-4o-mini` after all. Recipe-JSON generation and the image-match verification step both use `gpt-5-nano`.
  - **Important real-data finding, since resolved: `gpt-5-nano` is a reasoning model.** First end-to-end test (generate + Unsplash search + image verification) measured **46.7 seconds total** - well over the 15s NFR budget - because the default reasoning effort burns a large number of hidden reasoning tokens even for a bounded task like this (`completion_tokens: 2940`, of which `reasoning_tokens: 2752` never appears in the response, just billed as output). **Fixed by setting `reasoning_effort: "low"`** on both OpenAI calls - verified directly: completion tokens dropped from 2940 to 740 (~75% less) with no observed quality loss, and the full pipeline re-measured at **13.8 seconds**, comfortably within budget. Updated real cost: (94 input x $0.05 + 740 output x $0.40) / 1,000,000 ≈ **$0.0003/generation** - at the daily cap, roughly **$0.90/month**, well under the earlier (already cheap) estimate.
  - No evidence either provider ties any API credit to a plain ChatGPT Plus/Pro subscription - OpenAI's API billing is standard/separate from the consumer app regardless of plan (see Recipe image below for the fuller note on this). Neither provider's pricing page advertises a standing free tier or new-account trial credit, though that can appear during actual signup without being on the marketing page.
  - **Update: `gpt-5-nano` was deprecated by OpenAI** (confirmed directly - a live call returned `404 model_not_found`), unrelated to anything in this app. Migrated to **`gpt-5.4-nano`**, its direct successor in the same efficiency tier (verified live: structured output, vision, and `reasoning_effort: "low"` all still work identically). Real cost per generation rose from $0.0003 to roughly **$0.0009** under the new tier's pricing - still cheap enough that the daily cap's cost impact stays in the few-dollars-a-month range rather than the earlier under-a-dollar figure.
- **Daily generation cap - confirmed: per user, resets at midnight Eastern.** Using the real measured cost with `reasoning_effort: "low"` applied (~$0.0009/generation on `gpt-5.4-nano`, the post-deprecation replacement - see note above), the cap comes to a few dollars a month even if every user maxed it out every single day - cheap enough that the cap is purely about preventing abuse/runaway usage, not controlling real cost. Implementation note: "midnight Eastern" means the IANA timezone `America/New_York`, not a fixed UTC-5 offset - that way the reset correctly follows EST/EDT across daylight saving changes rather than drifting an hour twice a year.
  - **Enforcement confirmed: a log table, not a counter column.** A new table (e.g. `recipe_generations`: `generation_id`, `user_id`, `created_at`) gets one row per generation attempt. The rate check is just "count this user's rows since midnight Eastern today" - no explicit reset/cron job needed, since old rows simply stop being counted once the day rolls over. Chosen for simplicity over a counter column, which would need its own separate reset logic to zero out at midnight.
- **Recipe image - confirmed approach: Unsplash stock photo search, AI-verified, no generation.** Google's Custom Search JSON API (image search mode) turned out to be **closed to new customers** after all (confirmed directly by trying it - the earlier conflicting docs signal was real, not a false alarm). Google's own recommended replacement, **Vertex AI Search**, isn't actually a fit: Google's own docs describe it as "favorable for searching up to 50 domains" - it's built for searching a bounded, ownership-verified set of domains (e.g. your own company's site), not the open web. True broad web search now requires contacting Google Cloud sales for a custom arrangement, which isn't practical here, so Google is dropped entirely for this.
  - **Pivoted to the Unsplash API instead** - free, 1,000 requests/hour on the standard tier, actively open to new developer sign-ups (no closed-to-new-customers issue), and its license explicitly permits commercial use with **no mandatory attribution** (appreciated but optional) - which also cleanly resolves the licensing question raised for the Google approach. It's curated stock photography rather than general web search, which fits well *because* the plan is already to search plain common dish categories ("chicken burrito") rather than unique AI-invented titles - exactly the kind of query a stock photo library covers well. **Account created and a real search query tested directly - confirmed it works well for this project.** (Pexels was checked as a second opinion and is currently not issuing new API keys at all - ruled out for now.)
  - Real AI image generation is dropped from the plan entirely regardless of the above - at the per-image pricing researched earlier (cents per image, scaling up with quality), it's one to two orders of magnitude pricier than everything else in this feature combined.
  - **Flow per saved recipe:** search Unsplash for the plain dish name/category (not the model's full creative title - e.g. search "chicken burrito," not "Grandma's Zesty Weeknight Burrito") and pull the **top 3-5** image results. This is why the generation schema needs both a creative title *and* a plain category/search term as separate fields.
  - **Not blind first-result trust - verified with a vision-capable model.** Both Claude and GPT-4o/5-class models accept images alongside text in one call. Send all 3-5 candidates in a single prompt ("which of these, if any, actually shows [dish]?") forced into a small structured response (best-matching index, or none). Cost is negligible - understanding a handful of existing images is dramatically cheaper than generating one, on the order of a fraction of a cent per recipe, which doesn't meaningfully change any of the cost estimates above. Reduces (doesn't eliminate) the risk of a wrong/unrelated image, since the vision check is itself not infallible on close-but-wrong matches.
  - **Fallback if no candidate passes verification:** the curated category-based stock-photo placeholder (model self-classifies into a small dish-category set, mapped to a small set of pre-stocked photos kept in the repo/storage). **This stays narrow on purpose - capped at 3-4 categories** (`dishCategory` in the schema below), separate from the richer tagging immediately below. The two serve different purposes: this one only has to answer "which of our 3-4 pre-stocked photos to show," so it can't grow past however many photos we're actually willing to source. Proposed split (adjustable, but broad enough to cover most generated dishes with only 4 photos to source): `main` (stir-fries, pasta, casseroles, roasts - most savory dinners), `soup_stew`, `handheld` (sandwiches, wraps, burritos, tacos), `baked_dessert`.
  - **Separately, general recipe tagging (confirmed, kept distinct from the above):** up to 5 descriptive tags per recipe (e.g. a fettuccine alfredo might get `chicken, pasta, italian, dairy`) - not for image fallback, for future categorization/search/filtering. No new column needed: `public.recipes` already has `cuisines`, `dish_types`, and `diets` array columns built for exactly this (mirroring what Spoonacular recipes already carry), currently populated but not displayed on the recipe page (removed from the UI earlier, data still fetched/stored). The model would just populate those same columns for a generated recipe, capped at 5 tags total across them.
  - **Licensing:** store the external image URL directly (`image_url` pointing at the source's own CDN) rather than downloading and re-hosting it in our own Supabase Storage bucket - mirrors exactly how Spoonacular images are already handled today (linked, never copied).
  - **Neither provider's subscription would have helped here anyway, for the record:** ChatGPT Plus/Pro's bundled image generation only applies to using the ChatGPT app/website interactively, with no way for backend API calls to draw on that allowance (confirmed via OpenAI's own developer pricing docs). Anthropic's Max/Team pooled API credits don't apply either - Claude has no image-generation model at all. Moot now that generation is dropped from the plan, but worth remembering if image generation ever comes back up later.
- **Image-match verification's own prompt/schema** (given N candidate images, pick the best match or none) - deferred to implementation time, since it's small and self-contained once the main generation schema below exists.
- **The UI flow - confirmed:**
  - Lives in its own dedicated tab (new header link, alongside existing navigation).
  - Loading state is a plain spinner while the generation call is in flight (no step-by-step progress messaging needed).
  - The generated preview renders through the **exact same markup as `/recipes/[recipeId]`** (header, facts grid, description, ingredients, instructions) rather than a separate preview layout - reinforces why the generation schema was built to match the real recipe shape field-for-field.
  - The shopping list (ingredients tagged `onHand: false`) is its own section, shown on both the unsaved preview and the saved recipe's detail page.
  - Saving is a **"Save this recipe" button** in place of the normal favorite heart icon (which assumes an existing `recipe_id`) - this is what triggers the insert-and-favorite-in-one-request flow described above.

### Post-launch fixes found from real usage

- **Calorie accuracy fix.** Real generated recipes were found to meaningfully undercount calories on dense, multi-ingredient dishes (one real example: a chicken/pasta/artichoke/mozzarella bake reported ~560 cal when a manual ingredient-by-ingredient estimate came to over 1600 total for 2 servings). Root cause: the model was asked to guess the overall `calories` value holistically in one shot, the same way it guesses `readyInMinutes` or `tags` - never actually asked to do the arithmetic. **Fixed by moving the calculation out of the model's single guess and into real summation**: each ingredient now carries its own `estimatedCalories` (total contribution at the stated amount, schema-bounded 0-2000), and the recipe's final per-serving `calories` is computed in code as `sum(ingredients) / servings`, clamped to 0-3000 as a sanity backstop. `calories` is no longer part of the JSON schema sent to the model at all. Verified directly: regenerating a near-identical chicken/pasta/artichoke/mozzarella bake came back at **995 cal/serving (1990 total for 2 servings)** - in line with the manual estimate, not the old holistic guess. Tradeoff: a requested `maxCalories` limit (Benchmark 2) is no longer schema-enforced (there's no single value left for a schema to bound) - `generateRecipe` retries once if the computed result comes in over the requested limit, same as the existing retry-on-validation-failure budget, but this is now best-effort rather than a structural guarantee. A UI disclaimer ("Nutrition values are an AI-generated estimate and may not be fully accurate") shows under the nutrition facts for any AI-generated recipe, on both the unsaved preview and the saved recipe's detail page.
- **Duplicate-image fix.** Real usage surfaced two distinct causes of different recipes showing the same photo, found by inspecting actual saved `image_url` values: (1) the 4-photo category fallback (`PLACEHOLDER_IMAGE_BY_CATEGORY`) collecting multiple unrelated recipes whenever Unsplash search + vision verification failed to find a confident match (8 different egg dishes shared the exact `main` fallback photo); (2) genuine Unsplash search-ranking convergence, where several different but similarly-worded search terms (e.g. "garlic parmesan roasted potatoes" vs. "crispy garlic herb roasted potatoes") kept returning and passing verification on the exact same single best-matching stock photo. Fixed by widening the Unsplash candidate pool from 5 to 10 results per search (`lib/unsplash.ts`) and adding a uniqueness check: before accepting a vision-verified match, `resolveRecipeImageUrl` now checks whether any existing recipe already uses that photo (compared by the photo's stable path, not the full URL - Unsplash appends a per-search tracking parameter that differs every time, so a naive full-string comparison would never catch a real duplicate). If the top match is already in use, it's dropped and the next candidate is tried, up to 4 attempts. If every attempt is exhausted without finding a free, verified match, it falls back to the same category placeholder as before this fix - this case is unchanged, just reached less often. Verified directly: the previously-confirmed "roasted potatoes" collision photo no longer gets reused once it's already saved against an existing recipe.

### Drafted recipe-generation JSON schema

Bounds set just past the real range seen across the 130 Spoonacular recipes already cached with full detail (pulled directly from `public.recipes` rather than guessed) - covers genuine outliers like slow-cooker dishes while still ruling out obviously-wrong values (e.g. a 50,000-calorie recipe). Note: the `calories` row below describes the schema as originally drafted - see "Calorie accuracy fix" above for how this field's enforcement actually changed after launch.

| Field | Observed min | Observed median | Observed max | Schema bound |
|---|---|---|---|---|
| calories | 54 | 434 | 1157 | 50-1200 |
| servings | 1 | 4 | 40 (outlier) | 1-12 |
| readyInMinutes | 10 | 45 | 630 (slow-cook) | 5-480 |
| cookingMinutes | 10 | 40 | 480 | 0-480 |
| protein/fat (g) | ~1-2 | ~18-22 | ~66-88 | 0-100 / 0-120 |
| carbs (g) | 5 | 42 | 104 | 0-150 |
| instruction steps | 1 | 7 | 28 | 1-20 |
| ingredients | 5 | 11 | 26 | 2-20 |

`instructions` comes back as a plain array of step strings (not Spoonacular's nested `{name, steps}` shape) specifically so it can be fed straight into the existing `buildAnalyzedInstructions()` helper already built for user-created recipes (`lib/user-recipes.ts`) - same conversion, same checklist UI on the detail page, no new code path needed for that part.

```json
{
  "type": "object",
  "properties": {
    "title": { "type": "string" },
    "searchTerm": { "type": "string", "description": "Plain common dish name for image search, e.g. 'chicken burrito' - not the creative title" },
    "dishCategory": { "type": "string", "enum": ["main", "soup_stew", "handheld", "baked_dessert"], "description": "For image-fallback bucketing ONLY - not shown to users, not general tagging" },
    "tags": {
      "type": "array",
      "maxItems": 5,
      "items": { "type": "string" },
      "description": "Free-form descriptive tags (protein, cuisine, dietary attribute, etc.), e.g. ['chicken','pasta','italian','dairy'] - split across cuisines/dish_types/diets columns at save time, separate from dishCategory above"
    },
    "summary": { "type": "string" },
    "instructions": {
      "type": "array",
      "minItems": 1,
      "maxItems": 20,
      "items": { "type": "string" }
    },
    "readyInMinutes": { "type": "integer", "minimum": 5, "maximum": 480 },
    "servings": { "type": ["integer", "null"], "minimum": 1, "maximum": 12 },
    "preparationMinutes": { "type": ["integer", "null"], "minimum": 0, "maximum": 120 },
    "cookingMinutes": { "type": ["integer", "null"], "minimum": 0, "maximum": 480 },
    "calories": { "type": ["integer", "null"], "minimum": 50, "maximum": 1200 },
    "proteinGrams": { "type": ["number", "null"], "minimum": 0, "maximum": 100 },
    "fatGrams": { "type": ["number", "null"], "minimum": 0, "maximum": 120 },
    "carbsGrams": { "type": ["number", "null"], "minimum": 0, "maximum": 150 },
    "ingredients": {
      "type": "array",
      "minItems": 2,
      "maxItems": 20,
      "items": {
        "type": "object",
        "properties": {
          "name": { "type": "string" },
          "amount": { "type": "string" },
          "onHand": { "type": "boolean", "description": "true if the requesting user said they already have this" }
        },
        "required": ["name", "amount", "onHand"],
        "additionalProperties": false
      }
    }
  },
  "required": ["title", "searchTerm", "dishCategory", "tags", "summary", "instructions", "readyInMinutes", "servings", "preparationMinutes", "cookingMinutes", "calories", "proteinGrams", "fatGrams", "carbsGrams", "ingredients"],
  "additionalProperties": false
}
```

Note: every property is in `required` even the nullable ones (`servings`, macros, etc.) - OpenAI's strict Structured Outputs mode requires this; optional-ness is expressed via `"type": [..., "null"]`, not by omitting a field from `required`.

## Admin Functionality - Design Notes

Captured ahead of building Week 12, so the schema/flow decisions are settled before code is written. Schema itself is in `supabase/migrations/0015_admin_moderation.sql`.

### Confirmed design

- **Reports queue, not direct browse-and-delete.** Regular users flag a recipe or comment as inappropriate (`content_reports`); admins work from that queue rather than browsing all content looking for problems. A given report targets exactly one recipe or one comment, never both - enforced by a check constraint, the same "exactly one of X/Y" shape already used for `recipes.source`.
- **Soft-delete, not hard-delete.** Hiding a recipe/comment sets `hidden_at` rather than removing the row - gives an undo path (an `unhide_recipe`/`unhide_comment` admin action) and means the audit log below always has something real to point at. Every place that lists recipes or comments needs to start filtering out hidden ones.
- **"Hide" is a combined action, not two separate steps.** Clicking "hide" on a reported recipe/comment does three things in one action: hides the content, marks the report being reviewed as `resolved`, and also auto-resolves every *other* pending report on that same target (since whatever they were flagging is now already handled). Without the auto-resolve, a popular piece of bad content reported many times would leave a pile of stale "pending" reports in the queue even after it's been dealt with, burying genuinely new reports under duplicates. **"Dismiss" stays separate and narrow** - it closes only the one report being reviewed (marked `dismissed`, not `resolved`) and never touches the content or any other report on the same target, since deciding one report is meritless says nothing about whether other reporters had a different, valid concern.
- **Deactivating a user (3.4.1) cascades to hide all their content.** Unlike hiding a single recipe/comment (a narrow, targeted action), deactivating an account hides everything that user has ever posted. Done at the application level (loop through their recipes/comments and set `hidden_at`), not a database trigger - matches how every other piece of logic in this app already works; nothing here uses stored procedures/triggers.
- **Deactivating a user also ends their active sessions immediately**, the same mechanism already built for the password-change fix (delete every `sessions` row for that `user_id`) - they're logged out right away rather than continuing to use the app until their session naturally expires.
- **Multiple reports per person per target are allowed, no dedupe constraint.** A `content_reports` row is never deduplicated by (reporter, target) - accepted as a minor, low-stakes potential for abuse (one user spamming reports on the same thing) in exchange for not needing to figure out dedupe semantics now. Revisit if it actually becomes noisy in practice.
- **Every admin action is logged** (`admin_actions`: who, what kind of action, which target, optionally which report prompted it) - cheap to add now, would be hard to retrofit later if "who removed this and when" ever needs answering.

### Resolved (all "still to decide" items from above)

- **Admin UI: a single `/admin` page**, not a multi-page section - a pending-reports queue (hide/dismiss per report) and a flat user list (deactivate/reactivate per row). Kept to one page since the feature set is small enough that tabs/sub-pages would be more structure than the content needs.
- **Report entry points: a plain button next to each comment** (shown only on other users' comments, not your own) **and a "Report this recipe" button** on the recipe detail page itself, both using a simple `window.prompt()` for the reason rather than a dedicated modal - consistent with this app's existing lightweight pattern for infrequent, low-complexity interactions (the AI generator's unsaved-changes warning uses the same `window.confirm()` approach).
- **Rate limiting on reports: 50 per 2 hours per account**, the same `rate_limit_attempts` table and pattern as comments/favorites/ratings, just a lower number than their 200/2hr - reports are meant to be a deliberate, occasional action, not a routine one.

## Backlog (Not Yet Scheduled)

Security/auth hardening and maintenance identified during development, deliberately deferred rather than built now. Not tied to a specific week - pull into a week's scope whenever there's room.

- [ ] Password reset ("forgot password") flow, so a user who forgets their password isn't permanently locked out.
- [ ] Email verification at signup, so accounts can't be created with an email address the signer-upper doesn't own.
- [ ] Automated profanity/content filtering on user-submitted recipes and comments. The AI generator's own output already goes through moderation before it's saved (see the self-review hardening note under Benchmark 1); user-submitted recipe text and comments currently have no automated check at all, only whatever admin moderation tooling eventually exists.
- [ ] Expired session cleanup (e.g. delete a user's own expired session rows on their next login, and/or a scheduled `pg_cron` job) - the sessions table currently grows forever since nothing ever deletes expired rows. Not urgent at the current ~1000-user scale (rough math puts it at tens of MB/year even under active use), but worth doing before it's a real storage concern.
- [ ] Re-run the full test suite once Spoonacular's daily quota resets and confirm it's still clean. A run on 2026-10-14 hit one failure (`GET /api/recipes/search` returning 502) that traced directly to the free tier's daily quota being exhausted (confirmed via a direct 402 response from Spoonacular), not a code bug - two full runs immediately before that were clean. Worth double-checking since the bulk rating-backfill feature draws down the daily quota faster than plain search did.
