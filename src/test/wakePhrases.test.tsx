import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { VoiceCard } from "@/components/settings/VoiceCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("wake phrases in Settings", () => {
  it("adds and removes phrases as a comma list", async () => {
    const patches: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PATCH") patches.push(JSON.parse(String(init.body)));
        if (url === "/api/settings") return new Response(JSON.stringify({ values: { "voice.wake_phrase": "Hello, ສະບາຍດີ", "voice.wake_word": true } }));
        return new Response("{}");
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VoiceCard />
      </QueryClientProvider>,
    );
    fireEvent.change(await screen.findByRole("textbox", { name: "Add" }), { target: { value: "Hey" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(patches).toContainEqual({ "voice.wake_phrase": "Hello, ສະບາຍດີ, Hey" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Hello" }));
    await waitFor(() => expect(patches).toContainEqual({ "voice.wake_phrase": "ສະບາຍດີ" }));
  });
});
