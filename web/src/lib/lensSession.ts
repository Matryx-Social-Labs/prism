const LENS_SESSION = "prism.lensSession";
let lensSessionFallback: string | null = null;

/** This browser session's anonymous id for the lens meter (common/quota.py): a
 *  few lens reads a session without an account. sessionStorage, so it ends with
 *  the session; a fresh id is no fresh allowance past the server's per-address
 *  ceiling. Where storage is refused, one id for the life of the page. */
export function lensSession(): string {
  try {
    let id = sessionStorage.getItem(LENS_SESSION);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(LENS_SESSION, id);
    }
    return id;
  } catch {
    lensSessionFallback ??= crypto.randomUUID();
    return lensSessionFallback;
  }
}
