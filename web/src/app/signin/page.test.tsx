import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignInPage from "@/app/signin/page";

const requestMagicLink = vi.hoisted(() => vi.fn());
const verifyCode = vi.hoisted(() => vi.fn());
const saveSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/session", () => ({ requestMagicLink, verifyCode, saveSession, signInWithGoogle: vi.fn() }));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));
const params = vi.hoisted(() => new URLSearchParams());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useSearchParams: () => params, useRouter: () => ({ replace, push: vi.fn() }) }));

const EMAIL = "reader@example.com";

function emailField() {
  return screen.getByRole("textbox", { name: "Email" });
}
function submitButton() {
  return screen.getByRole("button", { name: /Email me a sign-in link|Sending/ });
}

async function submit(address = EMAIL) {
  await userEvent.type(emailField(), address);
  await userEvent.click(submitButton());
}

beforeEach(() => {
  requestMagicLink.mockReset().mockResolvedValue(undefined);
  verifyCode.mockReset();
  saveSession.mockReset();
  replace.mockReset();
  track.mockReset();
});

afterEach(() => {
  params.delete("next");
  window.sessionStorage.clear();
});

describe("Sign in — sending the link", () => {
  it("sends nothing without a usable address, and says what is wrong in words", async () => {
    render(<SignInPage />);
    await userEvent.click(submitButton());
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    await userEvent.type(emailField(), "r.k@example");
    await userEvent.click(submitButton());
    expect(screen.getByText("That address is missing its ending, like .com or .in.")).toBeInTheDocument();
    expect(emailField()).toHaveAttribute("aria-invalid", "true");
    expect(requestMagicLink).not.toHaveBeenCalled();
  });

  it("asks for a link for the address the reader entered", async () => {
    render(<SignInPage />);
    await submit();
    expect(requestMagicLink).toHaveBeenCalledWith(EMAIL, null, null);
  });

  it("locks the button while the request is in flight", async () => {
    let deliver: () => void = () => {};
    requestMagicLink.mockImplementation(
      () =>
        new Promise<void>((res) => {
          deliver = () => res();
        })
    );
    render(<SignInPage />);
    await submit();

    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    expect(requestMagicLink).toHaveBeenCalledTimes(1);

    await act(async () => deliver());
    expect(await screen.findByText("Check your inbox")).toBeInTheDocument();
  });
});

describe("Sign in — confirmation", () => {
  it("replaces the form with the address the link went to", async () => {
    render(<SignInPage />);
    await submit();

    expect(await screen.findByText("Check your inbox")).toBeInTheDocument();
    expect(screen.getByText(EMAIL)).toBeInTheDocument();
    // The form is gone — no second send, no confusion about whether it worked.
    expect(screen.queryByRole("textbox", { name: "Email" })).not.toBeInTheDocument();
  });
});

