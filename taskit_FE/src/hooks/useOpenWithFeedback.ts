"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Opening a page from a card can take a moment (loading its code and data). This navigates inside
 * a transition, so `isOpening` stays true until the new page is ready and the clicked card can say
 * it is working. Used by the project, whiteboard and flow diagram cards.
 */
export function useOpenWithFeedback() {
  const router = useRouter();
  const [isOpening, startTransition] = useTransition();
  const [openingId, setOpeningId] = useState<number | null>(null);

  function open(id: number, href: string) {
    if (isOpening) return; // ignore extra clicks while something is opening
    setOpeningId(id);
    startTransition(() => router.push(href));
  }

  return {
    open,
    /** Start loading the page early, e.g. on hover (has effect in production builds). */
    prefetch: (href: string) => router.prefetch(href),
    /** "opening": this card was clicked; "waiting": another card is opening; null: idle. */
    stateOf: (id: number): "opening" | "waiting" | null =>
      !isOpening ? null : openingId === id ? "opening" : "waiting",
  };
}
