import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import AppHeader from "@/app/_components/app-header";
import CreateRecipeForm from "@/app/recipes/new/create-recipe-form";

export default async function NewRecipePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />

      <article className="mx-auto max-w-7xl px-8 py-10">
        <CreateRecipeForm authorDisplayName={user.display_name} />
      </article>
    </main>
  );
}
