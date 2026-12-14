"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import Modal from "@/app/_components/modal";

type PromptState = {
  message: string;
  submitLabel: string;
};

// In-app replacement for window.prompt(message): Promise<string | null>
// instead of a blocking synchronous call - resolves to the typed text on
// submit, or null on Cancel/Escape/backdrop click, matching window.prompt's
// own null-on-cancel contract so call sites barely change.
export function usePromptDialog() {
  const [state, setState] = useState<PromptState | null>(null);
  const [value, setValue] = useState("");
  const resolveRef = useRef<((value: string | null) => void) | null>(null);

  const promptForText = useCallback(
    (message: string, options?: { submitLabel?: string }) => {
      return new Promise<string | null>((resolve) => {
        resolveRef.current = resolve;
        setValue("");
        setState({ message, submitLabel: options?.submitLabel ?? "Submit" });
      });
    },
    []
  );

  function respond(result: string | null) {
    resolveRef.current?.(result);
    resolveRef.current = null;
    setState(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    respond(value);
  }

  const dialog = (
    <Modal open={state !== null} onDismiss={() => respond(null)} labelledBy="prompt-dialog-message">
      {state && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <p id="prompt-dialog-message" className="text-sm font-medium text-gray-700">
            {state.message}
          </p>
          <textarea
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            rows={3}
            className="rounded border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-700"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => respond(null)}
              className="rounded-lg border px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
            >
              {state.submitLabel}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );

  return { promptForText, dialog };
}
