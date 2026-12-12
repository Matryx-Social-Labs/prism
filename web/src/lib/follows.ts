// What a reader follows lives on the server (T-035). Signed out, the API keys a
// browser's follows to its HttpOnly `prism_reader` cookie; this moves
// them into the account, once. A failure never blocks sign-in: it is reported and
// the device's follows stay where they were (the API refuses a merge whole).

import { api } from "@/lib/api";
import { reportError } from "@/lib/reportError";

// Not called automatically on sign-in: a sign-in link opened in a browser that did not ask
// for it must not move that browser's follows into another account. The follow UI (T-050)
// calls this after the reader confirms.
export async function mergeDeviceFollows(): Promise<void> {
  try {
    const { response } = await api.POST("/api/v1/me/follows/merge", { credentials: "include" });
    if (!response.ok) reportError(new Error(`follows merge ${response.status}`));
  } catch (e) {
    reportError(e);
  }
}
