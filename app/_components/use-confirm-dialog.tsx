"use client";

import { useCallback, useRef, useState } from "react";
import Modal from "@/app/_components/modal";

type ConfirmState = {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
};

// In-app replacement for window.confirm(message): Promise<boolean> instead
// of a blocking synchronous call, since a custom popup can't freeze the
// main thread the way the native dialog does - every call site awaits the
// returned promise instead of reading a return value immediately.
export function useConfirmDialog() {
  const [state, setState] = useState<ConfirmState | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback(
    (message: string, options?: { confirmLabel?: string; cancelLabel?: string }) => {
      return new Promise<boolean>((resolve) => {
        resolveRef.current = resolve;
        setState({
          message,
          confirmLabel: options?.confirmLabel ?? "Leave",
          cancelLabel: options?.cancelLabel ?? "Cancel",
        });
      });
    },
    []
  );

  function respond(value: boolean) {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setState(null);
  }

  const dialog = (
    <Modal open={state !== null} onDismiss={() => respond(false)} labelledBy="confirm-dialog-message">
      {state && (
        <div className="flex flex-col gap-4">
          <p id="confirm-dialog-message" className="text-sm text-gray-700">
            {state.message}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => respond(false)}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              {state.cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => respond(true)}
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
            >
              {state.confirmLabel}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );

  return { confirm, dialog };
}
