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
  id: "a1", slug: "lao-a1", name: "Lao helper", method: "finetune", base_provider: "ollama", base_model: "qwen3:4b",
  teacher_provider: null, teacher_model: null, system_prompt: "Answer in Lao.", params: {}, use_knowledge: false,
  use_memory: true, agent_mode: false, pivot_lang: "", license_note: "", status: "draft", folder: "E:/Models/my-ai/lao-a1",
  version: 1, trained: false, unusable_reason: null, created_at: "", updated_at: "", ...over,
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
    // distill needs a student and a teacher
    const [student, teacher] = screen.getAllByRole("group").filter((g) => g.tagName === "FIELDSET");
    await within(student).findByRole("option", { name: "qwen3:4b" });
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    fireEvent.change(within(student).getByRole("combobox", { name: "Model" }), { target: { value: "qwen3:4b" } });
    await within(teacher).findByRole("option", { name: "gemma3:4b" });
    fireEvent.change(within(teacher).getByRole("combobox", { name: "Model" }), { target: { value: "gemma3:4b" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(await screen.findByRole("button", { name: "Create" }));
    expect(await screen.findByText("E:/Models/my-ai/mine-new")).toBeInTheDocument();
    const post = calls.find((c) => c.url === "/api/myai" && c.method === "POST");
    expect(post?.body).toMatchObject({ name: "Mine", method: "distill", base_model: "qwen3:4b", teacher_provider: "ollama", teacher_model: "gemma3:4b" });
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
    const calls = stub(CHAT, [AI({}), AI({ id: "a2", name: "Tiny", method: "scratch", unusable_reason: "AI_NOT_TRAINED" })]);
    renderWith(<ChatSettingsPanel />);
    const provider = await screen.findByRole("combobox", { name: "Provider" });
    fireEvent.change(provider, { target: { value: "myai" } });
    const model = screen.getByRole("combobox", { name: "Model" });
    expect(await within(model).findByRole("option", { name: "Lao helper · v1" })).toBeEnabled();
    expect(within(model).getByRole("option", { name: /Tiny \(not trained yet/ })).toBeDisabled();
    fireEvent.change(model, { target: { value: "a1" } });
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ ai_id: "a1" }));
  });

  it("locks the AI's settings while it is set", async () => {
    act(() => useUi.setState({ selectedChatId: "c1" }));
    stub({ ...CHAT, ai_id: "a1", ai_version_id: "v1", system_prompt: "Answer in Lao." }, [AI({})]);
    renderWith(<ChatSettingsPanel />);
    expect(await screen.findByRole("combobox", { name: "Provider" })).toHaveValue("myai");
    expect(await screen.findByText(/Its settings come from the AI/)).toBeInTheDocument();
    for (const box of screen.getAllByRole("textbox")) expect(box).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Use memory/ })).toBeDisabled();
  });
});

describe("Train panel", () => {
  it("shows the commands for this AI's folder and registers an exported run", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        if (url.endsWith("/exports"))
          return new Response(JSON.stringify([{ run: "run-001", file: "x.gguf", bytes: 400 * 2 ** 20, base_model: "unsloth/Qwen2.5-0.5B-Instruct",
            measured: { seconds: 600, vram_peak_bytes: 3 * 2 ** 30 }, ollama_model: "my-ai-x:run-001", registered: false }]));
        return new Response(JSON.stringify(AI({ trained: true })));
      }),
    );
    renderWith(<TrainingPanel ai={AI({})} />);
    expect(screen.getByText(/training.prepare --ai "E:\/Models\/my-ai\/lao-a1"/)).toBeInTheDocument();
    expect(await screen.findByText(/10 min, peak VRAM 3 GB/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    await waitFor(() => expect(calls).toContainEqual({ url: "/api/myai/a1/register", method: "POST" }));
  });
});
