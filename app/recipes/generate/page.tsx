import { redirect } from "next/navigation";
import { verifySession } from "@/lib/auth/session";
import AppHeader from "@/app/_components/app-header";
import RecipeDiscoveryForm from "@/app/_components/recipe-discovery-form";

export default async function GenerateRecipePage() {
  const session = await verifySession();
  if (!session) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />

      <article className="mx-auto max-w-7xl px-8 py-10">
        <RecipeDiscoveryForm heading="Generate a Recipe" />
      </article>
    </main>
  );
}
