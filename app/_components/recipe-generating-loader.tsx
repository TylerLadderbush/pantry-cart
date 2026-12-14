"use client";

import { useEffect, useState } from "react";

const MESSAGES = [
  "Chopping ingredients...",
  "Simmering flavors...",
  "Seasoning to taste...",
  "Plating it up...",
];

const MESSAGE_INTERVAL_MS = 1800;

// A bit of personality in place of a bare spinner while a generation
// request is in flight (typically a handful of seconds) - three bouncing
// food emoji plus cycling status text, built entirely from CSS/emoji so
// there's no image asset to host or license.
export default function RecipeGeneratingLoader() {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setMessageIndex((index) => (index + 1) % MESSAGES.length);
    }, MESSAGE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      role="status"
      aria-label="Generating recipe"
      className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-white p-10"
    >
      <div className="flex gap-3 text-4xl" aria-hidden="true">
        <span className="inline-block animate-bounce [animation-delay:-0.3s]">🥘</span>
        <span className="inline-block animate-bounce [animation-delay:-0.15s]">🍳</span>
        <span className="inline-block animate-bounce">🍲</span>
      </div>
      <p className="text-sm font-medium text-gray-600">{MESSAGES[messageIndex]}</p>
    </div>
  );
}
