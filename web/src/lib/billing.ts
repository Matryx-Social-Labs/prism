// Plans, checkout and the account's subscription — the client side of
// api/routes/billing.py. Checkout itself is Razorpay's hosted sheet
// (checkout.js), opened with a subscription id the server made at today's
// price; its success callback is sent back to /billing/verify, which is the
// only thing that turns Plus on.
import type { Schema } from "@prism/api-client";
import { api, authHeaders } from "@/lib/api";
import { track } from "@/lib/analytics";

/** Free lens readings: per browser session without an account, per day with
 *  one; Plus has no count (founder decision #3, 27 Sep). The web's one copy of
 *  common/quota.py ANON_LENS_PER_SESSION / USER_LENS_PER_DAY, for copy that
 *  speaks before the server has counted; a 402 carries the limit it hit. */
export const LENS_READS = { anon: 3, free: 10 } as const;
/** Questions a day in Ask: per conversation without an account, per day with
 *  one, and on Plus — common/quota.py ANON_ASK_PER_SESSION / USER_ASK_PER_DAY /
 *  PLUS_ASK_PER_DAY, for copy that speaks before the server has counted. */
export const ASK_QUESTIONS = { anon: 3, free: 10, plus: 100 } as const;

export type PlanOut = Schema<"PlanPrice">;
export type PlansOut = Schema<"PlansOut">;
/** refundable_until: while in the future, the Refund policy's 7 days are open on this charge.
 *  refund_id: Razorpay's rfnd_… once taken; paused_until: the day the worker resumes it;
 *  next: a plan authorised to begin later — the yearly taken from the cancel sheet. */
export type MySubscription = Schema<"BillingMe">;
export type Payment = Schema<"BillingPayment">;
export type CancelReason = "not-using" | "too-expensive" | "missing-something" | "other";

/** "₹1,199", and paise only when there are some: "₹126.27". */
export const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** GST on online news subscriptions (SAC 998431; docs/COMPLIANCE-INDIA.md §3.5). */
export const GST_RATE = 0.18;

/** The GST inside a GST-inclusive price: the single total and its breakup
 *  (E-Com Rules R7(1)(e); founder, 2026-09-29: prices stay inclusive). */
export function gstBreakup(paise: number) {
  const base = Math.round(paise / (1 + GST_RATE));
  return { total: rupees(paise), base: rupees(base), gst: rupees(paise - base) };
}

/** "including ₹22.73 GST (18%)", printed beside a price offered for sale. */
export const gstIncluded = (paise: number) => `including ${gstBreakup(paise).gst} GST (${Math.round(GST_RATE * 100)}%)`;

/** Uncached by default: what checkout sells is the price of the moment. The
 *  landing passes a clock — it only prints "from ₹149", and an uncached fetch
 *  would make Next render `/` on every hit instead of prerendering it. */
// The typed client adds Content-Type: application/json only with a body, so
// resume and refund still send neither. An empty 2xx is that call's failure.
export async function fetchPlans(revalidate?: number): Promise<PlansOut> {
  const { data, response } = await api.GET("/api/v1/billing/plans", revalidate ? { next: { revalidate } } : { cache: "no-store" });
  if (!data) throw new Error(`plans ${response.status}`);
  return data;
}

export async function fetchMySubscription(token?: string | null): Promise<MySubscription> {
  const { data, response } = await api.GET("/api/v1/billing/me", { headers: authHeaders(token), credentials: "include", cache: "no-store" });
  if (!data) throw new Error(`billing/me ${response.status}`);
  return data;
}

export async function cancelSubscription(token?: string | null, why?: { reason?: CancelReason; comment?: string }): Promise<Schema<"CancelOut">> {
  const { data, response } = await api.POST("/api/v1/billing/cancel", { body: why ?? {}, headers: authHeaders(token), credentials: "include" });
  if (!data) throw new Error(`cancel ${response.status}`);
  return data;
}

export async function pauseSubscription(token: string | null | undefined, months: 1 | 2 | 3): Promise<Schema<"PauseOut">> {
  const { data, response } = await api.POST("/api/v1/billing/pause", { body: { months }, headers: authHeaders(token), credentials: "include" });
  if (!data) throw new Error(response.status === 409 ? "unavailable" : `pause ${response.status}`);
  return data;
}

