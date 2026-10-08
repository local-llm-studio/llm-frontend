import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { PromptTemplate } from "@/api/templates";
import i18n from "@/i18n";
import { TemplatesPage } from "@/pages/TemplatesPage";
import { useUi } from "@/stores/ui";

const tpl = (o: Partial<PromptTemplate> = {}): PromptTemplate => ({
  id: "t1",
  name: "Lao ↔ Thai translator",
  system_prompt: "You are a careful translator",
  provider: null,
  model: null,
  params: {},
  tags: ["starter"],
  use_knowledge: false,
  use_memory: true,
  agent_mode: false,
  pivot_lang: "",
  purpose: "translator",
  created_at: "2026-10-08T00:00:00Z",
  updated_at: "2026-10-08T00:00:00Z",
  ...o,
});

function stub(seeded: boolean) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  let isSeeded = seeded;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url, method, body });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/templates" && method === "GET") return json({ items: isSeeded ? [tpl()] : [], seeded: isSeeded });
      if (url === "/api/templates/seed") {
        isSeeded = true;
        return json({ added: body.items.length });
      }
      if (url === "/api/chats" && method === "POST") return json({ id: "c9", messages: [] });
      if (url.startsWith("/api/templates/")) return json(tpl({ ...body, id: "t1" }));
      return json([]);
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <TemplatesPage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Prompt library", () => {
  it("adds the starter templates once, in the UI language", async () => {
    const calls = stub(false);
    renderPage();
    expect(await screen.findByText("Lao ↔ Thai translator")).toBeInTheDocument();
    const seed = calls.filter((c) => c.url === "/api/templates/seed");
    expect(seed).toHaveLength(1);
    const names = (seed[0].body as { items: { name: string }[] }).items.map((i) => i.name);
    expect(names).toEqual(["Lao ↔ Thai translator", "Code reviewer", "Summarizer", "Lao writing helper"]);
  });

  it("starts a chat from a template and saves edits", async () => {
    const calls = stub(true);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New chat" }));
    await waitFor(() => expect(useUi.getState().selectedChatId).toBe("c9"));
    expect(calls.find((c) => c.url === "/api/chats")?.body).toEqual({ template_id: "t1" });

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Tags"), { target: { value: "lao, work" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({ name: "Lao ↔ Thai translator", tags: ["lao", "work"] });
    expect(calls.some((c) => c.url === "/api/templates/seed")).toBe(false);
  });
});
