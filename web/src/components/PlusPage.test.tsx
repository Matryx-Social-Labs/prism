import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlusPage } from "@/components/PlusPage";
import { CHECKOUT_SOON_FAQ } from "@/lib/plusFaq";
import { PlanCard } from "@/components/PlanCard";
import { Payments } from "@/components/Payments";
import type { PlansOut } from "@/lib/billing";

const billing = vi.hoisted(() => ({
  fetchPlans: vi.fn(),
  subscribe: vi.fn(),
  fetchMySubscription: vi.fn(),
  cancelSubscription: vi.fn(),
  fetchPayments: vi.fn(),
}));
vi.mock("@/lib/billing", async (orig) => ({ ...(await orig<typeof import("@/lib/billing")>()), ...billing }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const params = vi.hoisted(() => ({ current: new URLSearchParams("") }));
vi.mock("next/navigation", () => ({ useSearchParams: () => params.current, useRouter: () => router }));
const session = vi.hoisted(() => ({ current: null as null | { token: string; userId: string; email: string } }));
vi.mock("@/lib/session", async (orig) => ({
  ...(await orig<typeof import("@/lib/session")>()),
  useSession: () => session.current,
  fetchMe: async () => ({ user_id: "u1", email: "a@b.c", plan: "free" }),
}));

const PLANS: PlansOut = {
  offer: true,
  offer_ends: null,
  founding_left: 500,
  checkout_ready: true,
  key_id: "rzp_test_x",
  plans: [
    { plan: "plus_monthly", label: "Plus · monthly", amount_paise: 14900, period: "month" },
    { plan: "plus_yearly", label: "Plus · yearly", amount_paise: 119900, period: "year" },
    { plan: "founding", label: "Founding member", amount_paise: 99900, period: "year" },
  ],
};

// The offer after the founding seats are gone (or before any are sold): Plus is the recommendation.
const PLUS_ONLY: PlansOut = { ...PLANS, founding_left: 0, plans: PLANS.plans.filter((p) => p.plan !== "founding") };

beforeEach(() => {
  vi.clearAllMocks();
  session.current = null;
  params.current = new URLSearchParams("");
  billing.fetchPlans.mockResolvedValue(PLANS);
});

describe("PlusPage", () => {
  it("prints the API's prices, yearly by default with the saving computed from them, and sends a stranger to sign in first", async () => {
    billing.fetchPlans.mockResolvedValue(PLUS_ONLY);
    render(<PlusPage />);
    const plus = await screen.findByRole("article", { name: "Plus" });
    expect(plus).toHaveTextContent("₹1,199");
    expect(plus).toHaveTextContent("≈ ₹100 a month");
    // 12 × 149 − 1,199 = 589: arithmetic on the API's figures, not a typed number.
    expect(screen.getByRole("tab", { name: /Yearly/ })).toHaveTextContent("save ₹589");
    expect(screen.getAllByRole("link", { name: "Sign in to continue" })[0]).toHaveAttribute("href", `/signin?next=${encodeURIComponent("/plus?period=year")}`);
    expect(screen.queryByRole("button", { name: /Get Plus/ })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Monthly" }));
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent("₹149");
  });

  it("shows no button that cannot work: before the keys exist the cards say 'Opens soon'", async () => {
    billing.fetchPlans.mockResolvedValue({ ...PLANS, checkout_ready: false, key_id: null });
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    render(<PlusPage />);
    expect((await screen.findAllByText("Opens soon")).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole("button", { name: /Get Plus/ })).toBeNull();
  });

  it("a signed-in reader subscribes to the period shown, then lands on the welcome page", async () => {
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockResolvedValue({ plan: "plus_monthly", status: "active", entitled: true });
    render(<PlusPage />);
    // Founding seats are on sale, so the switch opens on the month.
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    expect(billing.subscribe).toHaveBeenCalledWith("plus_monthly", "t", "a@b.c", expect.any(Function));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/plus/welcome"));
  });

  // Audit 2026-09-29 P1-3: the buyer is returned to where they came from, and
  // sign-in brings them back here with the door, the way on and the period.
  it("returns the buyer to the story they came from, through sign-in and after paying", async () => {
    params.current = new URLSearchParams("from=lens-limit&next=%2Fstory%2Fe1&period=month");
    const { unmount } = render(<PlusPage />);
    expect(await screen.findByRole("tab", { name: "Monthly" })).toHaveAttribute("aria-selected", "true");
    expect((await screen.findAllByRole("link", { name: "Sign in to continue" }))[0]).toHaveAttribute(
      "href", `/signin?next=${encodeURIComponent("/plus?from=lens-limit&next=%2Fstory%2Fe1&period=month")}`);
    unmount();

    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockResolvedValue({ plan: "plus_monthly", status: "active", entitled: true });
    render(<PlusPage />);
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    expect(billing.subscribe).toHaveBeenCalledWith("plus_monthly", "t", "a@b.c", expect.any(Function));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/plus/welcome?next=%2Fstory%2Fe1"));
  });

  it("never returns the buyer off the site", async () => {
    params.current = new URLSearchParams("next=%2F%2Fevil.example");
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockResolvedValue({ plan: "plus_yearly", status: "active", entitled: true });
    render(<PlusPage />);
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/plus/welcome"));
  });

  // COMPLIANCE-INDIA N7(a): the founding plan's renewal beside its price, in the API's figure.
  it("says what the founding plan renews at, beside its price", async () => {
    billing.fetchPlans.mockResolvedValue({ ...PLANS, plans: PLANS.plans.map((p) => (p.plan === "founding" ? { ...p, amount_paise: 89900 } : p)) });
    render(<PlusPage />);
    const founding = await screen.findByRole("article", { name: "Founding member" });
    expect(founding).toHaveTextContent("₹899/ year");
    expect(founding).toHaveTextContent("Renews at ₹899 a year until you cancel. 7-day full refund.");
  });

  it("a declined card does not end the purchase: it is said, and the sheet stays open", async () => {
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockImplementation(async (_p: string, _t: string, _e: string, onEvent?: (k: string, d: string) => void) => {
      onEvent?.("payment_failed", "Card declined");
      await new Promise(() => {}); // the sheet is still open
      return { plan: "plus_yearly", status: "active", entitled: true };
    });
    render(<PlusPage />);
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent(/The payment did not go through.*Card declined\. Nothing was charged; Razorpay’s sheet is still open/);
    expect(screen.getAllByRole("button", { name: "Opening…" })[0]).toBeDisabled();
  });

  it("a dismissed sheet says nothing; a failed one says so", async () => {
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockRejectedValueOnce(new Error("dismissed"));
    render(<PlusPage />);
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    await waitFor(() => expect(billing.subscribe).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
    billing.subscribe.mockRejectedValueOnce(new Error("payment failed"));
    await userEvent.click((await screen.findAllByRole("button", { name: /Get Plus/ }))[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("payment failed");
    // "Try again" reopens checkout for the same plan.
    billing.subscribe.mockRejectedValueOnce(new Error("dismissed"));
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(billing.subscribe).toHaveBeenLastCalledWith("plus_monthly", "t", "a@b.c", expect.any(Function));
  });

  it("answers the questions people ask before paying, and names who charges them", async () => {
    render(<PlusPage />);
    await screen.findByRole("article", { name: "Plus" });
    expect(screen.getByText("Who charges me, and how?")).toBeInTheDocument();
    expect(screen.getByText(/collected by Matryx Social Labs Private Limited on behalf of Prism Media Intelligence LLP/)).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveTextContent("Questions a day");
  });

  // Founder decision #2 (27 Sep): Plus sells the lenses and Ask. PRODUCT.md:
  // "Plus sells depth and convenience … never a model".
  it("sells every lens and more of Ask, and never a model", async () => {
    const { container } = render(<PlusPage />);
    const plus = await screen.findByRole("article", { name: "Plus" });
    expect(plus).toHaveTextContent(/Every closer reading on every story/);
    // Without an account the count is per visit, not per day (audit 2026-09-29).
    expect(screen.getByRole("article", { name: "Free" })).toHaveTextContent("10 closer readings a day with an account, 3 a visit without");
    expect(screen.getByRole("article", { name: "Free" })).toHaveTextContent("10 questions a day with an account, 3 a visit without");
    expect(screen.getByRole("table")).toHaveTextContent(/Closer readings/);
    expect(container.textContent).not.toMatch(/model/i);
  });

  // Founder, 2026-09-28: a plan is charged automatically until the reader
  // cancels, at the price they joined at (common/razorpay.TOTAL_COUNT). The page
  // says so, and still promises no lock, no final price and no future price.
  it("says a plan renews until you cancel at the price you joined at, and says when Ask returns in IST", async () => {
    const { container } = render(<PlusPage />);
    await screen.findByRole("article", { name: "Plus" });
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent(/renews until you cancel/i);
    expect(screen.getByText("Does it renew on its own?")).toBeInTheDocument();
    expect(container.textContent).toMatch(/price you joined at/i);
    expect(container.textContent).not.toMatch(/yours for 12 months|prices final|locked|held for|first 1,000|UTC/i);
    expect(screen.getByRole("table")).toHaveTextContent("Back at 5:30 am IST");
    expect(screen.getByText("Is GST included?")).toBeInTheDocument();
  });

  // Founder, 2026-09-29: founding is limited seats, positioned as the
  // recommendation while it is sold; every figure is the API's.
  it("while founding seats are sold, founding is the recommended card with the page's primary action", async () => {
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.subscribe.mockReturnValue(new Promise(() => {}));
    render(<PlusPage />);
    const founding = await screen.findByRole("article", { name: "Founding member" });
    expect(screen.getAllByRole("article")[0]).toBe(founding);
    expect(founding).toHaveTextContent("Recommended");
    expect(screen.getByRole("article", { name: "Plus" })).not.toHaveTextContent("Recommended");
    expect(founding).toHaveTextContent("Everything in Plus");
    expect(founding).toHaveTextContent("Your price is kept for as long as you stay subscribed, as Prism adds outlets and languages");
    // Nobody has joined yet: the cap, not "500 of 500 seats left" (which read as sold out).
    expect(founding).toHaveTextContent("Limited to 500 members");
    expect(founding).toHaveTextContent("Renews at ₹999 a year until you cancel. 7-day full refund.");
    const cta = within(founding).getByRole("button", { name: "Become a founding member · ₹999 a year" });
    expect(cta).toHaveClass("p-btn--primary");
    expect(within(screen.getByRole("article", { name: "Plus" })).getByRole("button", { name: "Get Plus monthly" })).toHaveClass("p-btn--secondary");
    expect(screen.getAllByRole("button", { name: "Become a founding member · ₹999 a year" }).length).toBe(2);
    expect(screen.queryAllByRole("button", { name: /Get Plus/ }).every((b) => !b.classList.contains("p-btn--primary"))).toBe(true);
    expect(screen.getByRole("tab", { name: "Monthly" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("article", { name: "Plus" })).not.toHaveTextContent("Founding membership is");
    // Yearly: 1,199 − 999 = 200, from the two API figures.
    await userEvent.click(screen.getByRole("tab", { name: /Yearly/ }));
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent("Founding membership is ₹200 a year less while seats last.");
    await userEvent.click(within(screen.getByRole("article", { name: "Founding member" })).getByRole("button", { name: /Become a founding member/ }));
    expect(billing.subscribe).toHaveBeenCalledWith("founding", "t", "a@b.c", expect.any(Function));
  });

  it("counts the founding seats left once some are taken", async () => {
    billing.fetchPlans.mockResolvedValue({ ...PLANS, founding_left: 37 });
    render(<PlusPage />);
    expect(await screen.findByRole("article", { name: "Founding member" })).toHaveTextContent("37 of 500 seats left");
  });

  it("once the founding seats are gone, Plus is recommended again, yearly first", async () => {
    session.current = { token: "t", userId: "u1", email: "a@b.c" };
    billing.fetchPlans.mockResolvedValue(PLUS_ONLY);
    render(<PlusPage />);
    const plus = await screen.findByRole("article", { name: "Plus" });
    expect(screen.getAllByRole("article")[0]).toBe(plus);
    expect(plus).toHaveTextContent("Recommended");
    expect(within(plus).getByRole("button", { name: "Get Plus yearly" })).toHaveClass("p-btn--primary");
    expect(plus).not.toHaveTextContent("Founding membership is");
    expect(screen.getByRole("article", { name: "Founding member" })).toHaveTextContent("All seats are taken.");
    expect(screen.queryByRole("button", { name: /founding member/ })).toBeNull();
  });

  // E-Com Rules R7(1)(e): one total, with the GST inside it, beside every price on sale.
  it("prints the GST inside each price on sale beside the price", async () => {
    render(<PlusPage />);
    expect(await screen.findByRole("article", { name: "Plus" })).toHaveTextContent("₹149 a month, including ₹22.73 GST (18%). Renews until you cancel.");
    expect(screen.getByRole("article", { name: "Founding member" })).toHaveTextContent("₹999 a year, including ₹152.39 GST (18%).");
    await userEvent.click(screen.getByRole("tab", { name: /Yearly/ }));
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent("₹1,199 a year, including ₹182.90 GST (18%). ≈ ₹100 a month.");
  });

  // The server reads the plans (app/plus/page.tsx), so the HTML a crawler gets carries the prices.
  it("prints the server's prices before the browser has fetched any, and keeps them if the refresh fails", async () => {
    billing.fetchPlans.mockRejectedValue(new Error("plans 502"));
    render(<PlusPage initialPlans={PLUS_ONLY} />);
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent("₹1,199");
    await waitFor(() => expect(billing.fetchPlans).toHaveBeenCalled());
    expect(screen.queryByText("The plans could not be loaded")).toBeNull();
    expect(screen.getByRole("article", { name: "Plus" })).toHaveTextContent("₹1,199");
  });

  // The FAQ's JSON-LD must say exactly what the page shows, and the page says
  // checkout is not open while it is not (founder, 2026-09-29).
  it.each([
    ["open", true],
    ["not open yet", false],
  ])("carries FAQPage JSON-LD whose answers are the visible answers (checkout %s)", async (_label, ready) => {
    billing.fetchPlans.mockResolvedValue({ ...PLANS, checkout_ready: ready });
    const { container } = render(<PlusPage initialPlans={{ ...PLANS, checkout_ready: ready }} />);
    await waitFor(() => expect(billing.fetchPlans).toHaveBeenCalled());
    const ld = [...container.querySelectorAll('script[type="application/ld+json"]')]
      .map((el) => JSON.parse(el.textContent ?? "{}"))
      .find((d) => d["@type"] === "FAQPage");
    expect(ld.mainEntity.length).toBe(screen.getAllByRole("group").length);
    for (const q of ld.mainEntity) {
      const summary = screen.getByText(q.name, { selector: "summary span" });
      expect(summary.closest("details")).toHaveTextContent(q.acceptedAnswer.text);
    }
    expect(ld.mainEntity.some((q: { name: string }) => q.name === CHECKOUT_SOON_FAQ.q)).toBe(!ready);
  });
});

describe("PlanCard — every state of a subscription's life", () => {
  const s = { token: "t", userId: "u1", email: "a@b.c" };

  it("free: the way to Plus", async () => {
    billing.fetchMySubscription.mockResolvedValue({ plan: "free" });
    render(<PlanCard session={s} />);
    expect(await screen.findByRole("link", { name: "Get Plus" })).toHaveAttribute("href", "/plus?from=account");
  });

  it("active: renews on a date; cancelling a monthly is one click to the sheet and one more out, and keeps access to the period's end", async () => {
    billing.fetchMySubscription.mockResolvedValue({ plan: "plus_monthly", status: "active", current_period_end: "2026-10-20T00:00:00Z", cancel_at: null, price_paise: 14900 });
    billing.cancelSubscription.mockResolvedValue({ access_until: "2026-10-20T00:00:00Z" });
    render(<PlanCard session={s} />);
    expect(await screen.findByText("Plus · monthly")).toBeInTheDocument();
    expect(screen.getByText(/Renews 20 Oct 2026/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(billing.cancelSubscription).not.toHaveBeenCalled();
    expect(await screen.findByRole("dialog", { name: "Before you go" })).toBeInTheDocument();
    expect(screen.getByText(/You keep Plus until 20 Oct 2026/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel anyway" }));
    expect(billing.cancelSubscription).toHaveBeenCalledWith("t", { reason: undefined, comment: undefined });
    expect(await screen.findByText(/Ends 20 Oct 2026 · no further charges/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("past due: says the charge failed and until when access lasts, and points at the email", async () => {
    billing.fetchMySubscription.mockResolvedValue({ plan: "plus_yearly", status: "past_due", current_period_end: "2026-10-01T00:00:00Z", cancel_at: null, price_paise: 119900 });
    render(<PlanCard session={s} />);
    expect(await screen.findByText(/The last charge did not go through/)).toBeInTheDocument();
    expect(screen.getByText(/The last charge did not go through · Plus stays on until 1 Oct 2026/)).toBeInTheDocument();
    // Said above the card too, with the amount and what to do.
    expect(screen.getByRole("alert")).toHaveTextContent(/A charge did not go through.*could not take ₹1,199.*until 1 Oct 2026.*update the payment method/);
    expect(screen.getByText("Check your email")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("lapsed: says when it ended and offers Plus again", async () => {
    billing.fetchMySubscription.mockResolvedValue({ plan: "plus_monthly", status: "cancelled", current_period_end: "2026-09-01T00:00:00Z", cancel_at: "2026-09-01T00:00:00Z", price_paise: 14900 });
    render(<PlanCard session={s} />);
    expect(await screen.findByText(/Your Plus ended on 1 Sept 2026/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get Plus" })).toBeInTheDocument();
  });
});

describe("Payments — every charge from Razorpay's history, in words", () => {
  const s = { token: "t", userId: "u1", email: "a@b.c" };

  it("prints each charge with its state and invoice, a refund on a dashed tag, and says where receipts come from", async () => {
    billing.fetchPayments.mockResolvedValue([
      { paid_at: "2026-09-24T04:00:00Z", plan: "plus_yearly", amount_paise: 119900, status: "refunded", invoice_url: "https://rzp.io/i/a", invoice_id: "inv_a", payment_id: "pay_a" },
      { paid_at: "2026-08-24T04:00:00Z", plan: "plus_monthly", amount_paise: 14900, status: "paid", invoice_url: "https://rzp.io/i/b", invoice_id: "inv_b", payment_id: "pay_b" },
    ]);
    render(<Payments session={s} />);
    expect(screen.getByText("RECEIPTS AND INVOICES COME FROM RAZORPAY")).toBeInTheDocument();
    const refunded = await screen.findByText("refunded");
    expect(refunded).toHaveStyle({ borderStyle: "dashed" });
    expect(screen.getByText("paid")).toHaveStyle({ borderStyle: "solid" });
    expect(screen.getAllByRole("link", { name: /Invoice/ })[0]).toHaveAttribute("href", "https://rzp.io/i/a");
  });

  it("says 'No charges yet' before the first, and a Razorpay failure in words with a retry", async () => {
    billing.fetchPayments.mockResolvedValueOnce([]);
    const { unmount } = render(<Payments session={s} />);
    expect(await screen.findByText("No charges yet.")).toBeInTheDocument();
    unmount();
    billing.fetchPayments.mockRejectedValueOnce(new Error("history 502"));
    render(<Payments session={s} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/Payments could not load.*Razorpay did not answer\. Your plan is not affected/);
    billing.fetchPayments.mockResolvedValueOnce([]);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No charges yet.")).toBeInTheDocument();
  });
});
