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
  file: "train", total: 60, matches: 60, offset: 0, limit: 25, problems: {}, rows: [], ...over,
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
    expect(screen.getByRole("combobox")).toHaveValue("train");
    expect(screen.getByText("1–25 of 60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("26–50 of 60");
    expect(urls.at(-1)?.searchParams.get("offset")).toBe("25");
    const details = screen.getByRole("button", { name: "Show the whole conversation of line 26" });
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
    await screen.findByText("26–50 of 60");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "collected.jsonl" } });
    await waitFor(() => expect(urls.at(-1)?.pathname).toBe("/api/myai/a1/dataset/view/collected.jsonl"));
    expect(urls.at(-1)?.searchParams.get("offset")).toBe("0");
    expect(await screen.findByText("Duplicate of line 1")).toBeInTheDocument();
    expect(screen.getByText("Duplicates: 1")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search text" }), { target: { value: " ຍິນດີ " } });
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("q")).toBe("ຍິນດີ"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Only rows with a problem" }));
    await waitFor(() => expect(urls.at(-1)?.searchParams.get("problems")).toBe("true"));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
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
