import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { CompareRun } from "@/api/compare";
import { answersByTarget } from "@/api/compare";
import type { Message } from "@/api/types";
import i18n from "@/i18n";
import { ComparePage, totalSize } from "@/pages/ComparePage";

const GB = 1024 ** 3;

const msg = (o: Partial<Message>): Message => ({
  id: "m",
  chat_id: "k1",
  parent_id: "p1",
  role: "assistant",
  content: "",
  status: "complete",
  model: null,
  provider: null,
  duration_ms: 1500,
  tokens_per_sec: 20,
  prompt_tokens: null,
  completion_tokens: null,
  rating: null,
  error_code: null,
  corrections_used: null,
  created_at: "2026-10-08T00:00:00Z",
  ...o,
});

const caps = {
  can_pull: true,
  can_delete: false,
  can_list_loaded: true,
  can_unload: true,
  can_cancel_pull: false,
  context_per_request: false,
  embeddings: true,
  tool_calling: false,
};

function sse(events: [string, unknown][]) {
  return events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("");
}

function stubApi(vramTotal = 4 * GB) {
  const calls: { url: string; body: unknown }[] = [];
  const answers: Message[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url, body });
      const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
      const run = (): CompareRun => ({
        id: "k1",
        title: "Hi",
        system_prompt: "",
        targets: [
          { provider: "lmstudio", model: "small" },
          { provider: "lmstudio", model: "big" },
        ],
        prompt: "Hi",
        prompt_message_id: "p1",
        answers,
        created_at: "2026-10-08T00:00:00Z",
      });
      if (url === "/api/providers")
        return json([
          { name: "ollama", base_url: "", reachable: false, capabilities: caps },
          { name: "lmstudio", base_url: "", reachable: true, capabilities: caps },
        ]);
      if (url === "/api/providers/lmstudio/models")
        return json([
          { name: "small", size_bytes: 2 * GB, context_length: null },
          { name: "big", size_bytes: 3 * GB, context_length: null },
        ]);
      if (url.startsWith("/api/providers/")) return json([]);
      if (url === "/api/system")
        return json({
          cpu: { status: "unavailable", reason: "x" },
          ram: { status: "unavailable", reason: "x" },
          gpu: { status: "ok", name: "GPU", vram_total_bytes: vramTotal, vram_used_bytes: 0, utilization_percent: null, temperature_c: null },
          voice: { status: "unavailable", reason: "x" },
          disks: [],
        });
      if (url === "/api/compare" && init?.method === "POST") return json(run());
      if (url === "/api/compare") return json([]);
      if (url === "/api/compare/k1/run") {
        const model = body.index === 0 ? "small" : "big";
        const a = msg({ id: `a${body.index}`, provider: "lmstudio", model, content: "" });
        const thought = { reasoning: `plan for ${model}`, reasoning_ms: 2000 };
        answers.push({ ...a, ...thought, content: `answer from ${model}` });
        return new Response(
          sse([
            ["start", { user_message: msg({ id: "p1", role: "user" }), assistant_message: { ...a, status: "streaming" } }],
            ["thinking", { text: `plan for ${model}` }],
            ["delta", { text: `answer from ${model}` }],
            ["done", { message: { ...a, ...thought, content: `answer from ${model}` } }],
          ]),
          { headers: { "content-type": "text/event-stream" } },
        );
      }
      if (url === "/api/compare/k1") return json(run());
      return json({});
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ComparePage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Compare page", () => {
  it("runs each model in turn and shows the answers side by side", async () => {
    const calls = stubApi();
    renderPage();
    fireEvent.change(screen.getByRole("textbox", { name: "Prompt" }), { target: { value: "Hi" } });
    // The first reachable provider (LM Studio) is chosen for both slots.
    await screen.findAllByRole("option", { name: "big" });
    fireEvent.change(screen.getByRole("combobox", { name: "Model 1: Model" }), { target: { value: "small" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Model 2: Model" }), { target: { value: "big" } });
    // 2 + 3 GB is more than the 4 GB of VRAM.
    expect(screen.getByText(/more than the GPU's 4 GB of VRAM/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Run on all" }));
    expect(await screen.findByText("answer from small")).toBeInTheDocument();
    expect(await screen.findByText("answer from big")).toBeInTheDocument();
    expect(calls.find((c) => c.url === "/api/compare" && c.body)?.body).toEqual({
      prompt: "Hi",
      system_prompt: "",
      targets: [
        { provider: "lmstudio", model: "small" },
        { provider: "lmstudio", model: "big" },
      ],
    });
    expect(calls.filter((c) => c.url === "/api/compare/k1/run").map((c) => c.body)).toEqual([{ index: 0 }, { index: 1 }]);
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Continue as chat" })).toHaveLength(2));
    // each model's thinking, folded with its time
    expect(screen.getAllByText("Thought for 2 s")).toHaveLength(2);
  });

  it("has no VRAM warning when the models fit", async () => {
    stubApi(16 * GB);
    renderPage();
    await screen.findAllByRole("option", { name: "big" });
    fireEvent.change(screen.getByRole("combobox", { name: "Model 1: Model" }), { target: { value: "small" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Model 2: Model" }), { target: { value: "big" } });
    expect(screen.queryByText(/VRAM/)).toBeNull();
  });
});

describe("compare helpers", () => {
  it("sums sizes only when all are known", () => {
    const models = { ollama: [{ name: "a", size_bytes: 1, context_length: null }] };
    expect(totalSize([{ provider: "ollama", model: "a" }, { provider: "ollama", model: "a" }], models)).toBe(2);
    expect(totalSize([{ provider: "ollama", model: "x" }], models)).toBeNull();
  });

  it("matches answers to targets, also when the same model is chosen twice", () => {
    const a = msg({ id: "1", provider: "ollama", model: "m" });
    const b = msg({ id: "2", provider: "ollama", model: "m" });
    const run = {
      targets: [
        { provider: "ollama", model: "m" },
        { provider: "lmstudio", model: "z" },
        { provider: "ollama", model: "m" },
      ],
      answers: [a, b],
    } as CompareRun;
    expect(answersByTarget(run).map((x) => x?.id ?? null)).toEqual(["1", null, "2"]);
  });
});
