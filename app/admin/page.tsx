import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/dal";
import { isAdmin, listUsers } from "@/lib/admins";
import { listPendingReports } from "@/lib/content-reports";
import AppHeader from "@/app/_components/app-header";
import AdminDashboard from "@/app/admin/admin-dashboard";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Same 404-not-403 reasoning as the admin API routes - a non-admin
  // hitting this page shouldn't learn that admin tooling exists at all.
  if (!(await isAdmin(user.id))) {
    notFound();
  }

  const [reports, users] = await Promise.all([listPendingReports(), listUsers()]);

  return (
    <main className="min-h-screen bg-green-100 text-gray-900">
      <AppHeader />
      <article className="mx-auto max-w-5xl px-8 py-10">
        <AdminDashboard initialReports={reports} initialUsers={users} currentUserId={user.id} />
      </article>
    </main>
  );
}
