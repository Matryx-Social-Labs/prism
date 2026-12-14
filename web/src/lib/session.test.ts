import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchSpy = vi.hoisted(() => vi.fn<(input: Request) => Promise<Response>>());
vi.mock("@/lib/analytics", () => ({ track: () => {} }));

import { API_URL } from "@/lib/api";
import {
  adoptCookie,
  clearSession,
  fetchMe,
  fetchWeeklyDigest,
  loadSession,
  requestMagicLink,
  saveSession,
  setProfile,
  setWeeklyDigest,
  signInWithGoogle,
  verifyCode,
  verifyMagicLink,
} from "@/lib/session";

const KEY = "prism.session.v1";
const OLD = { userId: "u1", email: "a@b.c", token: "old" };

// T-032 phase 5: every call goes through the typed client, which hands fetch one Request.
const serve = (body: unknown, status = 200) =>
  fetchSpy.mockResolvedValue(new Response(body == null || typeof body === "string" ? (body as string | null) : JSON.stringify(body), { status }));
const sent = (): Request => fetchSpy.mock.calls[0][0];
const bodyOf = (r: Request) => r.clone().text();

beforeEach(() => {
  localStorage.clear();
  fetchSpy.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => vi.unstubAllGlobals());

describe("the session is a cookie the page cannot read (audit C5)", () => {
  it("never writes a token to storage, even when handed one", () => {
    saveSession({ userId: "u1", email: "a@b.c", token: "secret" });
    expect(localStorage.getItem(KEY)).toBe(JSON.stringify({ userId: "u1", email: "a@b.c" }));
    expect(localStorage.getItem(KEY)).not.toContain("secret");
  });

  it("signs in with credentials so the browser keeps the cookie, and returns no token", async () => {
    serve({ token: "raw", user_id: "u1", email: "a@b.c", needs_profile: false });
    const r = await verifyMagicLink("link-token");
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/verify`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(await bodyOf(req)).toBe('{"token":"link-token"}');
    expect(r).toEqual({ session: { userId: "u1", email: "a@b.c" }, needsProfile: false });
  });
});

describe("a page signed in before the cookie", () => {
  // adoptCookie runs once per page load (module state): a fresh module per case.
  const fresh = async () => {
    vi.resetModules();
    return import("@/lib/session");
  };

  it("trades its stored token for the cookie, then forgets the token", async () => {
    localStorage.setItem(KEY, JSON.stringify(OLD));
    serve(null, 204);
    await (await fresh()).adoptCookie();
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/cookie`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Authorization")).toBe("Bearer old");
    expect(req.headers.get("Content-Type")).toBeNull();
    expect(await bodyOf(req)).toBe("");
    expect(loadSession()).toEqual({ userId: "u1", email: "a@b.c" });
  });

  it("signs the page out on a 401", async () => {
    localStorage.setItem(KEY, JSON.stringify(OLD));
    serve({ detail: "dead" }, 401);
    await (await fresh()).adoptCookie();
    expect(loadSession()).toBeNull();
  });

  it("keeps the token on any other failure, and swallows a network error", async () => {
    localStorage.setItem(KEY, JSON.stringify(OLD));
    serve("<html>bad gateway</html>", 502);
    await (await fresh()).adoptCookie();
    expect(loadSession()).toEqual(OLD);

    fetchSpy.mockReset().mockRejectedValue(new TypeError("offline"));
    await expect((await fresh()).adoptCookie()).resolves.toBeUndefined();
    expect(loadSession()).toEqual(OLD);
  });

  it("sends nothing when no token is stored", async () => {
    localStorage.setItem(KEY, JSON.stringify({ userId: "u1", email: "a@b.c" }));
    await adoptCookie();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("clearSession", () => {
  it("revokes the session server-side with keepalive, carrying an old token", async () => {
    localStorage.setItem(KEY, JSON.stringify(OLD));
    serve(null, 204);
    clearSession();
    expect(loadSession()).toBeNull();
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/session`);
    expect(req.method).toBe("DELETE");
    expect(req.credentials).toBe("include");
    expect(req.keepalive).toBe(true);
    expect(req.headers.get("Authorization")).toBe("Bearer old");
    expect(req.headers.get("Content-Type")).toBeNull();
  });

  it("sends no Authorization on the cookie alone, and swallows a network error", async () => {
    localStorage.setItem(KEY, JSON.stringify({ userId: "u1", email: "a@b.c" }));
    fetchSpy.mockRejectedValue(new TypeError("offline"));
    clearSession();
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(sent().headers.get("Authorization")).toBeNull();
  });
});

describe("requestMagicLink", () => {
  it("posts only the email when there is no next or link, without credentials", async () => {
    serve({ ok: true });
    await requestMagicLink("a@b.c", null, null);
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/request`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("same-origin");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(await bodyOf(req)).toBe('{"email":"a@b.c"}');
  });

  it("records that this browser asked to sign in, only once the link is sent", async () => {
    serve({ detail: "x" }, 400);
    await expect(requestMagicLink("a@b.c")).rejects.toThrow();
    expect(localStorage.getItem("prism.signin.asked.v1")).toBeNull();
    serve({ ok: true });
    await requestMagicLink("a@b.c");
    expect(Date.now() - parseInt(localStorage.getItem("prism.signin.asked.v1") ?? "", 10)).toBeLessThan(5_000);
  });

  it("carries next and link", async () => {
    serve({ ok: true });
    await requestMagicLink("a@b.c", "/x", "L1");
    expect(await bodyOf(sent())).toBe('{"email":"a@b.c","next":"/x","link":"L1"}');
  });

  it("throws the API's detail, or the fallback on a non-JSON body", async () => {
    serve({ detail: "x" }, 400);
    await expect(requestMagicLink("a@b.c")).rejects.toThrow(/^x$/);
    serve("<html>bad gateway</html>", 502);
    await expect(requestMagicLink("a@b.c")).rejects.toThrow(/^Could not send the sign-in link$/);
  });

  it("a 422's list of errors is not printed as [object Object]", async () => {
    serve({ detail: [{ loc: ["body", "email"], msg: "not an email", type: "value_error" }] }, 422);
    await expect(requestMagicLink("nope")).rejects.toThrow(/^Could not send the sign-in link$/);
  });
});

describe("verifyMagicLink and signInWithGoogle", () => {
  it("verify carries the link and throws the detail", async () => {
    serve({ user_id: "u1", email: "a@b.c", needs_profile: true });
    await verifyMagicLink("t", "L1");
    expect(await bodyOf(sent())).toBe('{"token":"t","link":"L1"}');
    serve({ detail: "expired" }, 400);
    await expect(verifyMagicLink("t")).rejects.toThrow(/^expired$/);
    serve(null, 500);
    await expect(verifyMagicLink("t")).rejects.toThrow(/^This sign-in link is invalid or expired$/);
  });

  it("verify restarts the asked-here clock, and never starts one in a browser that did not ask", async () => {
    serve({ user_id: "u1", email: "a@b.c", needs_profile: false });
    await verifyMagicLink("t");
    expect(localStorage.getItem("prism.signin.asked.v1")).toBeNull();
    // Someone else's link, clicked here: the clock is left alone.
    const old = `${Date.now() - 14 * 60_000} a@b.c`;
    localStorage.setItem("prism.signin.asked.v1", old);
    serve({ user_id: "u9", email: "other@b.c", needs_profile: false });
    await verifyMagicLink("t");
    expect(localStorage.getItem("prism.signin.asked.v1")).toBe(old);
    serve({ user_id: "u1", email: "A@b.c", needs_profile: false });
    await verifyMagicLink("t");
    expect(localStorage.getItem("prism.signin.asked.v1")).toMatch(/ a@b\.c$/);
    expect(Date.now() - parseInt(localStorage.getItem("prism.signin.asked.v1") ?? "", 10)).toBeLessThan(5_000);
  });

  it("google posts the access token with credentials and saves nothing itself", async () => {
    serve({ user_id: "u2", email: "g@b.c", needs_profile: true });
    const r = await signInWithGoogle("g-tok", "L1");
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/google`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(await bodyOf(req)).toBe('{"access_token":"g-tok","link":"L1"}');
    expect(r).toEqual({ session: { userId: "u2", email: "g@b.c" }, needsProfile: true });
    expect(localStorage.getItem(KEY)).toBeNull();
    // It did ask to sign in, here: the profile sync may fill the account's blanks from this browser.
    expect(Date.now() - parseInt(localStorage.getItem("prism.signin.asked.v1") ?? "", 10)).toBeLessThan(5_000);
    serve("<html></html>", 502);
    await expect(signInWithGoogle("g-tok")).rejects.toThrow(/^Google sign-in failed$/);
  });
});

describe("verifyCode (T-034 phase 2)", () => {
  it("posts the email and code with credentials, so the browser keeps the cookie, and returns the session", async () => {
    serve({ user_id: "u1", email: "a@b.c", needs_profile: true });
    const r = await verifyCode("a@b.c", "123456");
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/verify-code`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(await bodyOf(req)).toBe('{"email":"a@b.c","code":"123456"}');
    expect(r).toEqual({ session: { userId: "u1", email: "a@b.c" }, needsProfile: true });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("carries the founder link's code", async () => {
    serve({ user_id: "u1", email: "a@b.c", needs_profile: false });
    await verifyCode("a@b.c", "123456", "L1");
    expect(await bodyOf(sent())).toBe('{"email":"a@b.c","code":"123456","link":"L1"}');
  });

  it("throws the detail as verify does, with the status as its cause, so the page can tell a wrong code from too many tries", async () => {
    serve({ detail: "invalid or expired code" }, 401);
    const wrong = await verifyCode("a@b.c", "000000").catch((e: Error) => e);
    expect(wrong).toBeInstanceOf(Error);
    expect((wrong as Error).message).toBe("invalid or expired code");
    expect((wrong as Error).cause).toBe(401);
    serve({ detail: "too many" }, 429);
    await expect(verifyCode("a@b.c", "000000")).rejects.toMatchObject({ cause: 429 });
    serve("<html></html>", 502);
    await expect(verifyCode("a@b.c", "000000")).rejects.toThrow(/^This code is invalid or expired$/);
  });
});

describe("the signed-in reads and writes", () => {
  it("fetchMe is never cached and carries the old token", async () => {
    serve({ user_id: "u1", email: "a@b.c", plan: "plus" });
    await expect(fetchMe(OLD)).resolves.toEqual({ user_id: "u1", email: "a@b.c", plan: "plus" });
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/me`);
    expect(req.method).toBe("GET");
    expect(req.cache).toBe("no-store");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Authorization")).toBe("Bearer old");
    expect(req.headers.get("Content-Type")).toBeNull();
    serve({ detail: "no" }, 401);
    await expect(fetchMe(OLD)).rejects.toThrow(/^me 401$/);
  });

  it("fetchWeeklyDigest is never cached", async () => {
    serve({ on: true });
    await expect(fetchWeeklyDigest({ userId: "u1", email: "a@b.c" })).resolves.toBe(true);
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/me/digest`);
    expect(req.cache).toBe("no-store");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Authorization")).toBeNull();
    serve(null, 500);
    await expect(fetchWeeklyDigest(OLD)).rejects.toThrow(/^digest 500$/);
  });

  it("setWeeklyDigest PUTs the choice and returns the saved state", async () => {
    serve({ on: false });
    await expect(setWeeklyDigest(OLD, true)).resolves.toBe(false);
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/me/digest`);
    expect(req.method).toBe("PUT");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Authorization")).toBe("Bearer old");
    expect(req.headers.get("Content-Type")).toBe("application/json");
    expect(await bodyOf(req)).toBe('{"on":true}');
    serve({ detail: "nope" }, 400);
    await expect(setWeeklyDigest(OLD, true)).rejects.toThrow(/^nope$/);
    serve("<html></html>", 502);
    await expect(setWeeklyDigest(OLD, true)).rejects.toThrow(/^Could not save the email setting$/);
  });

  it("setProfile posts the profile as given", async () => {
    serve({ user_id: "u1", email: "a@b.c", plan: "free" });
    await setProfile(OLD, { name: "A", profession: "p", state: null, languages: ["en", "hi"], consent: true });
    const req = sent();
    expect(req.url).toBe(`${API_URL}/api/v1/auth/profile`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(req.headers.get("Authorization")).toBe("Bearer old");
    expect(await bodyOf(req)).toBe('{"name":"A","profession":"p","state":null,"languages":["en","hi"],"consent":true}');
    serve({ detail: "bad name" }, 422);
    await expect(setProfile(OLD, { name: "", profession: "p", state: null, languages: [], consent: true })).rejects.toThrow(/^bad name$/);
    serve(null, 500);
    await expect(setProfile(OLD, { name: "", profession: "p", state: null, languages: [], consent: true })).rejects.toThrow(
      /^Could not save your profile$/,
    );
  });
});
