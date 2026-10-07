import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { ReviewPage } from "@/pages/ReviewPage";

const answer = {
  id: "a1",
  chat_id: "c1",
  parent_id: "u1",
  role: "assistant",
  content: "Paris",
  status: "complete",
  model: "m:1b",
  provider: "ollama",
  duration_ms: 1,
  tokens_per_sec: null,
  prompt_tokens: null,
  completion_tokens: null,
  rating: -1,
  error_code: null,
  corrections_used: null,
  created_at: "2026-10-08T00:00:00Z",
};

const correction = {
  id: "k1",
  message_id: null,
  chat_id: null,
  chat_title: null,
  question: "ສະບາຍດີ ແປວ່າ?",
  original_answer: "",
  corrected_answer: "Hello",
  kind: "wrong_translation",
  note: "",
  enabled: true,
  model: null,
  provider: null,
  created_at: "2026-10-08T00:00:00Z",
  updated_at: "2026-10-08T00:00:00Z",
};

type Call = { url: string; method: string; body: unknown };

function stubApi() {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
      if (url.startsWith("/api/review/queue"))
        return json([{ message: answer, question: "Capital of Laos?", chat_id: "c1", chat_title: "Geo" }]);
      if (url.startsWith("/api/corrections") && method === "GET") return json([correction]);
      if (url === "/api/dataset/export") return json({ filename: "d.jsonl", mime: "application/jsonl", content: "", count: 0 });
      return json({ ...correction, id: "new" });
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ReviewPage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Review page", () => {
  it("lists answers rated bad and saves a correction for one", async () => {
    const calls = stubApi();
    renderPage();
    expect(await screen.findByText("Capital of Laos?")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "To correct (1)" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "Correct the answer" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Correct answer" }), { target: { value: "Vientiane" } });
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/corrections" && c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      message_id: "a1",
      corrected_answer: "Vientiane",
      kind: "wrong_answer",
      note: "",
    });
  });

  it("shows corrections and switches one off", async () => {
    const calls = stubApi();
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Corrected answers" }));
    expect(await screen.findByText("ສະບາຍດີ ແປວ່າ?")).toBeInTheDocument();
    expect(screen.getByText("Chat deleted")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Use when chatting" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    expect(calls.find((c) => c.method === "PATCH")).toMatchObject({ url: "/api/corrections/k1", body: { enabled: false } });
  });

  it("warns that redaction is not guaranteed and reports an empty export", async () => {
    const calls = stubApi();
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: "Export for training" }));
    expect(screen.getByText(/Hiding is not guaranteed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Answers rated/ }));
    fireEvent.click(screen.getByRole("button", { name: "Export JSONL" }));
    expect(await screen.findByText("Nothing matches these options.")).toBeInTheDocument();
    expect(calls.find((c) => c.url === "/api/dataset/export")?.body).toEqual({
      sources: ["corrections"],
      date_from: null,
      date_to: null,
      redact: true,
      include_system: false,
    });
  });
});
