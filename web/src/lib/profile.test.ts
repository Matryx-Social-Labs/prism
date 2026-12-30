import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchSpy = vi.hoisted(() => vi.fn<(input: Request) => Promise<Response>>());
const reportError = vi.hoisted(() => vi.fn());
vi.mock("@/lib/reportError", () => ({ reportError }));

import { loadProfile, syncProfileOnce } from "@/lib/profile";
import { loadScope } from "@/lib/scope";

const SERVER = {
  name: "Asha", profession: "journalist", state: null, languages: [], lens: null, interests: [], scope: null,
  edition_time: "07:00", muted_subjects: ["sports"], reads_consent: false, reads_consented_at: null, reads_retention_days: 90,
};
const LOCAL = { lens: "markets", region: "IN", state: "IN-KA", interests: ["politics"], languages: ["kn", "en"] };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const signIn = () => localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "u1", email: "a@b.c" }));
const ASKED = "prism.signin.asked.v1";
/** This browser asked to sign in `ago` ms back (lib/session). */
const ask = (ago = 0, email = "a@b.c") => localStorage.setItem(ASKED, `${Date.now() - ago} ${email}`);
const calls = () => fetchSpy.mock.calls.map(([r]) => r);
const puts = () => calls().filter((r) => r.method === "PUT");

/** GET answers `server`; a PUT answers `putStatus` with the server merged with what was sent. */
function serve(server: Record<string, unknown>, putStatus = 200) {
  fetchSpy.mockImplementation(async (req) => {
    if (req.method === "GET") return json(server);
    const sent = await req.clone().json();
    return putStatus === 200 ? json({ ...server, ...sent }) : json({ detail: "not a known lens" }, putStatus);
  });
}

