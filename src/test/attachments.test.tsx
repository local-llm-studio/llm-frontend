import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AttachButton, MessageAttachments, PendingChips, useComposerFiles } from "@/components/chat/Attachments";
import i18n from "@/i18n";

function Composer() {
  const files = useComposerFiles();
  return (
    <div>
      <AttachButton onFiles={files.add} />
      <PendingChips files={files.files} onRemove={files.remove} />
      <output data-testid="ids">{files.ids.join(",")}</output>
      <output data-testid="busy">{String(files.uploading)}</output>
    </div>
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

describe("composer attachments", () => {
  it("uploads each file as the raw body, shows chips, and removes on request", async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body });
        if (url.startsWith("/api/attachments?filename=notes"))
          return new Response(JSON.stringify({ id: "a1", kind: "document", filename: "notes.txt", mime: "text/plain", size: 5, text_chars: 5, message_id: null }));
        if (url.startsWith("/api/attachments?filename=bad"))
          return new Response(JSON.stringify({ error: { code: "FILE_TYPE_NOT_SUPPORTED", params: { ext: ".exe" } } }), { status: 400 });
        return new Response(JSON.stringify({ deleted: "a1" }));
      }),
    );
    render(<Composer />);
    const notes = new File(["hello"], "notes.txt", { type: "text/plain" });
    const bad = new File(["MZ"], "bad.exe");
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Attach files", { selector: "input" }), { target: { files: [notes, bad] } });
    });
    expect(await screen.findByText("5 characters of text")).toBeInTheDocument();
    expect(await screen.findByText(".exe files are not supported here.")).toBeInTheDocument();
    expect(screen.getByTestId("ids").textContent).toBe("a1");
    expect(calls[0].body).toBe(notes);
    fireEvent.click(screen.getByRole("button", { name: "Remove notes.txt" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url === "/api/attachments/a1")).toBe(true));
    expect(screen.getByTestId("ids").textContent).toBe("");
  });

  it("shows images as thumbnails and documents as download chips on a message", () => {
    render(
      <MessageAttachments
        items={[
          { id: "i1", kind: "image", filename: "cat.png", mime: "image/png", size: 2048, text_chars: 0, message_id: "m" },
          { id: "d1", kind: "document", filename: "plan.pdf", mime: "application/pdf", size: 4096, text_chars: 100, message_id: "m" },
        ]}
      />,
    );
    expect(screen.getByAltText("cat.png")).toHaveAttribute("src", "/api/attachments/i1");
    expect(screen.getByText("plan.pdf").closest("a")).toHaveAttribute("download", "plan.pdf");
  });
});
