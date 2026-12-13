import "server-only";

const OPENAI_MODERATION_URL = "https://api.openai.com/v1/moderations";
// Free endpoint (confirmed via OpenAI's own docs) - current recommended
// moderation model.
const MODERATION_MODEL = "omni-moderation-latest";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  throw new Error("OPENAI_API_KEY environment variable is not set.");
}

// Checks generated text before it's saved to the public, searchable
// recipes table - catches inappropriate content regardless of whether it
// came from a successful prompt injection or the model simply going off
// script, since the generation schema only enforces structure (right
// types, numbers in range), never content.
export async function isTextFlagged(text: string): Promise<boolean> {
  const res = await fetch(OPENAI_MODERATION_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: MODERATION_MODEL, input: text }),
  });

  if (!res.ok) {
    // Fails open rather than blocking every save during a transient
    // moderation-endpoint outage - same reasoning as the image-sourcing
    // step falling back to a placeholder rather than failing the whole
    // generation. Logged so a real pattern of failures is still visible.
    console.error("Moderation request failed with status", res.status);
    return false;
  }

  const data = await res.json();
  return Boolean(data?.results?.[0]?.flagged);
}