describe("Sign in — link sent", () => {
  // The API silently drops a second request inside 30 seconds, so "Send it
  // again" must not promise a link before then.
  it("holds Send it again for the server's 30-second cooldown, then sends another", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<SignInPage />);
      await submit();
      const again = await screen.findByRole("button", { name: /Send it again/ });
      expect(again).toBeDisabled();
      expect(again).toHaveTextContent("0:30");
      // One tick a second, each scheduled after the last renders.
      for (let i = 0; i < 30; i++) await act(async () => { vi.advanceTimersByTime(1000); });
      expect(again).toBeEnabled();
      await userEvent.click(again);
      expect(requestMagicLink).toHaveBeenCalledTimes(2);
      expect(await screen.findByText(/Another link is on its way/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("goes back to the form, address kept, to use a different email", async () => {
    render(<SignInPage />);
    await submit();
    await userEvent.click(await screen.findByRole("button", { name: "Use a different email" }));
    expect(emailField()).toHaveValue(EMAIL);
  });
});

// T-034 phase 2: the email carries a 6-digit code too, for a reader whose link
// opens on another device or in another browser.
describe("Sign in — the emailed code", () => {
  const codeField = () => screen.getByRole("textbox", { name: "6-digit code" });
  const codeButton = () => screen.getByRole("button", { name: /Sign in with the code|Checking/ });
  const SESSION = { session: { userId: "u1", email: EMAIL }, needsProfile: false };

  async function sendCode(code: string) {
    await submit();
    await userEvent.type(await screen.findByRole("textbox", { name: "6-digit code" }), code);
    await userEvent.click(codeButton());
  }

  it("offers a labelled code field once the link is sent, made for a one-time code", async () => {
    render(<SignInPage />);
    expect(screen.queryByRole("textbox", { name: "6-digit code" })).toBeNull();
    await submit();
    const field = await screen.findByRole("textbox", { name: "6-digit code" });
    expect(field).toHaveAttribute("inputmode", "numeric");
    expect(field).toHaveAttribute("autocomplete", "one-time-code");
    expect(field).toHaveAttribute("pattern", "[0-9]{6}");
    expect(screen.getByText("The email also has a 6-digit code. You can type it here instead of opening the link.")).toBeInTheDocument();
  });

  it("signs in by the path the link takes: saved, then on to where the reader was going", async () => {
    verifyCode.mockResolvedValue(SESSION);
    params.set("next", "/plus?from=ask-limit");
    render(<SignInPage />);
    await sendCode("123456");
    expect(verifyCode).toHaveBeenCalledWith(EMAIL, "123456", null);
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/plus?from=ask-limit"));
    expect(saveSession).toHaveBeenCalledWith(SESSION.session);
  });

  it("sends a new reader to set up their feed first, as the link does", async () => {
    verifyCode.mockResolvedValue({ ...SESSION, needsProfile: true });
    render(<SignInPage />);
    await sendCode("123456");
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/onboarding?next=%2Ffeed"));
  });

  it("keeps the digits of a pasted code, spaces dropped", async () => {
    verifyCode.mockResolvedValue(SESSION);
    render(<SignInPage />);
    await submit();
    await userEvent.click(await screen.findByRole("textbox", { name: "6-digit code" }));
    await userEvent.paste("123 456");
    await userEvent.click(codeButton());
    expect(verifyCode).toHaveBeenCalledWith(EMAIL, "123456", null);
  });

  it("takes digits only, and no more than six", async () => {
    render(<SignInPage />);
    await submit();
    await userEvent.type(await screen.findByRole("textbox", { name: "6-digit code" }), "12a-34 5678");
    expect(codeField()).toHaveValue("123456");
  });

  it("checks one guess at a time: a second Enter while the first is checked sends nothing", async () => {
    verifyCode.mockImplementation(() => new Promise(() => {}));
    render(<SignInPage />);
    await submit();
    await userEvent.type(await screen.findByRole("textbox", { name: "6-digit code" }), "123456");
    // Submitted twice as the form sees it; a disabled button alone does not stop a second submit event.
    fireEvent.submit(codeField().closest("form")!);
    fireEvent.submit(codeField().closest("form")!);
    expect(verifyCode).toHaveBeenCalledTimes(1);
  });

  it("puts the reader back in the code field after a failed check", async () => {
    verifyCode.mockRejectedValue(new Error("invalid or expired code", { cause: 401 }));
    render(<SignInPage />);
    await sendCode("123456");
    await screen.findByRole("alert");
    expect(document.activeElement).toBe(codeField());
  });

  it("says a code that is not six digits is not one, and sends nothing", async () => {
    render(<SignInPage />);
    await sendCode("12345");
    expect(screen.getByText("Enter the 6 digits from the email.")).toBeInTheDocument();
    expect(verifyCode).not.toHaveBeenCalled();
  });

  it("on a wrong or expired code, says so on the field and keeps what was typed", async () => {
    verifyCode.mockRejectedValue(new Error("invalid or expired code", { cause: 401 }));
    render(<SignInPage />);
    await sendCode("123456");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("That code is wrong or has expired.");
    expect(codeField()).toHaveAttribute("aria-invalid", "true");
    expect(codeField().getAttribute("aria-describedby")).toBe(alert.parentElement!.id);
    expect(codeField()).toHaveValue("123456");
    expect(codeButton()).toBeEnabled();
    expect(saveSession).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("on too many tries, says to try again later", async () => {
    verifyCode.mockRejectedValue(new Error("too many", { cause: 429 }));
    render(<SignInPage />);
    await sendCode("123456");
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many codes tried. Try again in an hour, or open the link in the email.");
  });

  it("on no connection, says to try again", async () => {
    verifyCode.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<SignInPage />);
    await sendCode("123456");
    expect(await screen.findByRole("alert")).toHaveTextContent("Prism could not be reached. Check your connection and try again.");
  });

  it("locks the button while the code is checked", async () => {
    let answer: () => void = () => {};
    verifyCode.mockImplementation(() => new Promise((res) => { answer = () => res(SESSION); }));
    render(<SignInPage />);
    await sendCode("123456");
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
    await act(async () => answer());
    expect(replace).toHaveBeenCalledWith("/feed");
  });
});

describe("Sign in — failure", () => {
  it("shows what the server said and keeps the form open to retry", async () => {
    requestMagicLink.mockRejectedValue(new Error("Too many sign-in attempts. Try in an hour."));
    render(<SignInPage />);
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("The link could not be sent");
    expect(screen.getByText("Too many sign-in attempts. Try in an hour.")).toBeInTheDocument();
    expect(screen.queryByText("Check your inbox")).not.toBeInTheDocument();
    expect(emailField()).toHaveValue(EMAIL);
    expect(submitButton()).toBeEnabled();
  });

  // A failed send must un-busy the button, or the reader's second attempt is
  // a dead click and the only way out is a page reload.
  it("lets the reader retry after a failed send", async () => {
    requestMagicLink.mockRejectedValueOnce(new Error("Mailer unavailable"));
    render(<SignInPage />);
    await submit();
    await screen.findByText("Mailer unavailable");

    await userEvent.click(submitButton());

    expect(requestMagicLink).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("Check your inbox")).toBeInTheDocument();
  });
});

// Audit 2026-09-29 P1-7: on a phone the reason to sign up was hidden, and a
// reader a story's gate sent here was greeted as a returning one.
describe("Sign in — why an account", () => {
  it("says what an account adds at every width, counted from the caps (per visit without one)", () => {
    render(<SignInPage />);
    const adds = screen.getByText("An account adds").parentElement!;
    expect(adds).not.toHaveClass("hidden");
    expect(adds).toHaveTextContent("10 questions a day in Ask, instead of 3 a visit without an account");
    expect(adds).toHaveTextContent("10 closer readings a day, instead of 3 a visit without an account");
  });

  it("greets a reader a story sent here as new, and anyone else as signing in", () => {
    params.set("next", "/story/e1");
    const { unmount } = render(<SignInPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Keep reading, free");
    expect(screen.getByText("An account is free. We email you a one-time link; no password.")).toBeInTheDocument();
    unmount();
    params.delete("next");
    render(<SignInPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sign in to Prism");
  });

  // Asked for vs used: without this the mail that never arrived is invisible (§2.5).
  it("counts a link asked for, and not one that failed to send", async () => {
    requestMagicLink.mockRejectedValueOnce(new Error("Mailer unavailable"));
    render(<SignInPage />);
    await submit();
    await screen.findByText("Mailer unavailable");
    expect(track).not.toHaveBeenCalled();
    await userEvent.click(submitButton());
    await screen.findByText("Check your inbox");
    expect(track).toHaveBeenCalledWith("Sign in", { stage: "sent", method: "link" });
  });
});

describe("Sign in — the way out", () => {
  it("goes back to the story a gate sent the reader from, otherwise to the chart", () => {
    params.set("next", "/story/e1");
    const { unmount } = render(<SignInPage />);
    expect(screen.getByRole("link", { name: /back to the story/i })).toHaveAttribute("href", "/story/e1");
    unmount();
    params.delete("next");
    render(<SignInPage />);
    expect(screen.getByRole("link", { name: /keep reading/i })).toHaveAttribute("href", "/feed");
  });

  // T-046: the way out draws its arrow as an icon, never a text glyph, and on
  // the side it points: back arrows lead, the forward arrow trails.
  it("draws the way-out arrow as an icon on the side it points, on the form and while the reader waits", async () => {
    params.set("next", "/story/e1");
    const { unmount } = render(<SignInPage />);
    const before = screen.getByRole("link", { name: "Back to the story without an account" });
    expect(before.firstChild?.nodeName).toBe("svg");
    await submit();
    const waiting = await screen.findByRole("link", { name: "Back to the story while you wait" });
    expect(waiting.firstChild?.nodeName).toBe("svg");
    unmount();
    params.delete("next");
    render(<SignInPage />);
    await submit();
    const today = await screen.findByRole("link", { name: "Open Today while you wait" });
    expect(today.lastChild?.nodeName).toBe("svg");
  });
});

// REGRESSION (founder, 2026-09-20): a reader sent to sign in from /plus came
// back to the chart, not to the purchase they were making. The destination
// must ride every exit: the magic-link email (a new tab) and Google's callback
// (this tab, via what the page remembered).
describe("Sign in — the way back", () => {
  it("sends the destination with the link request and remembers it for this tab", async () => {
    params.set("next", "/plus?from=ask-limit");
    render(<SignInPage />);
    await submit();
    expect(requestMagicLink).toHaveBeenCalledWith(EMAIL, "/plus?from=ask-limit", null);
    expect(window.sessionStorage.getItem("prism.next.v1")).toBe("/plus?from=ask-limit");
  });

  it("never remembers a destination off the site", async () => {
    params.set("next", "https://evil.example/");
    render(<SignInPage />);
    await submit();
    expect(requestMagicLink).toHaveBeenCalledWith(EMAIL, null, null);
    expect(window.sessionStorage.getItem("prism.next.v1")).toBeNull();
  });
});

describe("Sign in — a visit that came by a founder link", () => {
  it("sends the link's code with the request, so the email link can carry it to the tab it opens", async () => {
    sessionStorage.setItem("prism.link", "k3f9qa");
    render(<SignInPage />);
    await submit();
    expect(requestMagicLink).toHaveBeenCalledWith(EMAIL, null, "k3f9qa");
  });
});

describe("Sign in — a mistyped domain (04 P2-8)", () => {
  it.each([
    ["asha@gmial.com", "asha@gmail.com"],
    ["asha@gmai.com", "asha@gmail.com"],
    ["asha@gmail.co", "asha@gmail.com"],
    ["asha@GMAIL.CON", "asha@gmail.com"],
    ["asha@yahoo.co", "asha@yahoo.com"],
    ["asha@hotmial.com", "asha@hotmail.com"],
  ])("suggests the fix for %s, and one tap takes it", async (typed, fixed) => {
    render(<SignInPage />);
    await userEvent.type(emailField(), typed);
    await userEvent.click(screen.getByRole("button", { name: fixed }));
    expect(emailField()).toHaveValue(fixed);
    expect(screen.queryByText(/Did you mean/)).toBeNull();
  });

  it("suggests nothing for an address it has no reason to doubt, and never changes one by itself", async () => {
    render(<SignInPage />);
    await userEvent.type(emailField(), "asha@gmail.com");
    expect(screen.queryByText(/Did you mean/)).toBeNull();
    await userEvent.clear(emailField());
    await userEvent.type(emailField(), "asha@gmial.com");
    await userEvent.click(submitButton());
    expect(requestMagicLink).toHaveBeenCalledWith("asha@gmial.com", null, null);
  });
});