beforeEach(() => {
  fetchSpy.mockReset();
  reportError.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("syncProfileOnce", () => {
  it("does nothing for a signed-out reader", async () => {
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    await expect(syncProfileOnce()).resolves.toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(loadProfile()).toEqual(LOCAL);
  });

  it("keeps the server's values, fills its blanks from the browser with one PUT of only those fields", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    localStorage.setItem("parse.scope.v2", "national");
    serve({ ...SERVER, lens: "cyber", languages: ["hi"] });
    await expect(syncProfileOnce()).resolves.toBe(true);
    expect(puts()).toHaveLength(1);
    const body = await puts()[0].json();
    expect(body).toEqual({ state: "IN-KA", interests: ["politics"], scope: "national" });
    expect(puts()[0].credentials).toBe("include");
    expect(loadProfile()).toEqual({ ...LOCAL, lens: "cyber", languages: ["hi"] });
    expect(loadScope()).toBe("national");
    expect(reportError).not.toHaveBeenCalled();
    expect(localStorage.getItem(ASKED)).toBeNull();
  });

  it("pulls only when the sign-in asked for here was for another account (someone else's link clicked here)", async () => {
    signIn();
    ask(0, "victim@b.c");
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve(SERVER);
    await syncProfileOnce();
    expect(puts()).toHaveLength(0);
  });

  it("pulls only when this browser never asked to sign in (a link opened here by someone else)", async () => {
    signIn();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve({ ...SERVER, lens: "cyber" });
    await syncProfileOnce();
    expect(calls().map((r) => r.method)).toEqual(["GET"]);
    expect(loadProfile()).toEqual({ ...LOCAL, lens: "cyber" });
  });

  it("pulls only when the request to sign in is older than the link's lifetime", async () => {
    signIn();
    ask(16 * 60_000);
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve(SERVER);
    await syncProfileOnce();
    expect(puts()).toHaveLength(0);
    expect(localStorage.getItem(ASKED)).toBeNull();
  });

  it("sends no PUT when the server has every field, and writes the server's values locally", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    localStorage.setItem("parse.scope.v2", "all");
    serve({ ...SERVER, lens: "cyber", state: "IN-KL", interests: ["health"], languages: ["ml"], scope: "region" });
    await syncProfileOnce();
    expect(puts()).toHaveLength(0);
    expect(loadProfile()).toEqual({ lens: "cyber", region: "IN", state: "IN-KL", interests: ["health"], languages: ["ml"] });
    expect(loadScope()).toBe("region");
  });

  it("resolves false when the sync changed nothing here", async () => {
    signIn();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    localStorage.setItem("parse.scope.v2", "all");
    serve({ ...SERVER, ...LOCAL, scope: "all" });
    await expect(syncProfileOnce()).resolves.toBe(false);
  });

  it("never sends region, consent, adult or a field the browser does not hold", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve(SERVER);
    await syncProfileOnce();
    expect(puts()).toHaveLength(1);
    const text = await puts()[0].text();
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(["interests", "languages", "lens", "state"]);
    expect(text).not.toMatch(/region|reads_consent|adult|name|muted_subjects|edition_time|profession/);
  });

  it("fills languages only from languages the reader saved, never the default", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify({ ...LOCAL, languages: undefined }));
    serve(SERVER);
    await syncProfileOnce();
    expect(Object.keys(await puts()[0].json())).not.toContain("languages");
  });

  it("runs once: the flag is set on success and a second call makes no request", async () => {
    signIn();
    serve({ ...SERVER, lens: "cyber" });
    await syncProfileOnce();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    await syncProfileOnce();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("the flag is the account's id: the same account again makes no request", async () => {
    signIn();
    localStorage.setItem("prism.profile.synced.v1", "u1");
    await syncProfileOnce();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("after another account synced here: GET only, and nothing of that account's profile survives but lens and region", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.synced.v1", "u0");
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    localStorage.setItem("parse.scope.v2", "national");
    serve(SERVER);
    await syncProfileOnce();
    expect(calls().map((r) => r.method)).toEqual(["GET"]);
    expect(loadProfile()).toEqual({ lens: "markets", region: "IN", state: null, interests: [], languages: ["en"] });
    expect(loadScope()).toBeNull();
    expect(localStorage.getItem("prism.profile.synced.v1")).toBe("u1");
  });

  it("reports a failed GET, leaves the browser's profile alone and tries again next time", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    fetchSpy.mockResolvedValue(json({ detail: "boom" }, 500));
    await expect(syncProfileOnce()).resolves.toBe(false);
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "profile sync 500" }));
    expect(loadProfile()).toEqual(LOCAL);
    serve(SERVER);
    await syncProfileOnce();
    expect(puts()).toHaveLength(1);
  });

  it("reports a network failure and does not throw", async () => {
    signIn();
    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(syncProfileOnce()).resolves.toBe(false);
    expect(reportError).toHaveBeenCalledWith(expect.any(TypeError));
  });

  it("a 401 is silent and leaves the flag unset", async () => {
    signIn();
    fetchSpy.mockResolvedValue(json({ detail: "no" }, 401));
    await syncProfileOnce();
    expect(reportError).not.toHaveBeenCalled();
    await syncProfileOnce();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("a refused PUT (422) is reported, the server's values still land locally, and the sync is done", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve({ ...SERVER, languages: ["hi"] }, 422);
    await syncProfileOnce();
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "profile sync 422" }));
    expect(loadProfile()).toEqual({ ...LOCAL, languages: ["hi"] });
    expect(localStorage.getItem(ASKED)).toBeNull();
    await syncProfileOnce();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("a PUT that fails on the server (5xx) is reported and retried next load", async () => {
    signIn();
    ask();
    localStorage.setItem("prism.profile.v1", JSON.stringify(LOCAL));
    serve(SERVER, 503);
    await expect(syncProfileOnce()).resolves.toBe(false);
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "profile sync 503" }));
    await syncProfileOnce();
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
  it("a new device with no saved profile takes the account's state and languages under the reader lens", async () => {
    signIn();
    serve({ ...SERVER, state: "IN-TN", languages: ["ta", "en"] });
    await expect(syncProfileOnce()).resolves.toBe(true);
    expect(puts()).toHaveLength(0);
    expect(loadProfile()).toEqual({ lens: "reader", region: null, state: "IN-TN", interests: [], languages: ["ta", "en"] });
  });

  it("writes no profile when neither the account nor the browser holds one", async () => {
    signIn();
    serve(SERVER);
    await syncProfileOnce();
    expect(loadProfile()).toBeNull();
  });
});

it("skips profile sync without requesting or saving anything if storage is denied", async () => {
  const deny = () => { throw new DOMException("denied", "SecurityError"); };
  vi.stubGlobal("localStorage", { getItem: deny, setItem: deny });
  expect(loadProfile()).toBeNull();
  await expect(syncProfileOnce()).resolves.toBe(false);
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(reportError).not.toHaveBeenCalled();
});
