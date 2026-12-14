import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type GeneratedIngredient = {
  name: string;
  amount: string;
  onHand: boolean;
};

export type GeneratedRecipe = {
  title: string;
  searchTerm: string;
  dishCategory: string;
  tags: string[];
  summary: string;
  instructions: string[];
  readyInMinutes: number;
  servings: number | null;
  preparationMinutes: number | null;
  cookingMinutes: number | null;
  calories: number | null;
  proteinGrams: number | null;
  fatGrams: number | null;
  carbsGrams: number | null;
  ingredients: GeneratedIngredient[];
};

type GeneratePayload = {
  haveIngredients: string;
  direction: string;
  maxCalories: string | null;
};

// Shared between the two generator forms (discovery-by-cuisine and the
// ingredients-driven shopping list) - both call the same two endpoints and
// need the exact same preview/save/unsaved-changes-guard behavior, only the
// input fields that produce the request body differ per form.
export function useRecipePreview() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ recipe: GeneratedRecipe; imageUrl: string } | null>(
    null
  );
  const hasUnsavedPreview = useRef(false);
  useEffect(() => {
    hasUnsavedPreview.current = preview !== null;
  }, [preview]);

  // Covers closing the tab, typing a new URL, refreshing, and back/forward -
  // real browser-level navigation.
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (hasUnsavedPreview.current) {
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  // Separately covers clicking an in-app link (e.g. the header's Home/
  // Account links) - client-side route changes don't fire beforeunload,
  // and Next.js App Router has no built-in "confirm before navigating"
  // hook, so this intercepts the click itself. A capture-phase listener on
  // document runs before Next's own Link click handler (which is attached
  // during the bubble phase), so calling preventDefault/stopPropagation
  // here reliably blocks the navigation before Next ever sees the click.
  // Regenerating/saving are unaffected since those are button clicks, not
  // anchor clicks.
  useEffect(() => {
    function handleLinkClick(event: MouseEvent) {
      if (!hasUnsavedPreview.current) return;

      const anchor = (event.target as HTMLElement)?.closest("a");
      if (!anchor || anchor.pathname === window.location.pathname) return;

      const confirmed = window.confirm(
        "You'll lose this generated recipe if you leave without saving it. Leave anyway?"
      );
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    document.addEventListener("click", handleLinkClick, true);
    return () => document.removeEventListener("click", handleLinkClick, true);
  }, []);

  async function generate(payload: GeneratePayload): Promise<boolean> {
    setError(null);
    setPending(true);
    const res = await fetch("/api/recipes/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setPending(false);

    if (!res || !res.ok) {
      setError(body?.message ?? "Something went wrong. Please try again.");
      return false;
    }

    setPreview({ recipe: body.recipe, imageUrl: body.imageUrl });
    return true;
  }

  async function save() {
    if (!preview) return;
    setSaving(true);
    setError(null);

    const res = await fetch("/api/recipes/generate/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipe: preview.recipe, imageUrl: preview.imageUrl }),
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setSaving(false);

    if (!res || !res.ok) {
      setError(body?.message ?? "Could not save this recipe. Please try again.");
      return;
    }

    hasUnsavedPreview.current = false;
    router.push(`/recipes/${body.recipeId}`);
  }

  return { pending, saving, error, setError, preview, generate, save };
}
