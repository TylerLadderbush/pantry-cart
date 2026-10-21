"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

type IngredientRow = {
  name: string;
  amount: string;
};

const EMPTY_INGREDIENT: IngredientRow = { name: "", amount: "" };

// Mirrors the layout of app/recipes/[recipeId]/page.tsx field-for-field
// (same header shape, same card sections) so creating a recipe and viewing
// one feel like the same page - just editable vs. read-only.
export default function CreateRecipeForm({
  authorDisplayName,
}: {
  authorDisplayName: string;
}) {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [instructions, setInstructions] = useState("");
  const [readyInMinutes, setReadyInMinutes] = useState("");
  const [servings, setServings] = useState("");
  const [preparationMinutes, setPreparationMinutes] = useState("");
  const [cookingMinutes, setCookingMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [proteinGrams, setProteinGrams] = useState("");
  const [fatGrams, setFatGrams] = useState("");
  const [carbsGrams, setCarbsGrams] = useState("");
  const [ingredients, setIngredients] = useState<IngredientRow[]>([{ ...EMPTY_INGREDIENT }]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function updateIngredient(index: number, field: keyof IngredientRow, value: string) {
    setIngredients((current) => {
      const next = current.map((ingredient, i) =>
        i === index ? { ...ingredient, [field]: value } : ingredient
      );

      // Typing into what's currently the last (empty) row conjures up a
      // fresh empty one after it, so there's always a next box ready
      // without needing "+ Add ingredient" - only fires once per row,
      // since the edited row is no longer the last one right after.
      const isLastRow = index === current.length - 1;
      const rowNowHasContent = next[index].name.trim() !== "" || next[index].amount.trim() !== "";
      if (isLastRow && rowNowHasContent) {
        next.push({ ...EMPTY_INGREDIENT });
      }

      return next;
    });
  }

  function addIngredientRow() {
    setIngredients((current) => [...current, { ...EMPTY_INGREDIENT }]);
  }

  function removeIngredientRow(index: number) {
    setIngredients((current) => current.filter((_, i) => i !== index));
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      setImagePreview(null);
      return;
    }
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setPending(true);

    const formData = new FormData();
    formData.set("title", title);
    formData.set("summary", summary);
    formData.set("instructions", instructions);
    formData.set("readyInMinutes", readyInMinutes);
    if (servings) formData.set("servings", servings);
    if (preparationMinutes) formData.set("preparationMinutes", preparationMinutes);
    if (cookingMinutes) formData.set("cookingMinutes", cookingMinutes);
    if (calories) formData.set("calories", calories);
    if (proteinGrams) formData.set("proteinGrams", proteinGrams);
    if (fatGrams) formData.set("fatGrams", fatGrams);
    if (carbsGrams) formData.set("carbsGrams", carbsGrams);
    formData.set(
      "ingredients",
      JSON.stringify(ingredients.filter((ingredient) => ingredient.name.trim().length > 0))
    );

    const file = fileInputRef.current?.files?.[0];
    if (file) formData.set("image", file);

    const res = await fetch("/api/recipes", { method: "POST", body: formData });
    const body = await res.json().catch(() => null);
    setPending(false);

    if (!res.ok) {
      if (body?.errors) {
        setFieldErrors(body.errors);
      } else {
        setFormError(body?.message ?? "Something went wrong. Please try again.");
      }
      return;
    }

    router.push(`/recipes/${body.recipeId}`);
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="relative mb-1 flex flex-col items-center gap-4 text-center sm:block sm:min-h-56">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="block h-56 w-56 shrink-0 overflow-hidden rounded-lg border object-cover sm:absolute sm:left-0 sm:top-0"
        >
          {imagePreview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not worth Next's image pipeline
            <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-gray-100 text-sm text-gray-500">
              + Add Image
            </span>
          )}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleImageChange}
          className="hidden"
        />

        <div className="mx-auto max-w-2xl">
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Recipe name"
            className="w-full border-b border-dashed border-gray-300 bg-transparent text-center text-3xl font-bold text-gray-900 placeholder:text-gray-300 focus:border-green-700 focus:outline-none"
          />
          {fieldErrors.title && <p className="mt-1 text-sm text-red-600">{fieldErrors.title}</p>}
          <p className="mt-1 text-sm text-gray-500">By {authorDisplayName}</p>

          <div className="mt-4 grid grid-cols-2 gap-4 text-center text-sm sm:grid-cols-4">
            <div>
              <label htmlFor="servings" className="block text-gray-500">
                Servings
              </label>
              <input
                id="servings"
                type="number"
                min={1}
                value={servings}
                onChange={(event) => setServings(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="readyInMinutes" className="block text-gray-500">
                Ready in (min) *
              </label>
              <input
                id="readyInMinutes"
                type="number"
                min={1}
                value={readyInMinutes}
                onChange={(event) => setReadyInMinutes(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="preparationMinutes" className="block text-gray-500">
                Prep time (min)
              </label>
              <input
                id="preparationMinutes"
                type="number"
                min={0}
                value={preparationMinutes}
                onChange={(event) => setPreparationMinutes(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cookingMinutes" className="block text-gray-500">
                Cook time (min)
              </label>
              <input
                id="cookingMinutes"
                type="number"
                min={0}
                value={cookingMinutes}
                onChange={(event) => setCookingMinutes(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="calories" className="block text-gray-500">
                Calories
              </label>
              <input
                id="calories"
                type="number"
                min={0}
                value={calories}
                onChange={(event) => setCalories(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="proteinGrams" className="block text-gray-500">
                Protein (g)
              </label>
              <input
                id="proteinGrams"
                type="number"
                min={0}
                value={proteinGrams}
                onChange={(event) => setProteinGrams(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="fatGrams" className="block text-gray-500">
                Fat (g)
              </label>
              <input
                id="fatGrams"
                type="number"
                min={0}
                value={fatGrams}
                onChange={(event) => setFatGrams(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="carbsGrams" className="block text-gray-500">
                Carbs (g)
              </label>
              <input
                id="carbsGrams"
                type="number"
                min={0}
                value={carbsGrams}
                onChange={(event) => setCarbsGrams(event.target.value)}
                className="w-full border-b border-gray-300 bg-transparent text-center font-medium focus:border-green-700 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
      <div className="mb-6 flex flex-col items-center gap-1 text-center sm:items-start">
        {fieldErrors.image && <p className="text-sm text-red-600">{fieldErrors.image}</p>}
        {fieldErrors.readyInMinutes && (
          <p className="text-sm text-red-600">{fieldErrors.readyInMinutes}</p>
        )}
      </div>

      <section className="mb-6 rounded-lg border bg-white p-4">
        <h2 className="mb-2 text-lg font-semibold">Description *</h2>
        <textarea
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          rows={3}
          placeholder="A short description of this recipe..."
          className="w-full rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
        />
        {fieldErrors.summary && <p className="mt-1 text-sm text-red-600">{fieldErrors.summary}</p>}
      </section>

      <section className="mb-6 rounded-lg border bg-white p-4">
        <h2 className="mb-2 text-lg font-semibold">Ingredients *</h2>
        <div className="flex flex-col gap-2">
          {ingredients.map((ingredient, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="text"
                placeholder="Ingredient (e.g. flour)"
                value={ingredient.name}
                onChange={(event) => updateIngredient(index, "name", event.target.value)}
                className="flex-1 rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
              />
              <input
                type="text"
                placeholder="Amount (e.g. 2 cups, sifted)"
                value={ingredient.amount}
                onChange={(event) => updateIngredient(index, "amount", event.target.value)}
                className="flex-1 rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
              />
              {ingredients.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeIngredientRow(index)}
                  aria-label="Remove ingredient"
                  className="rounded border px-3 text-red-600 hover:bg-red-50"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addIngredientRow}
          className="mt-2 self-start rounded border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          + Add ingredient
        </button>
        {fieldErrors.ingredients && (
          <p className="mt-1 text-sm text-red-600">{fieldErrors.ingredients}</p>
        )}
      </section>

      <section className="mb-6 rounded-lg border bg-white p-4">
        <h2 className="mb-2 text-lg font-semibold">Instructions *</h2>
        <textarea
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          rows={6}
          placeholder={"One step per line, e.g.:\nPreheat the oven to 350°F.\nMix the dry ingredients together."}
          className="w-full rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
        />
        {fieldErrors.instructions && (
          <p className="mt-1 text-sm text-red-600">{fieldErrors.instructions}</p>
        )}
      </section>

      {formError && <p className="mb-4 text-sm text-red-600">{formError}</p>}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-green-700 px-6 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-50"
      >
        {pending ? "Creating..." : "Create Recipe"}
      </button>
    </form>
  );
}
