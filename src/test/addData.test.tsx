import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DataCheck, MyAI } from "@/api/myai";
import { AddData } from "@/components/myai/AddData";
import i18n from "@/i18n";

const AI = { id: "a1", name: "Lao helper" } as MyAI;
const SUMMARY = { files: [], records: 1, card: null };

const report = (over: Partial<DataCheck> = {}): DataCheck => ({
  total: 1, ok: 1, problems: [],
  counts: { empty: 0, invalid: 0, duplicate_file: 0, duplicate_data: 0, long: 0 },
  languages: { lo: 1, th: 0, en: 0, other: 0 },
  ...over,
});

interface Call { url: URL; body: unknown }

function stub(answer: (url: URL, body: unknown) => unknown) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://x");
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
      calls.push({ url, body });
      return new Response(JSON.stringify(answer(url, body)));
    }),
  );
  return calls;
}

function open() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <AddData ai={AI} />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Add your own data", () => {
  it("checks a typed pair, saves it to manual.jsonl and clears the form", async () => {
    const calls = stub((url) => (url.pathname.endsWith("/check") ? report() : SUMMARY));
    open();
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), { target: { value: " ລາຄາ " } });
    fireEvent.change(screen.getByRole("textbox", { name: "Answer" }), { target: { value: "100 ກີບ" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Saved. Type the next one.")).toBeInTheDocument();
    const saved = calls.find((c) => c.url.pathname === "/api/myai/a1/dataset/records");
    expect(saved?.body).toMatchObject({
      file: "manual.jsonl",
      source_kind: "human",
      messages: [{ role: "user", content: "ລາຄາ" }, { role: "assistant", content: "100 ກີບ" }],
    });
    expect(screen.getByRole("textbox", { name: "Question" })).toHaveValue("");
  });

  it("asks before saving a question already in the data", async () => {
    const dup = report({ ok: 0, counts: { empty: 0, invalid: 0, duplicate_file: 0, duplicate_data: 1, long: 0 }, problems: [{ row: 1, problem: "duplicate_data" }] });
    const calls = stub((url) => (url.pathname.endsWith("/check") ? dup : SUMMARY));
    open();
    fireEvent.change(screen.getByRole("textbox", { name: "Question" }), { target: { value: "q" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Answer" }), { target: { value: "a" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Row 1: this question is already in the data")).toBeInTheDocument();
    expect(calls.some((c) => c.url.pathname.endsWith("/records"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Save anyway" }));
    await waitFor(() => expect(calls.some((c) => c.url.pathname.endsWith("/records"))).toBe(true));
  });

  it("previews a file with guessed columns, checks it and saves the rows that pass", async () => {
    const checked = report({
      total: 3, ok: 2,
      counts: { empty: 1, invalid: 0, duplicate_file: 0, duplicate_data: 0, long: 0 },
      languages: { lo: 0, th: 2, en: 0, other: 0 },
      problems: [{ row: 3, problem: "empty" }],
    });
    const calls = stub((url) => {
      if (url.searchParams.get("save")) return { kind: "table", sample: [], total: 3, report: checked, saved: 2, file: "import-faq.jsonl", summary: SUMMARY };
      if (url.searchParams.get("question")) return { kind: "table", columns: ["Question", "Answer"], sample: [], total: 3, report: checked };
      return { kind: "table", columns: ["Question", "Answer"], sample: [["สวัสดี", "สวัสดีครับ"]], guess: { question: 0, answer: 1 }, total: 3 };
    });
    open();
    const file = new File(["Question,Answer\n"], "faq.csv", { type: "text/csv" });
    fireEvent.change(screen.getByLabelText("Data file"), { target: { files: [file] } });
    expect(await screen.findByText("สวัสดีครับ")).toBeInTheDocument();
    expect(screen.getByText("3 rows in the file (first 5 shown).")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Question" })).toHaveValue("0");
    expect(screen.getByRole("combobox", { name: "Answer" })).toHaveValue("1");

    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Row 3: question or answer is empty")).toBeInTheDocument();
    expect(screen.getByText(/Fewer than half of the answers are in Lao/)).toBeInTheDocument();
    const check = calls.at(-1)!.url.searchParams;
    expect([check.get("question"), check.get("answer"), check.get("system"), check.get("filename")]).toEqual(["0", "1", "-1", "faq.csv"]);

    fireEvent.click(screen.getByRole("button", { name: "Save 2 rows" }));
    expect(await screen.findByText("Saved 2 rows in import-faq.jsonl.")).toBeInTheDocument();
    expect(calls.at(-1)!.url.searchParams.get("save")).toBe("true");
  });
});
