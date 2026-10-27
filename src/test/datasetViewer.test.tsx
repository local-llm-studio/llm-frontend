import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DatasetPage, MyAI } from "@/api/myai";
import { DatasetBrowser, DatasetViewerButton } from "@/components/myai/DatasetViewer";
import { DataPage } from "@/pages/DataPage";
import { useUi } from "@/stores/ui";
import i18n from "@/i18n";

const AI = { id: "a1", name: "Lao helper" } as MyAI;

const row = (line: number, q: string, a: string, problem: string | null = null, duplicate_of: number | null = null) => ({
  line, messages: [{ role: "user", content: q }, { role: "assistant", content: a }], raw: null,
  meta: { source_kind: "compare", source_model: "qwen3:4b" }, problem, duplicate_of, truncated: false,
});

function stub(pages: (url: URL) => DatasetPage) {
  const urls: URL[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      const url = new URL(input, "http://x");
      urls.push(url);
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url.pathname === "/api/myai")
        return json({ root: "E:/m", items: [AI, { ...AI, id: "a2", name: "Thai helper" }] });
      if (url.pathname === "/api/myai/a2/dataset/view") return json({ files: [] });
      if (url.pathname === "/api/myai/a1/dataset/view")
        return json({ files: [{ name: "train", kind: "split", bytes: 10 }, { name: "collected.jsonl", kind: "source", bytes: 5 }] });
      return json(pages(url));
    }),
  );
  return urls;
}

const page = (over: Partial<DatasetPage>): DatasetPage => ({
  file: "train", total: 60, matches: 60, offset: 0, limit: 10, problems: {}, rows: [], ...over,
});

function renderWith(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const open = () => renderWith(<DatasetBrowser ai={AI} />);

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Data viewer", () => {
  it("opens the last split first, pages through it and shows a whole conversation", async () => {
    const urls = stub((u) =>
      page({
        offset: Number(u.searchParams.get("offset")),
        rows: [row(Number(u.searchParams.get("offset")) + 1, "ສະບາຍດີ", "ສະບາຍດີ ຍິນດີຕ້ອນຮັບ")],
      }),
    );
    open();
    expect(await screen.findByText("60 of 60 rows")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "File" })).toHaveValue("train");
    expect(screen.getByText("1–10 of 60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("11–20 of 60");
    expect(urls.at(-1)?.searchParams.get("offset")).toBe("10");
    const details = screen.getByRole("button", { name: "Show the whole conversation of line 11" });
    fireEvent.click(details);
    expect(details).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("qwen3:4b")).toBeInTheDocument();
    expect(screen.getAllByText("Compare").length).toBeGreaterThan(0);
  });

  it("searches after typing stops, filters problems and starts again at the first page", async () => {
    const urls = stub((u) =>
      page({
        file: "collected.jsonl",
        offset: Number(u.searchParams.get("offset")),
        problems: { duplicate: 1, too_long: 1 },
        rows: [row(1, "q", "a"), row(3, "q", "a", "duplicate", 1)],
      }),
    );
    open();
    await screen.findByText("60 of 60 rows");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("11–20 of 60");
    fireEvent.change(screen.getByRole("combobox", { name: "File" }), { target: { value: "collected.jsonl" } });
    await waitFor(() => expect(urls.at(-1)?.pathname).toBe("/api/myai/a1/dataset/view/collected.jsonl"));
    expect(urls.at(-1)?.searchParams.get("offset")).toBe("0");
    expect(await screen.findByText("Duplicate of line 1")).toBeInTheDocument();
    expect(screen.getByText("Duplicates: 1")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search text" }), { target: { value: " ຍິນດີ " } });
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("q")).toBe("ຍິນດີ"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Only rows with a problem" }));
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("problems")).toBe("true"));
    fireEvent.change(screen.getByRole("combobox", { name: "Language of the answer" }), { target: { value: "th" } });
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("lang")).toBe("th"));
    expect(urls.at(-1)?.searchParams.get("offset")).toBe("0");
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
  });
});

describe("Correcting rows", () => {
  it("a source row is edited and saved; the split has no edit buttons", async () => {
    const sent: { method: string; url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string, init?: RequestInit) => {
        const url = new URL(input, "http://x");
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (init?.method === "PUT" || init?.method === "POST") {
          sent.push({ method: init.method, url: url.pathname, body: JSON.parse(String(init.body)) });
          return json({ files: [], records: 1, card: null });
        }
        if (url.pathname === "/api/myai/a1/dataset/view")
          return json({ files: [{ name: "train", kind: "split", bytes: 10 }, { name: "manual.jsonl", kind: "source", bytes: 5 }] });
        return json(page({ file: url.pathname.split("/").pop(), total: 1, matches: 1, rows: [row(3, "ລາຄາ", "100")] }));
      }),
    );
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Show the whole conversation of line 3" }));
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument(); // the split is read only
    fireEvent.change(screen.getByRole("combobox", { name: "File" }), { target: { value: "manual.jsonl" } });
    fireEvent.click(await screen.findByRole("button", { name: "Show the whole conversation of line 3" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const boxes = screen.getAllByRole("textbox");
    fireEvent.change(boxes[boxes.length - 1], { target: { value: "100 ກີບ" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent[0]).toMatchObject({ method: "PUT", url: "/api/myai/a1/dataset/view/manual.jsonl/3" }));
    expect(sent[0].body).toEqual({
      original: [{ role: "user", content: "ລາຄາ" }, { role: "assistant", content: "100" }],
      messages: [{ role: "user", content: "ລາຄາ" }, { role: "assistant", content: "100 ກີບ" }],
    });
    fireEvent.click(await screen.findByRole("button", { name: "Delete row" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(sent[1]).toMatchObject({ method: "POST", url: "/api/myai/a1/dataset/view/manual.jsonl/3/delete" }));
  });
});

describe("Training data page", () => {
  it("View data in My AI opens the page on that AI; another AI can be picked", async () => {
    stub(() => page({ rows: [row(1, "q", "a")] }));
    renderWith(<DatasetViewerButton ai={AI} />);
    fireEvent.click(screen.getByRole("button", { name: "View data" }));
    expect(useUi.getState()).toMatchObject({ page: "data", mode: "studio", dataAiId: "a1" });
    renderWith(<DataPage />);
    expect(await screen.findByText("60 of 60 rows")).toBeInTheDocument();
    const pick = screen.getByRole("combobox", { name: "AI" });
    expect(pick).toHaveValue("a1");
    fireEvent.change(pick, { target: { value: "a2" } });
    expect(await screen.findByText("No training data yet.")).toBeInTheDocument();
    expect(useUi.getState().dataAiId).toBe("a2");
  });
});
