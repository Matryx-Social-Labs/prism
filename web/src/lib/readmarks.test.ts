import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchSpy = vi.hoisted(() => vi.fn<(input: Request) => Promise<Response>>());
const reportError = vi.hoisted(() => vi.fn());
vi.mock("@/lib/reportError", () => ({ reportError }));

import { API_URL } from "@/lib/api";
import { recordRead } from "@/lib/readmarks";

const signIn = () => localStorage.setItem("prism.session.v1", JSON.stringify({ userId: "u1", email: "a@b.c" }));

beforeEach(() => {
  fetchSpy.mockReset();
  reportError.mockReset();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("recordRead marks a story read for a signed-in reader", () => {
  it("posts the story id with credentials", async () => {
    signIn();
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    await recordRead("s-1");
    const req = fetchSpy.mock.calls[0][0];
    expect(req.url).toBe(`${API_URL}/api/v1/me/reads`);
    expect(req.method).toBe("POST");
    expect(req.credentials).toBe("include");
    expect(await req.json()).toEqual({ story: "s-1" });
    expect(reportError).not.toHaveBeenCalled();
  });

  it("makes no call without a story id (a page cached before the API sent one)", async () => {
    signIn();
    await recordRead("");
    await recordRead(undefined as unknown as string);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("makes no call signed out", async () => {
    await recordRead("s-1");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([401, 403])("is silent on %i (signed out, or no consent yet)", async (status) => {
    signIn();
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ detail: "no" }), { status }));
    await recordRead("s-1");
    expect(reportError).not.toHaveBeenCalled();
  });

  it("reports a 500 and does not throw", async () => {
    signIn();
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({ detail: "boom" }), { status: 500 }));
    await expect(recordRead("s-1")).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalledWith(expect.objectContaining({ message: "read mark 500" }));
  });

  it("reports a network failure and does not throw", async () => {
    signIn();
    fetchSpy.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(recordRead("s-1")).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalledWith(expect.any(TypeError));
  });
});
