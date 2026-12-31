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

import { askQuestion, fetchQuestions } from "./api";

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

describe("Ask event stream", () => {
  const sid = "00000000-0000-4000-8000-000000000001";
  const stream = (frames: unknown[]) => {
    const bytes = new TextEncoder().encode(frames.map(frame =>
      "data: " + (typeof frame === "string" ? frame : JSON.stringify(frame)) + "\r\n\r\n").join(""));
    const fetch = vi.fn(async () => new Response(new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    })));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };
  function callbacks() {
    return { onSession: vi.fn(), onToken: vi.fn(), onStructure: vi.fn(), onCitations: vi.fn(),
      onDone: vi.fn(), onError: vi.fn() };
  }

  it("accepts split UTF-8 and a server session, skips malformed frames and stops at done", async () => {
    const cb = callbacks();
    const fetch = stream([{ session_id: "invalid" }, { session_id: sid }, "broken", { type: "structure", rows: [{}] },
      { type: "token", text: "क्यों?" }, { type: "citations", citations: [null] },
      { type: "done" }, { type: "error", message: "late" }]);
    await askQuestion("record", "q", null, cb);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/events/record/ask"),
      expect.objectContaining({ credentials: "include", body: JSON.stringify({ question: "q", session_id: null }) }));
    expect(cb.onSession.mock.calls).toEqual([[sid]]);
    expect(cb.onStructure).not.toHaveBeenCalled();
    expect(cb.onToken).toHaveBeenCalledWith("क्यों?");
    expect(cb.onCitations).toHaveBeenCalledWith([]);
    expect(cb.onDone).toHaveBeenCalledOnce();
    expect(cb.onError).not.toHaveBeenCalled();
  });

  it.each([[], [{ type: "error", message: "failed" }, { type: "done" }]] as unknown[][])
    ("does not complete a truncated or failed stream %#", async (...frames) => {
      const cb = callbacks();
      stream([{ type: "token", text: "partial" }, ...frames]);
      await askQuestion("record", "q", sid, cb);
      expect(cb.onDone).not.toHaveBeenCalled();
      expect(cb.onError).toHaveBeenCalledOnce();
    });

  it("stops dispatching at cancellation", async () => {
    const cb = callbacks();
    const abort = new AbortController();
    cb.onSession.mockImplementation(() => abort.abort());
    stream([{ session_id: sid }, { type: "token", text: "late" }, { type: "done" }]);
    await askQuestion("record", "q", null, cb, abort.signal);
    expect(cb.onDone).not.toHaveBeenCalled();
    expect(cb.onToken).not.toHaveBeenCalled();
    expect(cb.onError).not.toHaveBeenCalled();
  });
});
