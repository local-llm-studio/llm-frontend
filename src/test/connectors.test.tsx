import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ConnectorsCard } from "@/components/settings/ConnectorsCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const status = (set: boolean) => ({
  elevated: false, protected: [], approval_seconds: 120, tools: [], extra: { installed: true, install_command: "" },
  settings: { enabled: true, roots: [], apps: [], policy: { T0: "ask", T1: "ask", T2: "ask" }, max_steps: 8, run_command: false,
    web_fetch: false, max_task_steps: 100, max_task_minutes: 60, ready_percent: 80, spotify_client_id: "", spotify_client_secret: "",
    protected_extra: [], protected_off: [], notion_token: "", notion_token_set: set },
});

describe("Settings › Connectors (Phase 12 item 100)", () => {
  it("saves the Notion secret, never shows it, and tests the connection", async () => {
    const puts: unknown[] = [];
    let saved = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          puts.push(JSON.parse(String(init.body)));
          saved = true;
          return new Response(JSON.stringify(status(true)));
        }
        if (url === "/api/agent/connectors/notion/test") return new Response(JSON.stringify({ name: "Studio", workspace: "Home" }));
        return new Response(JSON.stringify(status(saved)));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ConnectorsCard />
      </QueryClientProvider>,
    );
    fireEvent.change(await screen.findByLabelText("Notion integration secret"), { target: { value: "ntn_abc123" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(puts[0]).toEqual({ notion_token: "ntn_abc123" }));
    expect(await screen.findByPlaceholderText("Secret saved (type to replace)")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
    expect(await screen.findByText("Connected as Studio in the workspace Home.")).toBeInTheDocument();
  });
});
