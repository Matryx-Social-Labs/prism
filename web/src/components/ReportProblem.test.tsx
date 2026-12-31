import { act, fireEvent, render, screen } from "@testing-library/react";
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
  const versions = [{ replaced_at: snapshot, title: null, summary: null, brief: null }];
  const view = (title: string, tied = false) => <ReportProblem path="/story/e1" context={{
    sources: [{ ...report, title }], versions: tied ? [...versions, ...versions] : versions,
  }} />;
  const { rerender } = render(view(report.title));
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
  const send = screen.getByRole("button", { name: "Send the complaint" });
  expect(send).toBeDisabled();
  fireEvent.click(send);
  expect(fileGrievance).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("checkbox"));
  let refuse!: (reason: Error) => void;
  vi.mocked(fileGrievance).mockImplementationOnce(() => new Promise((_, reject) => { refuse = reject; }));
  vi.mocked(fileGrievance).mockRejectedValue(new Error("Try again."));
  await userEvent.click(send);
  rerender(view("Changed while sending", true));
  expect(screen.getByRole("region")).toHaveTextContent("Original headline");
  await act(async () => refuse(new Error("Try again.")));
  expect(fileGrievance).toHaveBeenCalledTimes(1);
  expect(fileGrievance).toHaveBeenCalledWith(expect.objectContaining({
    body: `Check the date.\n\nReport: Outlet · Original headline [a1]\nEarlier reading replaced: ${snapshot}`,
    subject_url: "/story/e1",
  }));
  const first = vi.mocked(fileGrievance).mock.calls[0][0];
  rerender(view("Updated headline", true));
  expect(screen.getByRole("region")).toHaveTextContent("Original headline");
  expect(screen.queryByText(/Updated headline/)).toBeNull();
  const retry = screen.getByRole("button", { name: "Retry submission" });
  expect(retry).toHaveFocus();
  await userEvent.click(retry);
  expect(vi.mocked(fileGrievance).mock.calls[1][0]).toEqual(first);
  await click("Edit");
  await click("Review complaint");
  expect(screen.getByLabelText("Reading")).toHaveFocus();
  await userEvent.selectOptions(screen.getByLabelText("Reading"), "");
  await click("Review complaint");
  expect(screen.getByRole("region")).toHaveTextContent("Updated headline");
  expect(screen.queryByText(snapshot)).toBeNull();
  expect(screen.getByRole("button", { name: "Send the complaint" })).toBeDisabled();
  await userEvent.click(screen.getByRole("checkbox"));
  vi.mocked(fileGrievance).mockReturnValue(new Promise(() => {}));
  await userEvent.dblClick(screen.getByRole("button", { name: "Send the complaint" }));
  expect(fileGrievance).toHaveBeenCalledTimes(3);
  expect(vi.mocked(fileGrievance).mock.calls[2][0].body).toBe("Check the date.\n\nReport: Outlet · Updated headline [a1]");
});
