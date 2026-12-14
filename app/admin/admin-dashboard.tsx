"use client";

import { useState } from "react";
import Link from "next/link";

type PendingReport = {
  reportId: string;
  reason: string;
  createdAt: string;
  reporterDisplayName: string;
  target:
    | { type: "recipe"; recipeId: string; title: string }
    | {
        type: "comment";
        commentId: string;
        recipeId: string;
        recipeTitle: string;
        body: string;
        authorUserId: string;
        authorDisplayName: string;
        authorDeactivatedAt: string | null;
      };
};

type AdminUserRow = {
  id: string;
  username: string;
  displayName: string;
  email: string;
  deactivatedAt: string | null;
  createdAt: string;
};

export default function AdminDashboard({
  initialReports,
  initialUsers,
  currentUserId,
}: {
  initialReports: PendingReport[];
  initialUsers: AdminUserRow[];
  currentUserId: string;
}) {
  const [reports, setReports] = useState(initialReports);
  const [users, setUsers] = useState(initialUsers);
  const [userQuery, setUserQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  const visibleUsers = users.filter((u) => {
    const query = userQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      u.username.toLowerCase().includes(query) ||
      u.displayName.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query)
    );
  });

  async function handleHide(report: PendingReport) {
    setError(null);
    setPendingAction(report.reportId);
    const res = await fetch(`/api/admin/reports/${report.reportId}/hide`, {
      method: "POST",
    }).catch(() => null);
    setPendingAction(null);

    if (!res || !res.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.message ?? "Could not hide this content.");
      return;
    }

    // Hiding resolves every other pending report on the same target too,
    // not just this one - drop all of them from the list, not just the
    // one that was clicked.
    setReports((current) =>
      current.filter((r) => {
        if (report.target.type === "recipe" && r.target.type === "recipe") {
          return r.target.recipeId !== report.target.recipeId;
        }
        if (report.target.type === "comment" && r.target.type === "comment") {
          return r.target.commentId !== report.target.commentId;
        }
        return true;
      })
    );
  }

  async function handleDismiss(reportId: string) {
    setError(null);
    setPendingAction(reportId);
    const res = await fetch(`/api/admin/reports/${reportId}/dismiss`, { method: "POST" }).catch(
      () => null
    );
    setPendingAction(null);

    if (!res || !res.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.message ?? "Could not dismiss this report.");
      return;
    }

    setReports((current) => current.filter((r) => r.reportId !== reportId));
  }

  async function handleToggleUser(targetUser: AdminUserRow) {
    setError(null);
    setPendingAction(targetUser.id);
    const action = targetUser.deactivatedAt ? "reactivate" : "deactivate";
    const res = await fetch(`/api/admin/users/${targetUser.id}/${action}`, {
      method: "POST",
    }).catch(() => null);
    const body = await res?.json().catch(() => null);
    setPendingAction(null);

    if (!res || !res.ok) {
      setError(body?.message ?? `Could not ${action} this user.`);
      return;
    }

    setUsers((current) =>
      current.map((u) =>
        u.id === targetUser.id
          ? { ...u, deactivatedAt: targetUser.deactivatedAt ? null : new Date().toISOString() }
          : u
      )
    );
  }

  // One-directional shortcut from a comment report, as opposed to
  // handleToggleUser above (which flips either way from the Users table) -
  // suspending the commenter is almost always what reviewing an abusive
  // comment calls for, so it's surfaced right on the report instead of
  // making the admin go search for that user separately. Updates both the
  // Users table (if that user happens to be loaded there) and every other
  // pending comment report from the same author, so the UI doesn't show
  // stale "suspend" buttons for someone already suspended a moment ago.
  async function handleSuspendUser(userId: string) {
    setError(null);
    setPendingAction(userId);
    const res = await fetch(`/api/admin/users/${userId}/deactivate`, { method: "POST" }).catch(
      () => null
    );
    const body = await res?.json().catch(() => null);
    setPendingAction(null);

    if (!res || !res.ok) {
      setError(body?.message ?? "Could not suspend this user.");
      return;
    }

    const deactivatedAt = new Date().toISOString();
    setUsers((current) => current.map((u) => (u.id === userId ? { ...u, deactivatedAt } : u)));
    setReports((current) =>
      current.map((r) =>
        r.target.type === "comment" && r.target.authorUserId === userId
          ? { ...r, target: { ...r.target, authorDeactivatedAt: deactivatedAt } }
          : r
      )
    );
  }

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-3xl font-bold">Admin</h1>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Pending Reports</h2>
        {reports.length === 0 && (
          <p className="text-sm text-gray-500">No pending reports.</p>
        )}
        <div className="flex flex-col gap-3">
          {reports.map((report) => {
            // Narrowed into a local const - accessing report.target.type
            // directly inside the JSX below loses its narrowing once
            // captured by a nested closure (the suspend button's onClick).
            const commentTarget = report.target.type === "comment" ? report.target : null;
            return (
              <div key={report.reportId} className="rounded-lg border bg-white p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      {report.target.type === "recipe" ? "Recipe" : "Comment"} - reported by{" "}
                      {report.reporterDisplayName}
                    </p>
                    {report.target.type === "recipe" ? (
                      <p className="mt-1 font-medium text-gray-900">
                        <Link
                          href={`/recipes/${report.target.recipeId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline hover:text-green-700"
                        >
                          {report.target.title}
                        </Link>
                      </p>
                    ) : (
                      <>
                        <p className="mt-1 text-sm text-gray-500">
                          On recipe:{" "}
                          <Link
                            href={`/recipes/${report.target.recipeId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline hover:text-green-700"
                          >
                            {report.target.recipeTitle}
                          </Link>
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                          Posted by {report.target.authorDisplayName}
                          {report.target.authorDeactivatedAt && (
                            <span className="ml-1 text-red-600">(suspended)</span>
                          )}
                        </p>
                        <p className="mt-1 font-medium text-gray-900">
                          &quot;{report.target.body}&quot;
                        </p>
                      </>
                    )}
                    <p className="mt-2 text-sm text-gray-700">Reason: {report.reason}</p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => handleHide(report)}
                      disabled={pendingAction === report.reportId}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                    >
                      Hide
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismiss(report.reportId)}
                      disabled={pendingAction === report.reportId}
                      className="rounded-lg border px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Dismiss
                    </button>
                    {commentTarget &&
                      commentTarget.authorUserId !== currentUserId &&
                      !commentTarget.authorDeactivatedAt && (
                        <button
                          type="button"
                          onClick={() => handleSuspendUser(commentTarget.authorUserId)}
                          disabled={pendingAction === commentTarget.authorUserId}
                          className="rounded-lg border border-red-600 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          Suspend user
                        </button>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Users</h2>
        <input
          type="text"
          value={userQuery}
          onChange={(event) => setUserQuery(event.target.value)}
          placeholder="Search by username, display name, or email..."
          className="w-full max-w-sm rounded border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
        />
        {visibleUsers.length === 0 && (
          <p className="text-sm text-gray-500">No users match &quot;{userQuery}&quot;.</p>
        )}
        <div className="overflow-hidden rounded-lg border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase text-gray-500">
              <tr>
                <th className="px-4 py-2">Username</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {visibleUsers.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="px-4 py-2">{u.username}</td>
                  <td className="px-4 py-2">{u.email}</td>
                  <td className="px-4 py-2">
                    {u.deactivatedAt ? (
                      <span className="text-red-600">Deactivated</span>
                    ) : (
                      <span className="text-green-700">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {u.id === currentUserId ? (
                      <span className="text-xs text-gray-400">(you)</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleUser(u)}
                        disabled={pendingAction === u.id}
                        className="rounded-lg border px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                      >
                        {u.deactivatedAt ? "Reactivate" : "Deactivate"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
