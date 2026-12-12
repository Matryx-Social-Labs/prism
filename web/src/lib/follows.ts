// What a reader follows lives on the server (T-035). Signed out, the API keys a
// browser's follows to its HttpOnly `prism_reader` cookie; after sign-in this moves
// them into the account, once. A failure never blocks sign-in: it is reported and
// the device's follows stay where they were (the API refuses a merge whole).

import { api } from "@/lib/api";
import { reportError } from "@/lib/reportError";

export async function mergeDeviceFollows(): Promise<void> {
  try {
    const { response } = await api.POST("/api/v1/me/follows/merge", { credentials: "include" });
    if (!response.ok) reportError(new Error(`follows merge ${response.status}`));
  } catch (e) {
    reportError(e);
  }
}
