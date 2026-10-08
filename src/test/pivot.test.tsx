import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ChatDetail, Message } from "@/api/types";
import { MessageItem } from "@/components/chat/MessageItem";
import { PivotSetting } from "@/components/chat/PivotSetting";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("pivot translation", () => {
  it("downloads the 3 GB model only after a second, explicit click", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        return new Response(
          JSON.stringify({
            installed: true,
            missing_module: null,
            install_command: "pip",
            downloaded: false,
            loaded: false,
            device: null,
            model: "Nextcloud-AI/madlad400-3b-mt-ct2-int8",
            license: "Apache-2.0",
            size_bytes: 2976755501,
            download: { state: "missing", total_bytes: null, done_bytes: 0, error_code: null },
          }),
        );
      }),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <PivotSetting chat={{ id: "c1", pivot_lang: "" } as ChatDetail} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/MADLAD-400 translation model \(2\.8 GB, license Apache-2\.0\)/)).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Download the translation model…" }));
    expect(calls.some((c) => c.method === "POST")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Yes, download it" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/translate/download" && c.method === "POST")).toBe(true));
  });

  it("switches an answer between Lao and what the model wrote", () => {
    const m = {
      id: "a1",
      chat_id: "c1",
      parent_id: "u1",
      role: "assistant",
      content: "ວຽງຈັນ",
      status: "complete",
      model: "m",
      provider: "ollama",
      duration_ms: null,
      tokens_per_sec: null,
      prompt_tokens: null,
      completion_tokens: null,
      rating: null,
      corrections_used: null,
      error_code: null,
      created_at: "2026-10-08T00:00:00Z",
      pivot: { lang: "en", original: "Vientiane" },
    } as Message;
    const noop = vi.fn();
    render(<MessageItem message={m} busy={false} onStop={noop} onRegenerate={noop} onEdit={noop} onSwitchVersion={noop} onChooseModel={noop} />);
    expect(screen.getByText("ວຽງຈັນ")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show what the model saw (English)" }));
    expect(screen.getByText("Vientiane")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show the Lao text" }));
    expect(screen.getByText("ວຽງຈັນ")).toBeInTheDocument();
  });
});
