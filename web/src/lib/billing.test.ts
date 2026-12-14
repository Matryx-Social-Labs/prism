import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { API_URL } from "@/lib/api";
import {
  cancelSubscription,
  fetchMySubscription,
  fetchPayments,
  fetchPlans,
  gstBreakup,
  gstIncluded,
  pauseSubscription,
  refundSubscription,
  resumeSubscription,
  rupees,
  subscribe,
} from "@/lib/billing";

// E-Com Rules R7(1)(e): one total, with the tax inside it broken out. Prices
// are GST-inclusive (founder, 2026-09-29), so the base is total ÷ 1.18.
describe("gstBreakup — the GST inside every price on sale", () => {
  it.each([
    [14900, "₹149", "₹126.27", "₹22.73"],
    [99900, "₹999", "₹846.61", "₹152.39"],
    [119900, "₹1,199", "₹1,016.10", "₹182.90"],
    [149900, "₹1,499", "₹1,270.34", "₹228.66"],
    [19900, "₹199", "₹168.64", "₹30.36"],
  ])("%i paise is %s: %s + %s GST", (paise, total, base, gst) => {
    expect(gstBreakup(paise)).toEqual({ total, base, gst });
  });

  it("says it compactly, and whole rupees still print without paise", () => {
    expect(gstIncluded(14900)).toBe("including ₹22.73 GST (18%)");
    expect(rupees(119900)).toBe("₹1,199");
    expect(rupees(12627)).toBe("₹126.27");
    expect(rupees(12620)).toBe("₹126.20");
  });
});

// A checkout that did not pay was counted nowhere: closed, declined and
// unverifiable all looked like a reader who never tried (audit 2026-09-29, §2.5).
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));

type Opts = { handler: (r: unknown) => void; modal: { ondismiss: () => void } };
let sheet: { opts: Opts; failed?: (r: unknown) => void };

const ORDER = { subscription_id: "sub_1", key_id: "rzp_test_x", label: "Plus · monthly", amount_paise: 14900 };
const PAID = { razorpay_payment_id: "pay_1", razorpay_subscription_id: "sub_1", razorpay_signature: "sig" };

// The typed client hands fetch one Request (T-032 phase 5): every request is kept to read back.
let sent: Request[];
const serveWith = (reply: (r: Request) => Response) => {
  sent = [];
  vi.stubGlobal("fetch", vi.fn(async (r: Request) => {
    sent.push(r);
    return reply(r);
  }));
};
const json = (body: unknown, status = 200) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
const serve = (status: number, body: unknown = {}) => serveWith(() => json(body, status));
const only = () => {
  expect(sent).toHaveLength(1);
  return sent[0];
};
const nextOf = (r: Request) => (r as unknown as { next?: { revalidate: number } }).next;
const billing = (p: string) => `${API_URL}/api/v1/billing/${p}`;
/** What a request carries that the server reads: verb, address, cookie, token, type and body. */
const wire = async (r: Request) => ({
  url: r.url,
  method: r.method,
  credentials: r.credentials,
  auth: r.headers.get("Authorization"),
  type: r.headers.get("Content-Type"),
  body: await r.clone().text(),
});
const rejectsWith = (p: Promise<unknown>, message: string) => expect(p).rejects.toMatchObject({ message });

function stubCheckout(verifyOk: boolean) {
  serveWith((r) =>
    r.url.endsWith("/billing/checkout")
      ? json(ORDER)
      : json({ ok: true, plan: "plus_monthly", status: "active", entitled: true }, verifyOk ? 200 : 502));
  window.Razorpay = class {
    constructor(opts: Record<string, unknown>) {
      sheet = { opts: opts as unknown as Opts };
    }
    on(_ev: string, cb: (r: unknown) => void) {
      sheet.failed = cb;
    }
    open() {}
  };
}

