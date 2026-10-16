import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { CustomizePage } from "@/pages/CustomizePage";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function stub(notionSet: boolean) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/agent")
        return new Response(JSON.stringify({
          elevated: false, protected: [], approval_seconds: 120, tools: [], extra: { installed: true, install_command: "" },
          settings: { enabled: true, roots: [], apps: [], policy: { T0: "ask", T1: "ask", T2: "ask" }, max_steps: 8, run_command: false,
            web_fetch: false, max_task_steps: 100, max_task_minutes: 60, ready_percent: 80, spotify_client_id: "", spotify_client_secret: "",
            protected_extra: [], protected_off: [], notion_token: "", notion_token_set: notionSet },
        }));
      return new Response("[]");
    }),
  );
}

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CustomizePage />
    </QueryClientProvider>,
  );

describe("Customize (connectors, prompts, schedules)", () => {
  it("lists connectors: Notion can be connected, the others are coming", async () => {
    stub(false);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Connect Notion" }));
    expect(screen.getByRole("dialog", { name: "Notion" })).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByLabelText("Notion integration secret")).toBeInTheDocument();
    const drive = screen.getByText("Google Drive").closest("li") as HTMLElement;
    expect(within(drive).getByText("Coming soon")).toBeInTheDocument();
    expect(within(drive).queryByRole("button")).toBeNull();
  });

  it("marks a connected service, searches, and switches tabs", async () => {
    stub(true);
    renderPage();
    expect(await screen.findByRole("button", { name: "Notion is connected: settings" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search connectors" }), { target: { value: "mail" } });
    expect(screen.getByText("Gmail")).toBeInTheDocument();
    expect(screen.queryByText("Slack")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Prompt library" }));
    expect(await screen.findByRole("button", { name: "Add a prompt" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Scheduled" }));
    expect(await screen.findByRole("button", { name: "Add a scheduled prompt" })).toBeInTheDocument();
  });
});
