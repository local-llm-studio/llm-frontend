import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { CanvasDoc } from "@/api/canvas";
import { CanvasPanel } from "@/components/chat/CanvasPanel";
import i18n from "@/i18n";
import { lineDiff } from "@/lib/lineDiff";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const doc = (texts: string[]): CanvasDoc => ({
  id: "cv1",
  chat_id: "c1",
  title: "Plan",
  language: "md",
  updated_at: "",
  versions: texts.map((text, i) => ({ text, note: i ? `edit ${i}` : "", created_at: "" })),
});

function renderPanel(c: CanvasDoc) {
  const posts: { url: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      posts.push({ url, body: JSON.parse(String(init?.body ?? "{}")) });
      return new Response(JSON.stringify(doc([...c.versions.map((v) => v.text), "new"])));
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CanvasPanel canvas={c} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return posts;
}

describe("canvas (Phase 12 item 96)", () => {
  it("compares versions line by line", () => {
    expect(lineDiff("a\nb\nc", "a\nB\nc")).toEqual([
      { text: "a", kind: "same" },
      { text: "b", kind: "removed" },
      { text: "B", kind: "added" },
      { text: "c", kind: "same" },
    ]);
  });

  it("edits the current version, saves it as a new one, and shows the changes of a version", async () => {
    const posts = renderPanel(doc(["one\ntwo", "one\n2"]));
    const editor = screen.getByRole("textbox", { name: "Canvas text" });
    expect(editor).toHaveValue("one\n2"); // the last version is current
    fireEvent.change(editor, { target: { value: "one\n2\nthree" } });
    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save as new version" }));
    await waitFor(() => expect(posts[0]).toEqual({ url: "/api/canvases/cv1/versions", body: { text: "one\n2\nthree", note: "" } }));
    fireEvent.click(screen.getByRole("button", { name: "Changes" }));
    expect(screen.getByLabelText("Changes").textContent).toContain("- two");
  });

  it("asks the AI with the instruction, saving unsaved edits first", async () => {
    const posts = renderPanel(doc(["draft"]));
    fireEvent.change(screen.getByRole("textbox", { name: "Canvas text" }), { target: { value: "draft!" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Ask AI to change" }), { target: { value: "add a table" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask AI to change" }));
    await waitFor(() => expect(posts.map((p) => p.url)).toEqual(["/api/canvases/cv1/versions", "/api/canvases/cv1/revise"]));
    expect(posts[1].body).toEqual({ instruction: "add a table" });
  });
});
