import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MessageAttachments, PendingChips, isLongPaste, pastedFiles, useComposerFiles } from "@/components/chat/Attachments";
import i18n from "@/i18n";

const LONG = "line\n".repeat(50);

function Composer() {
  const files = useComposerFiles();
  return (
    <div>
      <input type="file" multiple aria-label="Attach files" onChange={(e) => e.target.files?.length && files.add(e.target.files)} />
      <PendingChips files={files.files} onRemove={files.remove} onEdit={files.editPasted} />
      <button type="button" onClick={() => files.addPasted(LONG)}>paste</button>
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

  it("an image opens in the app's viewer, not as a bare file in a new tab", () => {
    render(<MessageAttachments items={[{ id: "i1", kind: "image", filename: "cat.png", mime: "image/png", size: 2048, text_chars: 0, message_id: "m" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Open the picture" }));
    const viewer = screen.getByRole("dialog");
    expect(viewer.querySelector("img")).toHaveAttribute("src", "/api/attachments/i1");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("paste into the composer", () => {
  const clipboard = (files: File[], text = "") =>
    ({ files: Object.assign(files, { item: (i: number) => files[i] }), getData: (type: string) => (type === "text/plain" ? text : "") }) as unknown as DataTransfer;

  it("attaches a pasted screenshot with a real name, and copied files as they are", () => {
    const shot = new File(["x"], "image.png", { type: "image/png" });
    const doc = new File(["y"], "report.pdf", { type: "application/pdf" });
    const out = pastedFiles(clipboard([shot, doc]), new Date("2026-10-09T01:02:03Z"));
    expect(out.map((f) => f.name)).toEqual(["pasted-20261009010203.png", "report.pdf"]);
    expect(out[0].type).toBe("image/png");
  });

  it("pastes text as text when the clipboard also has text", () => {
    expect(pastedFiles(clipboard([new File(["x"], "image.png", { type: "image/png" })], "Hello"))).toEqual([]);
    expect(pastedFiles(clipboard([]))).toEqual([]);
    expect(pastedFiles(null)).toEqual([]);
  });
});

describe("long pasted text", () => {
  it("is long from 2000 characters or 40 lines", () => {
    expect(isLongPaste("x".repeat(1999))).toBe(false);
    expect(isLongPaste("x".repeat(2000))).toBe(true);
    expect(isLongPaste("a\n".repeat(39))).toBe(true);
    expect(isLongPaste("short")).toBe(false);
  });

  it("becomes a Pasted card sent as a .txt file, and editing it uploads the new text", async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    let n = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body });
        if (init?.method === "DELETE") return new Response(JSON.stringify({ deleted: "x" }));
        n += 1;
        return new Response(JSON.stringify({ id: `p${n}`, kind: "document", filename: "pasted.txt", mime: "text/plain", size: 9, text_chars: 9, message_id: null }));
      }),
    );
    render(<Composer />);
    fireEvent.click(screen.getByRole("button", { name: "paste" }));
    expect(await screen.findByText("Pasted")).toBeInTheDocument();
    expect(screen.getByTestId("ids").textContent).toBe("p1");
    expect(calls[0].url).toMatch(/filename=pasted-\d{14}-\d+\.txt$/);
    expect(await (calls[0].body as File).text()).toBe(LONG);

    fireEvent.click(screen.getByRole("button", { name: "Edit pasted text" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Pasted text" }), { target: { value: "edited" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByTestId("ids").textContent).toBe("p2"));
    expect(calls.some((c) => c.method === "DELETE" && c.url === "/api/attachments/p1")).toBe(true);
    expect(await (calls.at(-1)!.body as File).text()).toBe("edited");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
