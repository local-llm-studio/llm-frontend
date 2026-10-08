import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CreateAIWizard } from "@/components/myai/CreateAIWizard";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";

function stub() {
  const calls: { url: string; method: string; body: Record<string, unknown> | null }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/providers") return json([{ name: "lmstudio", base_url: "x", reachable: true, capabilities: {} }]);
      if (url === "/api/providers/lmstudio/models") return json([{ name: "google/gemma-4-e2b", size_bytes: 1, context_length: 1 }]);
      if (url.startsWith("/api/catalog?"))
        return json({
          reachable: true,
          quantization: "Q4_K_M",
          models: [
            { repo: "scb10x/typhoon", name: "Typhoon", kind: "chat", size: 2.5e9, license: "gemma", tags: ["th"], installed: false },
            { repo: "x/coder", name: "Coder", kind: "chat", size: 2e9, license: null, tags: ["tools"], installed: false },
          ],
        });
      if (url === "/api/system") return json({ gpu: { status: "ok", vram_total_bytes: 4 * 1024 ** 3 } });
      if (url === "/api/templates" && method === "POST") return json({ id: "t9", ...(JSON.parse(String(init?.body)) as object) });
      if (url === "/api/evals/sets" && method === "GET") return json([{ id: "s1", name: "Starter", created_at: "", item_count: 2 }]);
      if (url === "/api/evals/sets/s1")
        return json({
          id: "s1",
          name: "Starter",
          items: [
            { id: "i1", prompt: "Translate", reference: "", checks: [], language: "lo", tags: ["translation"] },
            { id: "i2", prompt: "17 × 23", reference: "391", checks: [], language: "en", tags: ["math"] },
          ],
        });
      if (url === "/api/chats" && method === "POST") return json({ id: "c7", messages: [] });
      return json({});
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Create AI", () => {
  it("builds a translator from a purpose, a model and a name, with a matching test set", async () => {
    const calls = stub();
    const onDone = vi.fn();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CreateAIWizard onDone={onDone} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: /Translator/ }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    // Suggestions fit the purpose: the Thai model comes before the coding one.
    expect(await screen.findByText("Typhoon")).toBeInTheDocument();
    const order = screen.getAllByText(/^(Typhoon|Coder)$/).map((e) => e.textContent);
    expect(order).toEqual(["Typhoon", "Coder"]);
    fireEvent.change(await screen.findByRole("combobox", { name: "Model" }), { target: { value: "google/gemma-4-e2b" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByDisplayValue("Translator")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Create and open a chat" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    const tpl = calls.find((c) => c.url === "/api/templates" && c.method === "POST")!.body!;
    expect(tpl).toMatchObject({ purpose: "translator", provider: "lmstudio", model: "google/gemma-4-e2b", use_knowledge: false });
    expect(String(tpl.system_prompt)).toMatch(/Lao, Thai and English/);
    const set = calls.find((c) => c.url === "/api/evals/sets" && c.method === "POST")!.body!;
    expect((set.items as { tags: string[] }[]).map((i) => i.tags)).toEqual([["translation"]]);
    expect(calls.find((c) => c.url === "/api/chats")?.body).toEqual({ template_id: "t9" });
    expect(useUi.getState().selectedChatId).toBe("c7");
  });
});
