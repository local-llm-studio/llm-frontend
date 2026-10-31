import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MyAI } from "@/api/myai";
import { ChatSettingsPanel } from "@/components/chat/ChatSettingsPanel";
import { CreateAIWizard } from "@/components/myai/CreateAIWizard";
import { TrainingPanel } from "@/components/myai/TrainingPanel";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";

const AI = (over: Partial<MyAI>): MyAI => ({
  id: "a1", slug: "lao-a1", name: "Lao helper", icon: "", method: "finetune", base_provider: "ollama", base_model: "qwen3:4b",
  teacher_provider: null, teacher_model: null, system_prompt: "Answer in Lao.", params: {}, use_knowledge: false,
  use_memory: true, agent_mode: false, pivot_lang: "", license_note: "", status: "draft", folder: "E:/Models/my-ai/lao-a1",
  version: 1, trained: false, unusable_reason: null, created_at: "", updated_at: "", eval_set_id: null, ...over,
});

const CHAT = {
  id: "c1", kind: "chat", title: "t", system_prompt: "", provider: "ollama", model: "qwen3:4b", params: {}, messages: [],
  pinned: false, use_corrections: true, use_knowledge: false, agent_mode: false, use_memory: true, pivot_lang: "",
  agent_grants: null, summary: null, summary_upto_id: null, tags: [], ai_id: null, ai_version_id: null,
};

type Call = { url: string; method: string; body: unknown };

function stub(chat: object, ais: MyAI[]) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/myai" && method === "POST") return json(AI({ id: "new", name: "Mine", folder: "E:/Models/my-ai/mine-new" }));
      if (url === "/api/myai") return json({ root: "E:/Models/my-ai", items: ais });
      if (url === "/api/providers")
        return json([{ name: "ollama", reachable: true, capabilities: { context_per_request: true, can_list_loaded: true } }]);
      if (url === "/api/training/base-models")
        return json([{ repo: "unsloth/Qwen2.5-0.5B-Instruct", params_b: 0.5, license: "apache-2.0", note: "measured", answers_only: true }]);
      if (url.endsWith("/models")) return json([{ name: "qwen3:4b" }, { name: "gemma3:4b" }]);
      if (url === "/api/chats/c1" && method === "PATCH") return json({ ...chat, ai_id: "a1", ai_version_id: "v1" });
      if (url === "/api/chats/c1") return json(chat);
      if (url.endsWith("/agent")) return json({ available: true, reason: null });
      if (url === "/api/translate") return json({ installed: false, downloaded: false, download: { state: "missing" } });
      return json({});
    }),
  );
  return calls;
}

