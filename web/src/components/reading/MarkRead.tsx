"use client";

import { useEffect } from "react";

import { recordRead } from "@/lib/readmarks";

/** Marks the story read for a signed-in reader who consented (T-035); renders nothing.
 *  The story page is cached for every reader, so the mark is made here, in the browser. */
export function MarkRead({ storyId }: { storyId: string }) {
  useEffect(() => {
    void recordRead(storyId);
  }, [storyId]);
  return null;
}
