import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OnboardingPage from "@/app/onboarding/page";

// Onboarding walks the reservation form in three steps. The fields are the
// same components /you renders; this pins the walk itself: nothing blocks
// reading, a profession pre-sets the subjects, and the profile that lands in
// localStorage is what the three steps collected.
const useSession = vi.hoisted(() => vi.fn());
const fetchLanguages = vi.hoisted(() => vi.fn());
const fetchRegions = vi.hoisted(() => vi.fn());
const fetchTaxonomy = vi.hoisted(() => vi.fn());
const fetchProfessions = vi.hoisted(() => vi.fn());
const fetchLenses = vi.hoisted(() => vi.fn());
const router = vi.hoisted(() => ({ push: vi.fn() }));
const setProfile = vi.hoisted(() => vi.fn());

vi.mock("@/lib/session", () => ({ useSession, fetchLanguages, setProfile }));
vi.mock("@/lib/api", () => ({ fetchRegions, fetchTaxonomy, fetchProfessions, fetchLenses }));
vi.mock("next/navigation", () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams("") }));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));

const KEY = "prism.profile.v1";
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? "null");

beforeEach(() => {
  localStorage.clear();
  track.mockReset();
  useSession.mockReset().mockReturnValue(null);
  router.push.mockReset();
  setProfile.mockReset().mockResolvedValue(undefined);
  fetchRegions.mockReset().mockResolvedValue([{ code: "IN-KL", name: "Kerala", covered: true }]);
  fetchTaxonomy.mockReset().mockResolvedValue([
    { slug: "finance", name: "Finance", subsectors: [{ slug: "markets", name: "Stock market" }] },
    { slug: "sports", name: "Sports", subsectors: [] },
  ]);
  fetchProfessions.mockReset().mockResolvedValue([
    { group: "Finance", options: [{ slug: "trader", label: "Trader", lens: "markets", interests: ["finance"] }] },
  ]);
  fetchLanguages.mockReset().mockResolvedValue({
    languages: [{ code: "en", name: "English", native: "English" }, { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" }],
    default: ["en"],
  });
  fetchLenses.mockReset().mockResolvedValue([]);
});

describe("Onboarding — three steps of the reservation form", () => {
  it("collects state, then profession, then subjects, and saves them as one profile", async () => {
    render(<OnboardingPage />);
    // Covered states arrive from /regions after mount, as chips.
    await userEvent.click(await screen.findByRole("button", { name: "Kerala" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByRole("option", { name: "Trader" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Profession" }), "trader");
    expect(screen.getByText(/Reading:/)).toHaveTextContent("Reading: Markets");
    expect(screen.getByText(/ticked for you in the next step/)).toHaveTextContent("Business & Markets is ticked for you in the next step.");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));

    // Pre-set from the profession, then narrowed to a beat and widened by a subject.
    const biz = await screen.findByRole("switch", { name: /Business & Markets/ });
    expect(biz).toHaveAttribute("aria-checked", "true");
    expect(biz).toHaveTextContent("Pre-set from your profession");
    await userEvent.click(screen.getByRole("button", { name: "Stock market" }));
    await userEvent.click(screen.getByRole("switch", { name: /^Sports/ }));
    await userEvent.click(screen.getByRole("button", { name: "Build my feed" }));

    expect(saved()).toEqual({ lens: "markets", region: "IN", state: "IN-KL", interests: ["finance:markets", "sports"], languages: ["en"] });
    expect(router.push).toHaveBeenCalledWith("/feed");
  });

  // D2: Today is one front page for everyone. The profile makes the For you tab
  // and a state scope; it re-sorts nothing, so no step may say it "leads".
  it("promises For you and a state scope, never a re-sorted Today", async () => {
    render(<OnboardingPage />);
    expect(await screen.findByText(/Your state gets its own view on Today/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/leads with/);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/They make your For you tab/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/leads with/);
  });

  it("lets the reader skip from any step without saving anything", async () => {
    render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Skip for now" }));
    expect(saved()).toBeNull();
    expect(router.push).toHaveBeenCalledWith("/feed");
  });

  // Audit 2026-09-29 P1-8: Skip discarded the subjects just picked, so a reader
  // who would not type a name lost their For you.
  it("keeps what was picked when the reader skips, in this browser", async () => {
    render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("switch", { name: /^Sports/ }));
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    expect(saved()).toMatchObject({ interests: ["sports"], languages: ["en"] });
    expect(router.push).toHaveBeenCalledWith("/feed");
  });

  it("counts the step reached, where it was skipped and how it finished", async () => {
    const { unmount } = render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    unmount();
    render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.click(screen.getByRole("button", { name: "Build my feed" }));
    const words = track.mock.calls.map(([, p]) => p);
    expect(words).toEqual([
      { stage: "step", step: 1 }, { stage: "step", step: 2 }, { stage: "skip", step: 2 },
      { stage: "step", step: 1 }, { stage: "step", step: 2 }, { stage: "step", step: 3 }, { stage: "done", saved: "local" },
    ]);
    expect(track.mock.calls.every(([e]) => e === "Onboarding")).toBe(true);
  });

  it("goes back to an earlier step from the indicator, keeping the answer", async () => {
    render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Kerala" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(screen.getByRole("button", { name: /Where you are/ }));
    expect(screen.getByRole("button", { name: "Kerala" })).toHaveAttribute("aria-pressed", "true");
  });

  // Signed in, the account is saved too. When that fails the reader stays with
  // their answers and a way on — the old code swallowed the failure silently.
  it("keeps the answers and says so when the account could not be saved, then saves on a retry", async () => {
    useSession.mockReturnValue({ userId: "u", email: "asha@example.in" });
    setProfile.mockRejectedValueOnce(new Error("down"));
    render(<OnboardingPage />);
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Your name" }), "Asha");
    await screen.findByRole("option", { name: "Trader" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Profession" }), "trader");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("button", { name: "Build my feed" })).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: "Build my feed" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your account could not be saved");
    expect(router.push).not.toHaveBeenCalled();
    expect(saved()?.lens).toBe("markets");

    await userEvent.click(screen.getByRole("button", { name: "Build my feed" }));
    expect(setProfile).toHaveBeenLastCalledWith(expect.anything(), { name: "Asha", profession: "trader", state: null, languages: ["en"], consent: true });
    expect(router.push).toHaveBeenCalledWith("/feed");
  });
});