const stages = () => track.mock.calls.map(([, p]) => (p as { stage: string }).stage);
const opened = async () => vi.waitFor(() => expect(sheet?.opts).toBeDefined());

beforeEach(() => {
  track.mockReset();
  sheet = undefined as unknown as typeof sheet;
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete window.Razorpay;
});

describe("subscribe — how a checkout that did not pay ended", () => {
  it("counts a sheet closed without paying", async () => {
    stubCheckout(true);
    const done = subscribe("plus_monthly", "t", "a@b.c");
    await opened();
    sheet.opts.modal.ondismiss();
    await expect(done).rejects.toThrow("dismissed");
    expect(stages()).toEqual(["checkout", "dismissed"]);
  });

  it("counts a declined payment, and the purchase goes on to pay", async () => {
    stubCheckout(true);
    const done = subscribe("plus_monthly", "t", "a@b.c");
    await opened();
    sheet.failed!({ error: { description: "Card declined" } });
    sheet.opts.handler(PAID);
    await expect(done).resolves.toMatchObject({ entitled: true });
    expect(stages()).toEqual(["checkout", "declined", "paid"]);
    expect(await Promise.all(sent.map(wire))).toEqual([
      { url: billing("checkout"), method: "POST", credentials: "include", auth: "Bearer t", type: "application/json", body: '{"plan":"plus_monthly","start_after_current":false}' },
      { url: billing("verify"), method: "POST", credentials: "include", auth: "Bearer t", type: "application/json", body: JSON.stringify(PAID) },
    ]);
  });

  it("counts a payment the server could not confirm", async () => {
    stubCheckout(false);
    const done = subscribe("plus_monthly", "t", "a@b.c");
    await opened();
    sheet.opts.handler(PAID);
    await rejectsWith(done, "We could not confirm the payment (ref pay_1). It is recorded on Razorpay's side; write to us with that reference and we will set it right.");
    expect(stages()).toEqual(["checkout", "unverified"]);
    expect(track).toHaveBeenLastCalledWith("Subscribe", { plan: "plus_monthly", stage: "unverified" });
  });

  it("a garbled 200 from verify still names the payment, not a parse error", async () => {
    stubCheckout(true);
    serveWith((r) =>
      r.url.endsWith("/billing/checkout")
        ? json(ORDER)
        : new Response("<html>bad gateway</html>", { status: 200, headers: { "Content-Type": "text/html" } }));
    const done = subscribe("plus_monthly", "t", "a@b.c");
    await opened();
    sheet.opts.handler(PAID);
    await rejectsWith(done, "We could not confirm the payment (ref pay_1). It is recorded on Razorpay's side; write to us with that reference and we will set it right.");
    expect(stages()).toEqual(["checkout", "unverified"]);
  });
});

describe("subscribe — a refused checkout says why", () => {
  it.each([
    ["a sentence", { detail: "That plan is not on sale." }, "That plan is not on sale."],
    ["an error object", { detail: { error: "already_subscribed" } }, "already_subscribed"],
    ["an HTML page", "<html><body>Bad gateway</body></html>", "checkout 400"],
  ])("reads %s", async (_name, body, message) => {
    serve(400, body);
    await rejectsWith(subscribe("plus_yearly", "t", undefined, undefined, { startAfterCurrent: true }), message);
    expect(await wire(only())).toEqual({
      url: billing("checkout"), method: "POST", credentials: "include", auth: "Bearer t", type: "application/json",
      body: '{"plan":"plus_yearly","start_after_current":true}',
    });
    expect(stages()).toEqual(["checkout"]);
  });
});