export async function resumeSubscription(token?: string | null): Promise<Schema<"ResumeOut">> {
  const { data, response } = await api.POST("/api/v1/billing/resume", { headers: authHeaders(token), credentials: "include" });
  if (!data) throw new Error(`resume ${response.status}`);
  return data;
}

export async function fetchPayments(token?: string | null): Promise<Payment[]> {
  const { data, response } = await api.GET("/api/v1/billing/history", { headers: authHeaders(token), credentials: "include", cache: "no-store" });
  if (!data) throw new Error(`history ${response.status}`);
  return data.payments;
}

export async function refundSubscription(token?: string | null): Promise<Schema<"RefundOut">> {
  const { data, response } = await api.POST("/api/v1/billing/refund", { headers: authHeaders(token), credentials: "include" });
  if (!data) throw new Error(`refund ${response.status}`);
  return data;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckoutJs(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("checkout.js failed to load"));
    document.head.appendChild(s);
  });
}

export type Subscribed = Schema<"VerifyOut">;

/**
 * Subscribe: make the subscription, open Razorpay's sheet, verify the callback.
 * Resolves when Plus is on; rejects only when the sheet is closed without
 * paying ("dismissed") or the callback cannot be verified. A declined card is
 * NOT the end — Razorpay keeps the sheet open for another method — so a
 * `payment.failed` event is reported through `onEvent` and the flow waits.
 * (The first real test purchase was lost exactly there: a declined card
 * ended our promise, the UPI payment that followed succeeded unheard.)
 */
export async function subscribe(
  plan: string,
  token: string | null | undefined,
  email: string | undefined,
  onEvent?: (kind: "payment_failed", detail: string) => void,
  opts: { startAfterCurrent?: boolean } = {},
): Promise<Subscribed> {
  track("Subscribe", { plan, stage: "checkout" });
  const { data: order, error, response } = await api.POST("/api/v1/billing/checkout", {
    body: { plan, start_after_current: !!opts.startAfterCurrent },
    headers: authHeaders(token),
    credentials: "include",
  });
  if (!order) {
    // `error` is the parsed reply: an object, the raw text of an HTML page, or nothing.
    const d = (error ?? {}) as { detail?: string | { error?: string } };
    throw new Error(typeof d.detail === "string" ? d.detail : d.detail?.error ?? `checkout ${response.status}`);
  }
  await loadCheckoutJs();
  const ink = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() || "#141414";
  const paid = await new Promise<{ razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }>((resolve, reject) => {
    let done = false;
    const rz = new window.Razorpay!({
      key: order.key_id,
      subscription_id: order.subscription_id,
      name: "Prism",
      description: order.label,
      // The account's email, and not editable: Razorpay builds its customer —
      // and addresses every invoice — from what is typed here, so an address
      // changed in the sheet sent the receipts elsewhere (founder, 2026-09-21).
      prefill: email ? { email } : undefined,
      readonly: email ? { email: true } : undefined,
      theme: { color: ink },
      handler: (r: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) => { done = true; resolve(r); },
      modal: {
        ondismiss: () => {
          if (done) return;
          track("Subscribe", { plan, stage: "dismissed" });
          reject(new Error("dismissed"));
        },
      },
    });
    rz.on("payment.failed", (r: unknown) => {
      track("Subscribe", { plan, stage: "declined" });
      const d = (r as { error?: { description?: string } })?.error?.description ?? "That payment did not go through";
      onEvent?.("payment_failed", d);
    });
    rz.open();
  });
  // A thrown call (a 200 whose body is not JSON, or the network) is unconfirmed too: the reader has paid.
  const verified = await api
    .POST("/api/v1/billing/verify", { body: paid, headers: authHeaders(token), credentials: "include" })
    .then((r) => r.data, () => undefined);
  if (!verified) {
    track("Subscribe", { plan, stage: "unverified" });
    throw new Error(`We could not confirm the payment (ref ${paid.razorpay_payment_id}). It is recorded on Razorpay's side; write to us with that reference and we will set it right.`);
  }
  track("Subscribe", { plan, stage: "paid" });
  return verified;
}