function renderWith(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Create AI", () => {
  it("name and method, then a base model from what is installed, then creates a draft with a folder", async () => {
    const calls = stub(CHAT, []);
    renderWith(<CreateAIWizard onDone={() => {}} />);
    const next = screen.getByRole("button", { name: "Next" });
    expect(next).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Mine" } });
    fireEvent.click(screen.getByRole("radio", { name: /Learn with a teacher AI/ }));
    fireEvent.click(next);
    // distill: the student is the model trained from (Hugging Face), the teacher an installed model
    const [student, teacher] = screen.getAllByRole("group").filter((g) => g.tagName === "FIELDSET");
    await waitFor(() => expect(within(student).getByRole("combobox")).toHaveValue("unsloth/Qwen2.5-0.5B-Instruct"));
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled(); // no teacher yet
    await within(teacher).findByRole("option", { name: "gemma3:4b" });
    fireEvent.change(within(teacher).getByRole("combobox", { name: "Model" }), { target: { value: "gemma3:4b" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create" }));
    expect(await screen.findByText("E:/Models/my-ai/mine-new")).toBeInTheDocument();
    const post = calls.find((c) => c.url === "/api/myai" && c.method === "POST");
    expect(post?.body).toMatchObject({ name: "Mine", method: "distill", base_provider: "huggingface", base_model: "unsloth/Qwen2.5-0.5B-Instruct",
      teacher_provider: "ollama", teacher_model: "gemma3:4b" });
  });

  it("from zero warns and needs no base model", () => {
    stub(CHAT, []);
    renderWith(<CreateAIWizard onDone={() => {}} />);
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Tiny" } });
    fireEvent.click(screen.getByRole("radio", { name: /From zero/ }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(/weights start random/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });
});

describe("provider My AI in chat", () => {
  it("lists your AIs as models; one that cannot chat is not selectable; picking one sends ai_id", async () => {
    act(() => useUi.setState({ selectedChatId: "c1" }));
    const calls = stub(CHAT, [
      AI({}),
      AI({ id: "a2", name: "Tiny", method: "scratch", unusable_reason: "AI_NOT_TRAINED" }),
      AI({ id: "a3", name: "Eco", quick_test: { good: 2, total: 5, repeating: 1, lao: 2, at: "" } }),
    ]);
    renderWith(<ChatSettingsPanel />);
    const provider = await screen.findByRole("combobox", { name: "Provider" });
    fireEvent.change(provider, { target: { value: "myai" } });
    const model = screen.getByRole("combobox", { name: "Model" });
    expect(await within(model).findByRole("option", { name: "Lao helper · v1" })).toBeEnabled();
    expect(within(model).getByRole("option", { name: /Tiny \(not trained yet/ })).toBeDisabled();
    expect(within(model).getByRole("option", { name: "Eco · v1 · ⚠ low quality" })).toBeEnabled(); // usable, with a warning
    fireEvent.change(model, { target: { value: "a1" } });
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ ai_id: "a1" }));
  });

  it("offers Auto mode only while Agent mode is on, and sends agent_auto", async () => {
    act(() => useUi.setState({ selectedChatId: "c1" }));
    const calls = stub({ ...CHAT, agent_mode: true, agent_grants: { tools: [], folders: [], auto: false } }, []);
    renderWith(<ChatSettingsPanel />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /Auto mode: act without asking/ }));
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ agent_auto: true }));
  });

  it("has no Auto mode switch while Agent mode is off", async () => {
    act(() => useUi.setState({ selectedChatId: "c1" }));
    stub(CHAT, []);
    renderWith(<ChatSettingsPanel />);
    expect(await screen.findByRole("checkbox", { name: /Agent mode/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Auto mode/ })).toBeNull();
  });

  it("locks the AI's settings while it is set", async () => {
    act(() => useUi.setState({ selectedChatId: "c1" }));
    stub({ ...CHAT, ai_id: "a1", ai_version_id: "v1", system_prompt: "Answer in Lao." }, [AI({})]);
    renderWith(<ChatSettingsPanel />);
    expect(await screen.findByRole("combobox", { name: "Provider" })).toHaveValue("myai");
    expect(await screen.findByText(/Its settings come from the AI/)).toBeInTheDocument();
    for (const box of screen.getAllByRole("textbox")) expect(box).toBeDisabled();
    // web search, documents and memory are in the message box's + menu now (composerMenu.test)
    expect(screen.queryByRole("checkbox", { name: /Use memory/ })).toBeNull();
  });
});

