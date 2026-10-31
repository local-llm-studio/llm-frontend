import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MyAI, TrainBody, TrainRun } from "@/api/myai";
import { GenerateData } from "@/components/myai/GenerateData";
import { CompareRuns, GeneralMixPicker, MethodPicker, QuantPicker, SuggestedSettings } from "@/components/myai/TrainingExtras";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const ai = { id: "a1", name: "Lao", folder: "E:/AI/Lao", versions: [] } as unknown as MyAI;
const base: TrainBody = { base_model: "unsloth/Qwen3-4B", max_steps: 60, epochs: 1, max_seq_length: 512, lora_r: 16, unload_models: true };

function stub(responses: Record<string, unknown>) {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      const key = Object.keys(responses).find((k) => url.startsWith(k));
      return new Response(JSON.stringify(key ? responses[key] : {}));
    }),
  );
  return calls;
}

const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

function Form({ initial, show }: { initial: TrainBody; show: (form: TrainBody, set: (f: TrainBody) => void) => React.ReactNode }) {
  const [form, setForm] = useState(initial);
  return (
    <>
      {show(form, setForm)}
      <output data-testid="form">{JSON.stringify(form)}</output>
    </>
  );
}

const formNow = () => JSON.parse(screen.getByTestId("form").textContent ?? "{}") as TrainBody;

describe("training", () => {
  it("DPO uses the Review pairs and a low learning rate", async () => {
    stub({ "/api/myai/a1/dpo": { pairs: 12, min_for_validation: 20 } });
    wrap(<Form initial={base} show={(f, set) => <MethodPicker ai={ai} form={f} onChange={set} />} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "dpo" } });
    expect(await screen.findByText("12 pairs from the Review page")).toBeInTheDocument();
    expect(formNow()).toMatchObject({ method: "dpo", learning_rate: 5e-6, beta: 0.1 });
  });

  it("the model file type is chosen, with its size against Q4_K_M", () => {
    wrap(<Form initial={base} show={(f, set) => <QuantPicker form={f} onChange={set} />} />);
    const select = screen.getByRole("combobox");
    expect(screen.getByRole("option", { name: /Q8_0: about 1.8× the size/ })).toBeInTheDocument();
    fireEvent.change(select, { target: { value: "q8_0" } });
    expect(formNow()).toMatchObject({ quant: "q8_0" });
  });

  it("general data can be mixed in only after the base model answered the general questions", async () => {
    const calls = stub({
      "/api/myai/a1/general-mix": { rows: 0, prompts: 40, model: null, job: null },
      "/api/providers/lmstudio/models": [{ name: "qwen3-4b" }],
    });
    wrap(<Form initial={base} show={(f, set) => <GeneralMixPicker ai={ai} form={f} onChange={set} />} />);
    expect(await screen.findByText("No general answers yet: make them first")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "10% of the training data" })).toBeDisabled();
    await screen.findByRole("option", { name: "qwen3-4b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Base model" }), { target: { value: "qwen3-4b" } });
    fireEvent.click(screen.getByRole("button", { name: "Make general answers" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/myai/a1/general-mix")).toBe(true));
  });

  it("the mix share goes into the form when answers are ready", async () => {
    stub({ "/api/myai/a1/general-mix": { rows: 40, prompts: 40, model: "lmstudio:qwen3-4b", job: null } });
    wrap(<Form initial={base} show={(f, set) => <GeneralMixPicker ai={ai} form={f} onChange={set} />} />);
    expect(await screen.findByText("40 general answers ready (from lmstudio:qwen3-4b)")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: /General data mixed in/ }), { target: { value: "0.2" } });
    expect(formNow()).toMatchObject({ general_mix: 0.2 });
  });

  it("suggested settings fill the form", () => {
    const check = { risks: [], suggested: { epochs: 3, max_seq_length: 1024, lora_r: 16, learning_rate: 2e-4, basis: { records: 80, p95_chars: 1500, vram_gb: 16 } } };
    wrap(<Form initial={base} show={(f, set) => <SuggestedSettings check={check} form={f} onChange={set} />} />);
    expect(screen.getByText(/Suggested for 80 conversations/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use these" }));
    expect(formNow()).toMatchObject({ epochs: 3, max_seq_length: 1024, lora_r: 16, max_steps: -1 });
    expect(screen.getByRole("button", { name: "In use" })).toBeDisabled();
  });

  it("two runs side by side, with a warning when several things changed", () => {
    const run = (name: string, cfg: Record<string, number | string>, note = ""): TrainRun =>
      ({ run: name, status: "finished", base_model: "b", checkpoints: 0, measured: null, metrics: { train_loss: 1 }, exported: true, error: null, config: cfg, data: { train: 80 }, note }) as TrainRun;
    const runs = [run("run-002", { base_model: "b", epochs: 3, lora_r: 32 }, "more epochs"), run("run-001", { base_model: "b", epochs: 1, lora_r: 16 })];
    wrap(<CompareRuns runs={runs} />);
    fireEvent.click(screen.getByText("Compare two runs"));
    expect(screen.getByText("2 things changed between these runs: you cannot tell which one made the difference. Change one thing at a time.")).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Epochs" }).closest("tr")).toHaveClass("bg-acc-soft");
    expect(screen.getByRole("rowheader", { name: "Base model" }).closest("tr")).not.toHaveClass("bg-acc-soft");
  });

  it("a bigger model writes drafts that are accepted or rejected one by one", async () => {
    const draft = { id: "d1", question: "How do I plant sticky rice?", answer: "Soak the seeds…", meta: { source_model: "lmstudio:qwen3-14b", topic: "rice", language: "en", created_at: "" } };
    const calls = stub({
      "/api/providers/lmstudio/models": [{ name: "qwen3-14b", size_bytes: null, context_length: null }],
      "/api/myai/a1/drafts/generate": { drafts: [], job: { state: "running", made: 0, count: 5, dropped: 0, teacher: "lmstudio:qwen3-14b" } },
      "/api/myai/a1/drafts/d1/accept": { drafts: [], job: null },
      "/api/myai/a1/drafts": { drafts: [draft], job: null },
    });
    wrap(<GenerateData ai={ai} />);
    expect(await screen.findByDisplayValue("How do I plant sticky rice?")).toBeInTheDocument();
    await screen.findByRole("option", { name: "qwen3-14b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Teacher model" }), { target: { value: "qwen3-14b" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Topic" }), { target: { value: "sticky rice" } });
    fireEvent.click(screen.getByRole("button", { name: "Write drafts" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/generate"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/drafts/generate"))!.body!)).toEqual({ provider: "lmstudio", model: "qwen3-14b", topic: "sticky rice", count: 20, language: "lo" });
    fireEvent.change(screen.getByRole("textbox", { name: "Answer" }), { target: { value: "Soak the seeds overnight." } });
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/d1/accept"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/accept"))!.body!)).toMatchObject({ answer: "Soak the seeds overnight." });
  });
});

