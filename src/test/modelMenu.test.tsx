import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ChatDetail } from "@/api/types";
import { ModelMenu } from "@/components/chat/ModelMenu";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const chat = { id: "c1", provider: "ollama", model: "a:1b", ai_id: null, messages: [] } as unknown as ChatDetail;
const open = (name: RegExp) => fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0, ctrlKey: false });

describe("the model menu in the chat header", () => {
  it("switches the model or the AI at once, and opens all settings", async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
        if (url.startsWith("/api/providers/ollama/models")) return new Response(JSON.stringify([{ name: "a:1b" }, { name: "b:4b" }]));
        if (url === "/api/myai") return new Response(JSON.stringify({ root: "x", items: [{ id: "ai1", name: "Eco", version: 9, status: "ready" }] }));
        return new Response(JSON.stringify(chat));
      }),
    );
    const onAll = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ModelMenu chat={chat} onAllSettings={onAll} />
      </QueryClientProvider>,
    );
    open(/a:1b/);
    fireEvent.click(await screen.findByRole("menuitem", { name: "b:4b" }));
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ model: "b:4b" }));
    open(/a:1b/);
    fireEvent.click(await screen.findByRole("menuitem", { name: /Eco · v9/ }));
    await waitFor(() => expect(calls.filter((c) => c.method === "PATCH")[1]?.body).toEqual({ ai_id: "ai1" }));
    open(/a:1b/);
    fireEvent.click(await screen.findByRole("menuitem", { name: "All settings…" }));
    expect(onAll).toHaveBeenCalled();
  });
});