describe("Train panel", () => {
  function stubPanel(job: object | null = null) {
    const calls: { url: string; method: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (url.endsWith("/dataset") || url.endsWith("/from-review"))
          return json({ files: [{ name: "collected.jsonl", records: 12, bytes: 4096 }], records: 12, card: { counts: { train: 10, val: 1, test: 1 } } });
        if (url === "/api/training") return json({ job, python: "D:/x/python.exe", python_found: true, llama_cpp: true });
        if (url === "/api/training/base-models")
          return json([
            { repo: "unsloth/Qwen2.5-0.5B-Instruct", params_b: 0.5, license: "apache-2.0", note: "measured", answers_only: true, downloaded_bytes: 1.45 * 2 ** 30 },
            { repo: "unsloth/Qwen3-4B", params_b: 4, license: "apache-2.0", note: null, answers_only: true, downloaded_bytes: null },
            { repo: "someone/my-model", params_b: null, license: null, note: "downloaded", answers_only: false, downloaded_bytes: 2 ** 30 },
          ]);
        if (url === "/api/system") return json({ gpu: { status: "ok", name: "GTX", vram_total_bytes: 4 * 2 ** 30, vram_used_bytes: 0 }, disks: [] });
        if (url.endsWith("/runs"))
          return json([{ run: "run-001", status: "finished", base_model: "unsloth/Qwen2.5-0.5B-Instruct", checkpoints: 2,
            measured: { seconds: 600, vram_peak_bytes: 3 * 2 ** 30 }, metrics: { eval_loss: 1 }, exported: true, adapter: true, error: null },
            { run: "run-000", status: "finished", base_model: "unsloth/Qwen3-4B", checkpoints: 0, measured: null, metrics: {},
            exported: false, adapter: true, from_run: "run-099", error: null }]);
        if (url.endsWith("/exports")) return json([{ run: "run-001", registered: false }]);
        if (url.endsWith("/delete-preview")) return json({ bytes: 1.5 * 2 ** 30, gguf: "x.gguf", registered: true, chats: 2 });
        if (url.endsWith("/runs/run-001") && init?.method === "DELETE") return json({ deleted: "run-001", bytes: 1, chats_moved: 2 });
        if (url.endsWith("/a1/run-001/history"))
          return json({ history: [{ step: 1, loss: 2, t: 10, ram_used: 8e9 }, { step: 2, loss: 1.5, t: 20, ram_used: 9e9 }], live: false, log: ["UserWarning: x"] });
        if (url.endsWith("/run-001/samples"))
          return json([{ step: 25, answers: [{ prompt: "ສະບາຍດີ", answer: "สวัสดี" }] }, { step: 50, answers: [{ prompt: "ສະບາຍດີ", answer: "ສະບາຍດີ ທ່ານ" }] }]);
        if (url.endsWith("/run-001/checkpoints")) return json([{ step: 25, bytes: 2 ** 27, eval_loss: 1.25, best: true, adapter: true }]);
        if (url.endsWith("/run-001/new-data")) return json({ known: true, total: 12, new: 0, seen: 12 });
        if (url.endsWith("/new-data")) return json({ known: false, total: 12 });
        if (url === "/api/training/schedule")
          return json({ schedule: init?.method === "DELETE" ? null : { ai_id: "a1", ai_name: "Eco", at: "2026-11-01T15:00:00Z", status: "waiting" } });
        if (url.endsWith("/train/schedule")) return json({ schedule: { status: "waiting" } });
        if (url.endsWith("/train/sweep")) return json({ status: "running", queued: ["epochs=2"] });
        if (url.endsWith("/train/compare")) return json({ status: "running", queued: ["unsloth/Qwen3-4B"] });
        if (url.endsWith("/train")) return json({ status: "running" });
        return json(AI({ trained: true }));
      }),
    );
    return calls;
  }

  it("shows the data, starts a job with the chosen settings, and registers a finished run", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText("12 conversations")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add from Review answers" }));
    await waitFor(() => expect(calls.find((c) => c.url.endsWith("/from-review"))?.body).toEqual({ sources: ["corrections", "thumbs_up"] }));
    // checked base models with their license; a big one is flagged on this 4 GB GPU
    const base = await screen.findByRole("combobox", { name: "Base model to train (Hugging Face)" });
    expect(await screen.findByText("Measured on a 4 GB GPU")).toBeInTheDocument();
    fireEvent.change(base, { target: { value: "unsloth/Qwen3-4B" } });
    expect(await screen.findByText(/Probably too big/)).toBeInTheDocument();
    fireEvent.change(base, { target: { value: "unsloth/Qwen2.5-0.5B-Instruct" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Steps" }), { target: { value: "30" } });
    fireEvent.click(await screen.findByRole("button", { name: "Start training" }));
    await waitFor(() =>
      expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ base_model: "unsloth/Qwen2.5-0.5B-Instruct", max_steps: 30, unload_models: true }),
    );
    // a run is one line; its details and less used actions open under it
    fireEvent.click(await screen.findByRole("button", { name: "run-001: show or hide details" }));
    expect(await screen.findByText(/10 min, peak VRAM 3 GB/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Register" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/myai/a1/register" && c.method === "POST")).toBe(true));
    // delete a run: says what goes first
    fireEvent.click(screen.getByRole("button", { name: "Delete run-001" }));
    expect(await screen.findByText(/Frees 1.5 GB/)).toHaveTextContent(/2 chat\(s\) use it/);
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/myai/a1/runs/run-001" && c.method === "DELETE")).toBe(true));
    // the same steps by hand, with this AI's folder
    expect(screen.getByText(/training.prepare --ai "E:\/Models\/my-ai\/lao-a1"/)).toBeInTheDocument();
  });

  it("shows the run's risks; a risky run starts only after they are accepted; memorized and unevaluated runs are marked", async () => {
    const calls = stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    const json = (d: unknown) => new Response(JSON.stringify(d));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/train/check")) {
          calls.push({ url, method: "POST", body: JSON.parse(String(init?.body)) });
          return json({ records: 2, train: 2, val: 0, test: 0, steps: 1200, passes: 2400, risks: [
            { code: "FEW_RECORDS", level: "high", params: { records: 2, min: 50 } },
            { code: "MANY_PASSES", level: "high", params: { passes: 2400, steps: 1200 } },
          ] });
        }
        if (url.endsWith("/runs"))
          return json([{ run: "run-006", status: "finished", base_model: "x/y", checkpoints: 0, measured: null,
            metrics: { train_loss: 0.002 }, exported: true, adapter: true, error: null, memorized: true, evaluated: false,
            advice: [{ code: "memorized", params: { loss: 0.002 } }],
            quick_test: { good: 5, total: 5, repeating: 0, lao: 5, at: "x", trained_on: 1, change: { vs: "run-005", good: 2, lao: 1 } } }]);
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText(/Only 2 conversations \(fewer than 50\)/)).toBeInTheDocument();
    // the newest finished run says what to try next, without being opened
    const advice = await screen.findByRole("note", { name: "Next run: what to try" });
    expect(advice).toHaveTextContent(/Training loss 0.002 is near zero/);
    // the same quick-test questions as run-005: better, and one kept question was trained on
    expect(screen.getByText(/vs run-005: \+2 good, \+1 Lao/)).toHaveTextContent("▲");
    expect(screen.getByText("1 test question trained on")).toBeInTheDocument();
    expect(screen.getByText(/2 conversations → train 2, validation 0, test 0/)).toHaveTextContent(/seen about 2,400 times/);
    const startBtn = await screen.findByRole("button", { name: "Start anyway" });
    expect(startBtn).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /I have read the risks above/ }));
    fireEvent.click(startBtn);
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ confirm_risks: true }));
    expect(await screen.findByText("Memorized? (loss 0.002)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "run-006: show or hide details" }));
    expect(screen.getByText("Not evaluated yet")).toBeInTheDocument();
  });

  it("a risk with a fix sets the form: whole passes instead of too many steps", async () => {
    stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/train/check"))
          return new Response(JSON.stringify({ records: 7, train: 7, val: 0, test: 0, steps: 120, passes: 68, risks: [
            { code: "MANY_PASSES", level: "high", params: { passes: 68, steps: 120 } }] }));
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    fireEvent.change(await screen.findByRole("spinbutton", { name: "Steps" }), { target: { value: "120" } });
    fireEvent.click(await screen.findByRole("button", { name: "Use 3 passes instead" }));
    await waitFor(() => expect(screen.getByRole("spinbutton", { name: "Steps" })).toHaveValue(-1));
  });

  it("a running job shows its share done, time left and the clock time it should end", async () => {
    stubPanel({ ai_id: "a1", ai_name: "Eco", run: "run-009", stage: "train", status: "running", step: 25, max_steps: 100, elapsed: 250,
      loss: 1.2, eval_loss: null, history: [], log: [], checkpoints: [] });
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText(/Step 25 of 100 \(25%\)/)).toBeInTheDocument();
    expect(screen.getByText(/about 12:30 left .* ends about/)).toBeInTheDocument();
  });

  it("a run its watchdog stopped says why", async () => {
    stubPanel({ ai_id: "a1", ai_name: "Eco", run: "run-009", stage: "train", status: "stopped", step: 40, max_steps: 100, elapsed: 400,
      loss: 1.2, eval_loss: null, history: [], log: ["Unsloth: loading", "UserWarning: something odd", "step 40"], checkpoints: [40],
      auto_stop: { reason: "gpu_hot", value: 91, step: 40 } });
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText(/the graphics card stayed at 91°C for a minute/)).toBeInTheDocument();
    // its log opens by itself, and shows only the warnings on demand
    expect(screen.getByText("(1 warning or error)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Only warnings and errors" }));
    expect(screen.getByText("UserWarning: something odd")).toBeInTheDocument();
    expect(screen.queryByText(/Unsloth: loading/)).not.toBeInTheDocument();
  });

  it("lists a run's checkpoints and starts a new run from one", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    fireEvent.click(await screen.findByRole("button", { name: "run-001: show or hide details" }));
    expect(await screen.findByRole("region", { name: "Saved checkpoints" })).toHaveTextContent("1.25");
    const answers = screen.getByRole("region", { name: "Answers at each checkpoint" });
    expect(answers).toHaveTextContent("Step 25");
    expect(answers).toHaveTextContent("ສະບາຍດີ ທ່ານ");
    fireEvent.click(screen.getByRole("button", { name: "Train further from here" }));
    expect(await screen.findByText(/From the checkpoint at step 25 of run-001/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start training" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ from_run: "run-001", from_step: 25 }));
  });

  it("schedules a run for later and shows it, with Cancel", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText(/Training of Eco will start at/)).toBeInTheDocument();
    fireEvent.change(await screen.findByLabelText("Start time"), { target: { value: "2026-11-01T22:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Start at this time" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train/schedule")?.method).toBe("PUT"));
    const sent = calls.find((c) => c.url === "/api/myai/a1/train/schedule")?.body as { at: string; train: { base_model: string } };
    expect(sent.at).toBe(new Date("2026-11-01T22:00").toISOString()); // local time, sent as UTC
    expect(sent.train.base_model).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/training/schedule" && c.method === "DELETE")).toBe(true));
  });

  it("advice fills the form with the suggested change, or opens the data", async () => {
    stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/runs"))
          return new Response(JSON.stringify([{ run: "run-007", status: "finished", base_model: "unsloth/Qwen2.5-0.5B-Instruct", checkpoints: 0,
            measured: null, metrics: { train_loss: 0.01 }, exported: true, adapter: true, error: null,
            config: { base_model: "unsloth/Qwen2.5-0.5B-Instruct", epochs: 4, max_steps: -1, lora_r: 16 },
            advice: [{ code: "memorized", params: { loss: 0.01 } }, { code: "few_data", params: { train: 40, min: 100 } }] }]));
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    const advice = await screen.findByRole("note", { name: "Next run: what to try" });
    fireEvent.click(within(advice).getByRole("button", { name: "Use these settings" }));
    await waitFor(() => expect(screen.getByLabelText("Epochs")).toHaveValue(2));
    expect(within(advice).getByRole("button", { name: "Open the data" })).toBeInTheDocument();
  });

  it("shows the AI at a glance and its sections as tabs; a tip's settings open the Train tab", async () => {
    stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    const tiles = await screen.findByLabelText("This AI at a glance");
    await waitFor(() => expect(within(tiles).getByText("12")).toBeInTheDocument()); // conversations
    expect(within(tiles).getByText("run-001")).toBeInTheDocument(); // the newest finished run
    const tab = (name: string) => screen.getByRole("tab", { name });
    expect(tab("Train")).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("train-tab-runs")).toHaveClass("hidden");
    fireEvent.click(within(tiles).getByText("Latest finished run"));
    expect(tab("Runs and results")).toHaveAttribute("aria-selected", "true");
    expect(document.getElementById("train-tab-runs")).not.toHaveClass("hidden");
    expect(document.getElementById("train-tab-train")).toHaveClass("hidden");
    // every section stays mounted: the form is still there while another tab is shown
    expect(within(document.getElementById("train-tab-train")!).getAllByText("Epochs").length).toBeGreaterThan(0);
    fireEvent.click(tab("Data"));
    expect(document.getElementById("train-tab-data")).not.toHaveClass("hidden");
  });

  it("tries one setting at other values, one run after another", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    fireEvent.change(await screen.findByRole("combobox", { name: "Setting to try" }), { target: { value: "epochs" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Other values" }), { target: { value: "2, 3" } });
    fireEvent.click(screen.getByRole("button", { name: "Train 3 runs, one after the other" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train/sweep")?.body).toMatchObject({ setting: "epochs", values: [2, 3] }));
  });

  it("trains the same data on a second base model to compare", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    const other = await screen.findByRole("combobox", { name: /Also train on another base model/ });
    await waitFor(() => expect(within(other).getAllByRole("option").length).toBeGreaterThan(1));
    fireEvent.change(other, { target: { value: "unsloth/Qwen3-4B" } });
    fireEvent.click(screen.getByRole("button", { name: "Train both, one after the other" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train/compare")?.body).toMatchObject({ others: ["unsloth/Qwen3-4B"] }));
  });

  it("a new run can start from a finished run of the same base model and train it further", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    // the AI's base model (the default here) is the one run-001 was trained from
    const from = await screen.findByRole("combobox", { name: "Start from" });
    await waitFor(() => expect(within(from).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "The base model (new adapters)", "run-001: train it further",
    ])); // run-000 used another base model
    fireEvent.change(from, { target: { value: "run-001" } });
    expect(screen.getByText(/continues from what run-001 learned/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start training" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ from_run: "run-001" }));
    expect(screen.getByText("from run-099")).toBeInTheDocument();
  });

  it("DPO from this run fills the form for preference training from that run", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    fireEvent.click(await screen.findByRole("button", { name: "run-001: show or hide details" }));
    const buttons = await screen.findAllByRole("button", { name: "DPO from this run" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("dpo"));
    expect(screen.getByRole("combobox", { name: "Start from" })).toHaveValue("run-001");
    fireEvent.click(screen.getByRole("button", { name: "Start training" }));
    await waitFor(() =>
      expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ method: "dpo", from_run: "run-001", learning_rate: 5e-6 }),
    );
  });

  it("Continue training fills the form to train a run further and warns when no question is new", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    const buttons = await screen.findAllByRole("button", { name: "Continue training" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Start from" })).toHaveValue("run-001"));
    expect(screen.getByRole("combobox", { name: "Method" })).toHaveValue("sft");
    expect(await screen.findByText(/Every question in your data was already trained in run-001/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start training" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/train")?.body).toMatchObject({ method: "sft", from_run: "run-001" }));
    expect(screen.getByText("Steps of training (how the parts fit)")).toBeInTheDocument();
    // with a checklist, how to read the results and the usual problems with their fix
    expect(screen.getByRole("region", { name: "Before you train" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Usual problems and their fix" })).toHaveTextContent("Repeats itself, does not stop");
  });

  it("lists runs as one line each, 10 a page", async () => {
    stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    const run = (n: number) => ({ run: `run-${String(n).padStart(3, "0")}`, status: "finished", base_model: "unsloth/Qwen3-1.7B",
      checkpoints: 0, measured: null, metrics: {}, exported: true, adapter: true, error: null });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/runs")) return new Response(JSON.stringify(Array.from({ length: 12 }, (_, i) => run(12 - i))));
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    const names = () => screen.getAllByRole("button", { name: /: show or hide details$/ }).map((b) => b.textContent?.replace(/[▸▾]/, ""));
    await waitFor(() => expect(names()).toHaveLength(10));
    expect(names()[0]).toBe("run-012");
    expect(screen.getAllByText("Qwen3-1.7B")).toHaveLength(10); // the repository's name only
    const pages = screen.getByRole("navigation", { name: "Pages" });
    expect(within(pages).getByText("1–10 of 12")).toBeInTheDocument();
    fireEvent.click(within(pages).getByRole("button", { name: "Next" }));
    expect(names()).toEqual(["run-002", "run-001"]);
  });

  it("a run cut off before its first step says so and starts again with its settings", async () => {
    stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/runs"))
          return new Response(JSON.stringify([{ run: "run-005", status: "empty", base_model: "unsloth/Qwen2.5-0.5B-Instruct", checkpoints: 0,
            measured: null, metrics: {}, exported: false, adapter: false, error: null,
            config: { base_model: "unsloth/Qwen2.5-0.5B-Instruct", method: "sft", max_steps: 120, epochs: 1, lora_r: 16, quant: "q5_k_m" } }]));
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText("Cut off before it started")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start again with these settings" }));
    await waitFor(() => expect(screen.getByRole("spinbutton", { name: "Steps" })).toHaveValue(120));
  });

  it("a quick test asks the run's model and shows each answer's problems", async () => {
    const calls = stubPanel();
    const base = globalThis.fetch as unknown as (u: string, i?: RequestInit) => Promise<Response>;
    const answer = (q: string, problems: string[], language: string) => ({ question: q, answer: "ສະບາຍດີ", seconds: 1, language, problems, error: null });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/quick-test")) {
          calls.push({ url, method: "POST", body: null });
          return new Response(JSON.stringify({ run: "run-001", target: { provider: "llamacpp", model: "x" }, good: 4, repeating: 1, lao: 5,
            answers: [answer("q1", ["repeating"], "lo"), ...["q2", "q3", "q4", "q5"].map((q) => answer(q, [], "lo"))] }));
        }
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    fireEvent.click(await screen.findByRole("button", { name: "run-001: show or hide details" }));
    fireEvent.click(await screen.findByRole("button", { name: "Quick test" }));
    expect(await screen.findByText(/1 answer repeated itself/)).toBeInTheDocument();
    expect(screen.getByText("Repeating itself")).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/api/myai/a1/runs/run-001/quick-test")).toBe(true);
  });

  it("a finished run without an exported model can be exported again", async () => {
    const calls = stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    // run-000 finished with an adapter but was not exported; run-001 was
    const again = await screen.findAllByRole("button", { name: "Export again" });
    expect(again).toHaveLength(1);
    fireEvent.click(again[0]);
    await waitFor(() => expect(calls.find((c) => c.url === "/api/myai/a1/runs/run-000/export")?.method).toBe("POST"));
  });

  it("the base model list shows what is already downloaded on this PC", async () => {
    stubPanel();
    renderWith(<TrainingPanel ai={AI({})} />);
    const base = await screen.findByRole("combobox", { name: "Base model to train (Hugging Face)" });
    await waitFor(() =>
      expect(within(base).getAllByRole("option").map((o) => o.textContent).slice(0, 3)).toEqual([
        "unsloth/Qwen2.5-0.5B-Instruct · 0.5B · apache-2.0 · ✓ downloaded",
        "unsloth/Qwen3-4B · 4B · apache-2.0",
        "someone/my-model · ✓ downloaded",
      ]),
    );
    expect(screen.getByText("Downloaded on this PC: 1.45 GB")).toBeInTheDocument();
    fireEvent.change(base, { target: { value: "unsloth/Qwen3-4B" } });
    expect(await screen.findByText(/Not downloaded yet/)).toBeInTheDocument();
    fireEvent.change(base, { target: { value: "someone/my-model" } });
    expect(await screen.findByText(/not in the checked list/)).toBeInTheDocument();
  });

  it("downloaded chat models: their originals are looked up only on request, then offered", async () => {
    const calls = stubPanel();
    const base = (window.fetch as unknown as { getMockImplementation: () => (u: string, i?: RequestInit) => Promise<Response> }).getMockImplementation();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: null });
        if (url === "/api/training/originals" && init?.method === "POST")
          return new Response(JSON.stringify({ checked_at: "2026-10-10T08:00:00Z", items: [
            { gguf: "GnLOLot/Mini-GGUF", original: "GnLOLot/Mini", status: "trainable", weights_bytes: 2 * 2 ** 30, gated: false },
            { gguf: "x/only-GGUF", status: "no_base_model" },
          ] }));
        if (url === "/api/training/originals") return new Response(JSON.stringify({ checked_at: null, items: [] }));
        return base(url, init);
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    const find = await screen.findByRole("button", { name: "Find the originals of my downloaded models" });
    expect(calls.some((c) => c.url === "/api/training/originals" && c.method === "POST")).toBe(false);
    fireEvent.click(find);
    expect(await screen.findByText(/1 of 2 can be trained/)).toBeInTheDocument();
    expect(screen.getByText(/x\/only-GGUF: its page does not say which model it was made from/)).toBeInTheDocument();
  });

  it("follows a running job and can stop it", async () => {
    const job = { ai_id: "a1", ai_name: "Lao helper", run: "run-002", stage: "train", status: "running", step: 12, max_steps: 60,
      loss: 1.234, eval_loss: null, vram_peak_bytes: 2 ** 30, elapsed: 30, registered: false, warning: null, error: null, log: ["Unsloth: x"] };
    const calls = stubPanel(job);
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(await screen.findByText(/Step 12 of 60 \(20%\) · loss 1.234/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start training" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Stop at the next checkpoint" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/training/stop?at_checkpoint=true")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/training/stop")).toBe(true));
  });
});

describe("an AI's training page", () => {
  it("Train opens the AI's own page, like a voice in Voices, and goes back to the list", async () => {
    stub(CHAT, [AI({ trained: true, status: "ready" })]);
    const { MyAIPage } = await import("@/pages/MyAIPage");
    renderWith(<MyAIPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Train" }));
    expect(await screen.findByRole("heading", { name: /^Training: / })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Train this AI" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Train" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All AIs" }));
    expect(await screen.findByRole("button", { name: "Train" })).toBeInTheDocument();
  });
});

describe("moving an AI to another PC", () => {
  it("exports the settings of every AI as one file", async () => {
    const calls = stub(CHAT, [AI({ trained: true, status: "ready" })]);
    const saved: Blob[] = [];
    vi.stubGlobal("URL", { ...URL, createObjectURL: (b: Blob) => (saved.push(b), "blob:x"), revokeObjectURL: () => {} });
    const { MyAIPage } = await import("@/pages/MyAIPage");
    renderWith(<MyAIPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Export settings" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(calls.some((c) => c.url === "/api/myai/export")).toBe(true);
    expect(saved[0].type).toBe("application/json;charset=utf-8");
  });

  it("downloads the AI as one .zip, with the training runs when asked", async () => {
    stub(CHAT, [AI({ trained: true, status: "ready" })]);
    const { MyAIPage } = await import("@/pages/MyAIPage");
    renderWith(<MyAIPage />);
    // less used actions are in the card's menu
    fireEvent.pointerDown(await screen.findByRole("button", { name: /^More for / }), { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download as .zip" }));
    const save = screen.getByRole("link", { name: "Save .zip" });
    expect(save).toHaveAttribute("href", "/api/myai/a1/package?training=false");
    fireEvent.click(screen.getByRole("checkbox", { name: /Include the training runs/ }));
    expect(save).toHaveAttribute("href", "/api/myai/a1/package?training=true");
    expect(screen.getByText(/To move an AI to another PC/)).toBeInTheDocument();
  });
});