describe("drafts from a document", () => {
  it("writes from a chosen document instead of a topic", async () => {
    const calls = stub({
      "/api/providers/lmstudio/models": [{ name: "qwen3-14b", size_bytes: null, context_length: null }],
      "/api/knowledge/documents": [
        { id: "doc1", name: "labour-law.pdf", status: "ready", chunk_count: 12, error: null, size_bytes: 1, mime: null, embed_model: null },
        { id: "doc2", name: "still-indexing.pdf", status: "indexing", chunk_count: 0, error: null, size_bytes: 1, mime: null, embed_model: null },
      ],
      "/api/myai/a1/drafts/from-document": { drafts: [], job: { state: "running", made: 0, count: 20, dropped: 0, teacher: "lmstudio:qwen3-14b", mode: "document" } },
      "/api/myai/a1/drafts": { drafts: [], job: null },
    });
    wrap(<GenerateData ai={ai} />);
    await screen.findByRole("option", { name: "qwen3-14b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Teacher model" }), { target: { value: "qwen3-14b" } });
    const doc = await screen.findByRole("combobox", { name: "From a document:" });
    await screen.findByRole("option", { name: "labour-law.pdf" });
    expect(screen.queryByRole("option", { name: "still-indexing.pdf" })).not.toBeInTheDocument();
    fireEvent.change(doc, { target: { value: "doc1" } });
    expect(screen.queryByRole("textbox", { name: "Topic" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Write from the document" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/from-document"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/drafts/from-document"))!.body!)).toEqual({ provider: "lmstudio", model: "qwen3-14b", document_id: "doc1", count: 20, language: "lo" });
  });
});

describe("reworking the data with the teacher", () => {
  it("translates a file's answers into Lao as drafts that say which row they replace", async () => {
    const draft = { id: "d2", question: "AI ແມ່ນຫຍັງ", answer: "ປັນຍາປະດິດ",
      meta: { source_model: "lmstudio:qwen3-14b", language: "lo", created_at: "", mode: "translate", replaces: { file: "manual.jsonl", line: 2 } } };
    const calls = stub({
      "/api/providers/lmstudio/models": [{ name: "qwen3-14b", size_bytes: null, context_length: null }],
      "/api/myai/a1/dataset/view": { files: [{ name: "train", kind: "split", bytes: 1 }, { name: "manual.jsonl", kind: "source", bytes: 1 }] },
      "/api/myai/a1/drafts/rework": { drafts: [draft], job: { state: "running", made: 1, count: 4, dropped: 0, teacher: "lmstudio:qwen3-14b", mode: "translate" } },
      "/api/myai/a1/drafts": { drafts: [draft], job: null },
    });
    wrap(<GenerateData ai={ai} />);
    expect(await screen.findByText("Translation: replaces line 2 of manual.jsonl")).toBeInTheDocument();
    await screen.findByRole("option", { name: "qwen3-14b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Teacher model" }), { target: { value: "qwen3-14b" } });
    fireEvent.click(await screen.findByRole("button", { name: "Translate" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/rework"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/drafts/rework"))!.body!)).toEqual({
      provider: "lmstudio", model: "qwen3-14b", mode: "translate", file: "manual.jsonl", target: "lo", limit: 20,
    });
  });
});

