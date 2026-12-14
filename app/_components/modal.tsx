"use client";

import { useEffect, type ReactNode } from "react";

// Bare presentational overlay + dialog box - the two hooks below
// (use-confirm-dialog, use-prompt-dialog) build the actual replacements
// for window.confirm/window.prompt on top of this, each owning their own
// open/closed state and promise plumbing.
export default function Modal({
  open,
  onDismiss,
  labelledBy,
  children,
}: {
  open: boolean;
  // Called on Escape or a backdrop click - treated the same as a Cancel.
  onDismiss: () => void;
  labelledBy: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onDismiss();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-sm rounded-lg border bg-white p-5 shadow-lg"
      >
        {children}
      </div>
    </div>
  );
}