describe("the billing requests — the same bytes as the hand-written fetch (T-032 phase 5)", () => {
  const PLANS = { offer: false, offer_ends: null, founding_left: 0, plans: [], checkout_ready: true, key_id: null };

  it("plans: uncached by default, on the landing's clock when given one, and no cookie", async () => {
    serve(200, PLANS);
    await expect(fetchPlans()).resolves.toEqual(PLANS);
    let r = only();
    expect(await wire(r)).toEqual({ url: billing("plans"), method: "GET", credentials: "same-origin", auth: null, type: null, body: "" });
    expect([r.cache, nextOf(r)]).toEqual(["no-store", undefined]);

    serve(200, PLANS);
    await fetchPlans(60);
    r = only();
    expect([r.cache, nextOf(r)]).toEqual(["default", { revalidate: 60 }]);

    serve(503);
    await rejectsWith(fetchPlans(), "plans 503");
  });

  it("the subscription and its payments: the token, the cookie, never cached", async () => {
    const me = { plan: "plus_monthly", status: "active" };
    serve(200, me);
    await expect(fetchMySubscription("t")).resolves.toEqual(me);
    let r = only();
    expect(await wire(r)).toEqual({ url: billing("me"), method: "GET", credentials: "include", auth: "Bearer t", type: null, body: "" });
    expect(r.cache).toBe("no-store");

    serve(200, me);
    await fetchMySubscription(null);
    expect(only().headers.get("Authorization")).toBeNull();

    serve(401, { detail: "Sign in" });
    await rejectsWith(fetchMySubscription("t"), "billing/me 401");

    const pay = { paid_at: null, plan: "plus_monthly", amount_paise: 14900, status: "paid", invoice_url: null, invoice_id: null, payment_id: "pay_1" };
    serve(200, { payments: [pay] });
    await expect(fetchPayments("t")).resolves.toEqual([pay]);
    r = only();
    expect(await wire(r)).toEqual({ url: billing("history"), method: "GET", credentials: "include", auth: "Bearer t", type: null, body: "" });
    expect(r.cache).toBe("no-store");

    serve(500, "<html>oops</html>");
    await rejectsWith(fetchPayments("t"), "history 500");
  });

  it("cancel sends the reason, or an empty object", async () => {
    serve(200, { ok: true, access_until: "2026-12-31" });
    await expect(cancelSubscription("t", { reason: "too-expensive", comment: "dear" })).resolves.toMatchObject({ access_until: "2026-12-31" });
    expect(await wire(only())).toEqual({
      url: billing("cancel"), method: "POST", credentials: "include", auth: "Bearer t", type: "application/json",
      body: '{"reason":"too-expensive","comment":"dear"}',
    });

    serve(200, { ok: true, access_until: null });
    await cancelSubscription("t");
    expect((await wire(only())).body).toBe("{}");

    serve(500);
    await rejectsWith(cancelSubscription("t"), "cancel 500");
  });

  it("pause sends the months; a 409 is 'unavailable'", async () => {
    serve(200, { ok: true, paused_until: "2027-02-01", paid_until: null });
    await expect(pauseSubscription("t", 2)).resolves.toMatchObject({ paused_until: "2027-02-01" });
    expect(await wire(only())).toEqual({ url: billing("pause"), method: "POST", credentials: "include", auth: "Bearer t", type: "application/json", body: '{"months":2}' });

    serve(409, { detail: "Pause is not enabled" });
    await rejectsWith(pauseSubscription("t", 1), "unavailable");
    serve(500);
    await rejectsWith(pauseSubscription("t", 1), "pause 500");
  });

  it.each([
    ["resume", resumeSubscription, { ok: true, status: "active" }],
    ["refund", refundSubscription, { ok: true, refund_id: "rfnd_1", amount_paise: 14900, ended_at: "2026-12-10" }],
  ] as const)("%s sends no body and so no Content-Type", async (path, call, reply) => {
    serve(200, reply);
    await expect(call("t")).resolves.toEqual(reply);
    expect(await wire(only())).toEqual({ url: billing(path), method: "POST", credentials: "include", auth: "Bearer t", type: null, body: "" });

    serve(502);
    await rejectsWith(call("t"), `${path} 502`);
  });
});
