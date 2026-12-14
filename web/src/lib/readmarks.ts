// A read mark for a signed-in reader (T-035). The API keeps it only with the reader's
// consent (403 until given, asked by T-050), so a 403 is expected and silent, as is a 401.

import { api } from "@/lib/api";
import { reportError } from "@/lib/reportError";
import { loadSession } from "@/lib/session";

export async function recordRead(storyId: string): Promise<void> {
  if (!storyId || !loadSession()) return;
  try {
    const { response } = await api.POST("/api/v1/me/reads", { credentials: "include", body: { story: storyId } });
    if (!response.ok && response.status !== 401 && response.status !== 403) reportError(new Error(`read mark ${response.status}`));
  } catch (e) {
    reportError(e);
  }
}
