"use client";

import { createContext, useContext } from "react";

// Entry points may prepare a draft. Only the composer can submit it.
export type AskVia = "bar" | "foot" | "thumb" | "selection" | "quote" | "entity" | "chip";
export interface AskOpen {
  prefill?: string;
  via: AskVia;
}

export const AskContext = createContext<((o: AskOpen) => void) | null>(null);

/** The opener, or null where no Ask panel is mounted (the landing, the explainer). */
export function useAsk(): ((o: AskOpen) => void) | null {
  return useContext(AskContext);
}

export type Draft = { text: string; previous?: string; passage?: string; via: AskVia };

export function questionOf({ text, passage }: Draft) {
  return [passage, text.trim()].filter(Boolean).join(" ").trim();
}

export const emptyDraft: Draft = { text: "", via: "foot" };

export function clearPassage({ text, previous }: Draft): Draft {
  return { text, previous, via: "foot" };
}

export function suggest(draft: Draft, text: string): Draft {
  return { ...draft, text, via: "chip", previous: draft.previous ?? (draft.text.trim() ? draft.text : undefined) };
}
