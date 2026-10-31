import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MyAI } from "@/api/myai";
import { DataBackups } from "@/components/myai/DataBackups";
import { DataHealth } from "@/components/myai/DataHealth";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("copies of the data", () => {
  it("lists the copies taken before big changes and puts one back", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        if (url.endsWith("/backups"))
          return new Response(JSON.stringify([{ name: "20261031-120000-000000-remove_file", reason: "remove_file", at: "2026-10-31T12:00:00", files: 2, rows: 40 }]));
        return new Response(JSON.stringify({ backup: "x", summary: {} }));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DataBackups ai={{ id: "a1" } as MyAI} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/Before removing a file · .* · 40 rows/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    expect(await screen.findByText("Restored.")).toBeInTheDocument();
    expect(calls).toContainEqual({ url: "/api/myai/a1/dataset/backups/20261031-120000-000000-remove_file/restore", method: "POST" });
  });
});

describe("health of the data", () => {
  it("shows the amount, the answers' languages, repeats and what to do", async () => {
    const health = {
      rows: 7, truncated: false, languages: { lo: 2, th: 4, en: 1, other: 0 }, lengths: { "≤50": 6, "51–200": 1 },
      files: { "manual.jsonl": 7 }, repeated: 1, duplicates: 2, near: { checked: true, count: 1, examples: [{ a: "ລາຄາ", b: "ລາຄາບໍ" }] },
      short: { count: 0, examples: [] },
      tips: [{ code: "few_rows", rows: 7, min: 100 }, { code: "few_lao", lao: 2, rows: 7 }],
    };
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) =>
      new Response(JSON.stringify(url.endsWith("/dedupe") ? { removed: 2, backup: "20261031-120000-000000-dedupe", summary: {} } : url.endsWith("/restore") ? { backup: null, summary: {} } : url.endsWith("/backups") ? [] : url.includes("base-models") ? [] : health)),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DataHealth ai={{ id: "a1" } as MyAI} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("7 conversations in 1 files.")).toBeInTheDocument();
    expect(screen.getByText(/Thai 4 \(57%\)/)).toBeInTheDocument();
    expect(screen.getByText(/Only 2 of 7 answers are in Lao/)).toBeInTheDocument();
    expect(screen.getByText("“ລາຄາ” ≈ “ລາຄາບໍ”")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove 2 exact repeats" }));
    expect(await screen.findByText("Removed 2 repeats")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("The repeats are back.")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/myai/a1/dataset/backups/20261031-120000-000000-dedupe/restore")).toBe(true);
    expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith("/api/myai/a1/dataset/dedupe") && init?.method === "POST")).toBe(true);
  });
});
