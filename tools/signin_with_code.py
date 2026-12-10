"""Sign in with the emailed 6-digit code as the phone app would, against a LOCAL API (T-034 "Done when").

    uv run python tools/signin_with_code.py --api http://127.0.0.1:8000 --email you@example.com --log .context/api.log

Asks for a sign-in email, reads the code from the API's console-email log line (the
API run as `uvicorn … 2>&1 | tee <log>` with the console email sender; no --log: type
the code in), signs in as a native client (a device, no Origin), lists the devices,
revokes its own session and confirms the token is then refused. Stdlib only; the API
has no back door for this: the code comes from the email the API wrote to its log.
Exits non-zero with the failed step's name.
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

CODE = re.compile(r"Code: (\d{6})")
LOG_WAIT_S = 10


def call(api: str, method: str, path: str, body: dict | None = None, token: str | None = None):
    """(status, parsed JSON or text). urllib sends no Origin or Sec-Fetch-Site: a native caller."""
    headers = {"Content-Type": "application/json"} | ({"Authorization": f"Bearer {token}"} if token else {})
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(api.rstrip("/") + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            raw = r.read()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="replace")[:300]
    except urllib.error.URLError as e:
        sys.exit(f"cannot reach the API at {api}: {e.reason}")


def expect(step: str, got: tuple, status: int):
    if got[0] != status:
        sys.exit(f"FAILED {step}: expected {status}, got {got[0]}: {got[1]}")
    print(f"ok   {step} ({status})")
    return got[1]


def code_from_log(log: str, email: str, offset: int) -> str:
    """The code in the last console email to `email` written after `offset`."""
    deadline = time.monotonic() + LOG_WAIT_S
    while time.monotonic() < deadline:
        with open(log, encoding="utf-8", errors="replace") as fh:
            fh.seek(offset)
            lines = [ln for ln in fh if "email_console" in ln and email in ln and CODE.search(ln)]
        if lines:
            return CODE.findall(lines[-1])[-1]
        time.sleep(0.5)
    sys.exit(f"FAILED read code: no sign-in email to {email} in {log} after the request "
             "(the 30 s cooldown or the hourly send cap answers silently; is the console email sender on?)")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--api", default="http://127.0.0.1:8000")
    ap.add_argument("--email", required=True)
    ap.add_argument("--log", help="the API's log (stdout through tee); absent: type the code")
    args = ap.parse_args()

    offset = os.path.getsize(args.log) if args.log else 0
    expect("request code", call(args.api, "POST", "/api/v1/auth/request", {"email": args.email}), 200)
    code = code_from_log(args.log, args.email, offset) if args.log else input("code from the email: ").strip()
    print(f"ok   read code {code[:2]}****")

    device = {"id": f"signin-script-{os.getpid()}", "platform": "ios", "app_version": "0.0.0"}
    session = expect("verify code (native)", call(args.api, "POST", "/api/v1/auth/verify-code",
                                                  {"email": args.email, "code": code, "device": device}), 200)
    token = session.get("token") if isinstance(session, dict) else None
    if not token:
        sys.exit(f"FAILED verify code: a native sign-in returned no token: {session}")

    sessions = expect("list devices", call(args.api, "GET", "/api/v1/me/sessions", token=token), 200)["sessions"]
    for s in sessions:
        print(f"     {'*' if s['current'] else ' '} {s['id']}  {s['platform'] or 'web'}  {s['app_version'] or '-'}  "
              f"last seen {s['last_seen_at'] or '-'}")
    mine = next((s for s in sessions if s["current"]), None)
    if mine is None:
        sys.exit("FAILED list devices: no session is marked current")

    expect("revoke own session", call(args.api, "DELETE", f"/api/v1/me/sessions/{mine['id']}", token=token), 204)
    expect("token refused after revoke", call(args.api, "GET", "/api/v1/auth/me", token=token), 401)
    print("done: signed in by code, listed devices, revoked this one, /auth/me is 401")


if __name__ == "__main__":
    main()