describe("adding drafts quickly", () => {
  it("uses the AI's teacher, writes drafts like the data without a topic, and accepts all after a warning", async () => {
    localStorage.clear(); // nothing chosen before for this AI: its own teacher is picked
    const draft = { id: "d1", question: "q?", answer: "a", meta: { source_model: "lmstudio:big", topic: "", language: "lo", created_at: "" } };
    const calls = stub({
      "/api/providers/lmstudio/models": [{ name: "big", size_bytes: null, context_length: null }],
      "/api/myai/a1/drafts/generate": { drafts: [], job: null },
      "/api/myai/a1/drafts": { drafts: [draft, { ...draft, id: "d2" }], job: null },
    });
    wrap(<GenerateData ai={{ ...ai, teacher_provider: "lmstudio", teacher_model: "big" } as MyAI} />);
    await screen.findByRole("option", { name: "big" });
    expect(screen.getByRole("combobox", { name: "Teacher model" })).toHaveValue("big");
    fireEvent.click(screen.getByRole("button", { name: "Write drafts like my data" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/generate"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/drafts/generate"))!.body!)).toMatchObject({ model: "big", topic: "" });
    fireEvent.click(await screen.findByRole("button", { name: "Accept all" }));
    expect(screen.getByText(/without being read/)).toBeInTheDocument();
    expect(calls.some((c) => c.url.endsWith("/accept-all"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Accept 2 drafts" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/accept-all") && c.method === "POST")).toBe(true));
  });
});

describe("the drafts form remembers its choices per AI", () => {
  it("the teacher, language and number used last time come back (not the AI's teacher, not Lao)", async () => {
    localStorage.clear();
    const calls = stub({
      "/api/providers/lmstudio/models": [{ name: "big" }, { name: "qwen3-4b" }],
      "/api/myai/a1/drafts/generate": { drafts: [], job: null },
      "/api/myai/a1/drafts": { drafts: [], job: null },
    });
    const withTeacher = { ...ai, teacher_provider: "lmstudio", teacher_model: "big" } as MyAI;
    const first = wrap(<GenerateData ai={withTeacher} />);
    await screen.findByRole("option", { name: "qwen3-4b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Teacher model" }), { target: { value: "qwen3-4b" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Language" }), { target: { value: "th" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "How many" }), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Write drafts like my data" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/drafts/generate"))).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url.endsWith("/drafts/generate"))!.body!)).toMatchObject({ model: "qwen3-4b", language: "th", count: 5 });
    first.unmount();
    wrap(<GenerateData ai={withTeacher} />);
    await screen.findByRole("option", { name: "qwen3-4b" });
    expect(screen.getByRole("combobox", { name: "Teacher model" })).toHaveValue("qwen3-4b");
    expect(screen.getByRole("combobox", { name: "Language" })).toHaveValue("th");
    expect(screen.getByRole("spinbutton", { name: "How many" })).toHaveValue(5);
  });
});

describe("locked evaluation sets", () => {
  it("a locked set shows its version and offers a new version instead of editing", async () => {
    const { EvalPage } = await import("@/pages/EvalPage");
    const calls = stub({
      "/api/evals/sets/s1/new-version": { id: "s2", name: "Lao v2", created_at: "", item_count: 1, locked: false, version: 2, items: [] },
      "/api/evals/sets": [{ id: "s1", name: "Lao", created_at: "", item_count: 1, locked: true, version: 1 }],
      "/api/evals/runs": [],
    });
    wrap(<EvalPage />);
    expect(await screen.findByText("Locked · version 1")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit set" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "New version" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/evals/sets/s1/new-version" && c.method === "POST")).toBe(true));
  });
});

describe("example bank", () => {
  it("the prompt breakdown lists the examples an answer was shown", async () => {
    const { PromptBreakdown } = await import("@/components/chat/PromptBreakdown");
    render(
      <PromptBreakdown
        info={{ parts: { conversation: 100, examples: 300 }, trimmed: false, context: null, examples: [{ question: "ປູກເຂົ້າໜຽວແນວໃດ?", score: 0.9 }] }}
        promptTokens={null}
      />,
    );
    expect(screen.getByText("Examples")).toBeInTheDocument();
    expect(screen.getByText("ປູກເຂົ້າໜຽວແນວໃດ?")).toBeInTheDocument();
  });
});
