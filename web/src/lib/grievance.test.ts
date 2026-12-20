import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL } from "@/lib/api";
import { fetchGrievanceReport, fileGrievance, grievanceHref, recordPath } from "@/lib/grievance";
import { GRIEVANCE_OFFICER } from "@/lib/legal";
import { ORGANIZATION } from "@/lib/seo";

afterEach(() => vi.unstubAllGlobals());

const input = { email: "a@example.test", category: "A fact is wrong" as const, body: "The date is wrong.", name: "", subject_url: "", website: "" };
// The typed client hands fetch one Request (T-032 phase 5): the last one is kept to read back.
let sent: Request | undefined;
const answer = (status: number, body: unknown) =>
  vi.fn(async (r: Request) => {
    sent = r;
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
const nextOf = (r: Request) => (r as unknown as { next?: { revalidate: number } }).next;

describe("the grievance client", () => {
  it("addresses the form with the kind and the record filled in", () => {
    const href = new URL(grievanceHref("A fact is wrong", "/story/abc"), "https://www.readprism.news");
    expect([href.pathname, href.searchParams.get("kind"), href.searchParams.get("record"), href.hash]).toEqual(["/grievance", "A fact is wrong", "/story/abc", "#complain"]);
    expect(grievanceHref("Something else")).toBe("/grievance?kind=Something+else#complain");
  });

  it("prefills only a path on this site", () => {
    expect(recordPath("/story/abc")).toBe("/story/abc");
    for (const v of ["//evil.example/x", "https://evil.example/x", "javascript:alert(1)", undefined, ["/story/a"]]) expect(recordPath(v)).toBe("");
  });

  it("returns the reference, and turns every refusal into a sentence with a way on", async () => {
    vi.stubGlobal("fetch", answer(201, { ref: "PG-20260929-7K3Q", acknowledged: true, decide_by: "2026-10-14T08:30:00Z" }));
    expect((await fileGrievance(input)).ref).toBe("PG-20260929-7K3Q");
    expect([sent!.url, sent!.method, sent!.credentials, sent!.headers.get("Content-Type"), sent!.headers.get("Authorization"), await sent!.clone().text()])
      .toEqual([`${API_URL}/api/v1/grievances`, "POST", "same-origin", "application/json", null, JSON.stringify(input)]);

    vi.stubGlobal("fetch", answer(429, { detail: "Too many complaints from this connection today." }));
    await expect(fileGrievance(input)).rejects.toThrow("Too many complaints from this connection today.");

    vi.stubGlobal("fetch", answer(422, { detail: [{ loc: ["body", "email"], msg: "bad" }] }));
    await expect(fileGrievance(input)).rejects.toThrow(/Check the email address/);

    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await expect(fileGrievance(input)).rejects.toThrow(/could not be reached\. Write to grievance@readprism\.news/);

    vi.stubGlobal("fetch", answer(500, "<html>Internal Server Error</html>"));
    await expect(fileGrievance(input)).rejects.toMatchObject({ message: "Your complaint could not be sent. Write to grievance@readprism.news instead." });
  });

  it("reads the monthly report on a five-minute clock, and anything but a report is null", async () => {
    const report = { since: "2026-09", decide_within_days: 15, months: [{ month: "2026-12", received: 2, resolved: 1, rejected: 0, open: 1, median_days: 3 }] };
    vi.stubGlobal("fetch", answer(200, report));
    await expect(fetchGrievanceReport()).resolves.toEqual(report);
    expect([sent!.url, sent!.method, sent!.cache, nextOf(sent!)]).toEqual([`${API_URL}/api/v1/grievances/report`, "GET", "default", { revalidate: 300 }]);

    // A failed count throws, so a refresh fails and the cache keeps the last good page (the page catches at build only).
    vi.stubGlobal("fetch", answer(500, { detail: "down" }));
    await expect(fetchGrievanceReport()).rejects.toThrow("500");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await expect(fetchGrievanceReport()).rejects.toThrow("offline");
  });

  it("tells search and answer engines who the Grievance Officer is (Organization JSON-LD)", () => {
    expect(ORGANIZATION.contactPoint).toContainEqual({ "@type": "ContactPoint", contactType: "grievance", name: GRIEVANCE_OFFICER.name, email: "grievance@readprism.news" });
  });
});
