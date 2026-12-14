/**
 * The paying reader's token has to reach /questions.
 *
 * One suggested question is derived from story data — the cyber lens swaps in
 * "How is this being exploited in the wild?" when the CVE is KEV-listed — and
 * the server now serves it only to a reader who unlocked that lens. Without the
 * Authorization header the gate is closed for EVERYONE, so plugging the leak
 * would have quietly taken the question away from the people paying for it.
 */
import { describe, expect, it, vi, afterEach } from "vitest";

import { fetchQuestions } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
});

// The typed client (T-032) hands fetch one Request carrying the init, `next` included.
type Sent = Request & { next?: { revalidate: number } };
function stubFetch() {
  const calls: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Sent) => {
      calls.push(request);
      return Response.json({ questions: ["q"] });
    }),
  );
  return calls;
}

describe("fetchQuestions", () => {
  it("sends the bearer token when the reader is signed in", async () => {
    const calls = stubFetch();
    await fetchQuestions("e1", "cyber", "tok");
    expect(calls[0].headers.get("Authorization")).toBe("Bearer tok");
  });

  it("sends no Authorization header when anonymous", async () => {
    const calls = stubFetch();
    await fetchQuestions("e1", "cyber");
    expect(calls[0].headers.get("Authorization")).toBeNull();
  });

  it("stays uncached, so identity can never be shared through a cache entry", async () => {
    const calls = stubFetch();
    await fetchQuestions("e1", "cyber", "tok");
    expect(calls[0].cache).toBe("no-store");
    expect(calls[0].next).toBeUndefined();
  });

  it("caches the anonymous questions, the same for everyone, so /about can be cached", async () => {
    const calls = stubFetch();
    await fetchQuestions("e1");
    expect(calls[0].cache).not.toBe("no-store");
    expect(calls[0].next?.revalidate).toBe(300);
  });
});
