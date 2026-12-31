import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { ReportProblem } from "@/components/ReportProblem";
import { fileGrievance } from "@/lib/grievance";

vi.mock("@/lib/grievance", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/grievance")>(), fileGrievance: vi.fn(),
}));

test("reviews the selected report and authorized snapshot in the complaint body and guards duplicate submissions", async () => {
  const snapshot = "2026-01-01T00:00:00Z";
  const report = { article_id: "a1", title: "Original headline", source_name: "Outlet", source_slug: "outlet", url: null, funding: null, published_at: null };
  render(<ReportProblem path="/story/e1" context={{ sources: [report], versions: [{ replaced_at: snapshot, title: null, summary: null, brief: null }] }} />);
  const click = (name: string) => userEvent.click(screen.getByRole("button", { name }));
  await click("A fact is wrong");
  await userEvent.selectOptions(screen.getByLabelText("What is it about?"), "A fact is wrong");
  await userEvent.selectOptions(screen.getByLabelText("Attach an outlet report"), "a1");
  await userEvent.selectOptions(screen.getByLabelText("Reading"), snapshot);
  await userEvent.type(screen.getByLabelText("What is wrong"), "Check the date.");
  await userEvent.type(screen.getByLabelText("Your email"), "reader@example.test");
  await click("Review complaint");
  expect(screen.getByRole("region", { name: "Review your complaint" })).toHaveTextContent(snapshot);
  expect(fileGrievance).not.toHaveBeenCalled();
  vi.mocked(fileGrievance).mockReturnValue(new Promise(() => {}));
  await userEvent.dblClick(screen.getByRole("button", { name: "Send the complaint" }));
  expect(fileGrievance).toHaveBeenCalledTimes(1);
  expect(fileGrievance).toHaveBeenCalledWith(expect.objectContaining({
    body: `Check the date.\n\nReport: Outlet · Original headline [a1]\nEarlier reading replaced: ${snapshot}`,
    subject_url: "/story/e1",
  }));
});
