// Shared between the server route (validation) and the client form
// (maxLength attribute + early error message) - deliberately not
// "server-only", unlike lib/recipe-generation.ts and
// lib/recipe-generation-limit.ts (the daily-cap one), since the client form
// needs this value too.

// Caps how much free text either generator input box can carry - mainly to
// bound the size of a prompt-injection attempt, not because a legitimate
// ingredients/direction list is ever remotely this long.
export const MAX_GENERATION_INPUT_LENGTH = 300;
