import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchSpy = vi.hoisted(() => vi.fn<(input: Request) => Promise<Response>>());
const reportError = vi.hoisted(() => vi.fn());
vi.mock("@/lib/reportError", () => ({ reportError }));

import { API_URL } from "@/lib/api";
import { mergeDeviceFollows } from "@/lib/follows";

beforeEach(() => {
  fetchSpy.mockReset();
  reportError.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("after sign-in, this browser's signed-out follows move into the account", () => {
  it("posts the merge once, with credentials so both cookies go", async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    await mergeDeviceFollows();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const req = fetchSpy.mock.calls[0][0];
    expect(req.url).toBe(`${API_URL}/api/v1/me/follows/merge`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(reportError).not.toHaveBeenCalled();
  });

  it("reports a refused merge and does not throw", async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ error: { message: "cap" } }), { status: 422 }));
    await expect(mergeDeviceFollows()).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "follows merge 422" }));
  });

  it("runs when a sign-in saves the session", async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    const { saveSession } = await import("@/lib/session");
    saveSession({ userId: "u1", email: "a@b.c" });
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(fetchSpy.mock.calls[0][0].url).toBe(`${API_URL}/api/v1/me/follows/merge`);
  });

  it("reports a network failure and does not throw", async () => {
    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(mergeDeviceFollows()).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalledWith(expect.any(TypeError));
  });
});
