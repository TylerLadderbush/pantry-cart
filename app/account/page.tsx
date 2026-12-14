import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { listFavorites } from "@/lib/favorites";
import { listMyRecipes } from "@/lib/user-recipes";
import AppHeader from "@/app/_components/app-header";
import AccountTabs from "@/app/account/account-tabs";

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [favorites, myRecipes] = await Promise.all([
    listFavorites(user.id),
    listMyRecipes(user.id),
  ]);

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />
      <AccountTabs user={user} favorites={favorites} myRecipes={myRecipes} />
    </main>
  );
}
