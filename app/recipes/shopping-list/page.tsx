import { redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/session";
import AppHeader from "@/app/_components/app-header";
import RecipeGeneratorForm from "@/app/_components/recipe-generator-form";

export default async function ShoppingListPage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />

      <article className="mx-auto max-w-7xl px-8 py-10">
        <RecipeGeneratorForm heading="Generate a Shopping List" requireIngredients={true} />
      </article>
    </main>
  );
}
