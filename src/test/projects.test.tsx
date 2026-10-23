import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { useUi } from "@/stores/ui";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const chat = (id: string, title: string, folder_id: string | null) => ({
  id, title, folder_id, pinned: false, tags: [], updated_at: "2026-10-17T01:00:00Z", created_at: "2026-10-17T01:00:00Z",
});

function stub() {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body as string | undefined });
      if (url === "/api/folders" && method === "POST") return new Response(JSON.stringify({ id: "f2", name: "Farm", created_at: "x" }));
      if (url === "/api/folders")
        return new Response(JSON.stringify([{ id: "f1", name: "Rice farm", created_at: "x", instructions: "Answer in Lao.", document_ids: null, root_path: "E:/Work/Farm" }]));
      if (url === "/api/chats" && method === "POST") return new Response(JSON.stringify({ id: "c9", title: "" }));
      if (url.startsWith("/api/chats/c9")) return new Response(JSON.stringify({ id: "c9", folder_id: "f1" }));
      if (url === "/api/chats") return new Response(JSON.stringify([chat("c1", "Harvest plan", "f1"), chat("c2", "Other", null)]));
      return new Response("[]");
    }),
  );
  return calls;
}

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProjectsPage />
    </QueryClientProvider>,
  );

describe("Projects page", () => {
  it("lists projects as cards and opens one with its chats", async () => {
    stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    expect(screen.getByRole("heading", { name: "Rice farm" })).toBeInTheDocument();
    expect(screen.getByText("Answer in Lao.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Harvest plan/ })).toBeInTheDocument();
    expect(screen.queryByText("Other")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All projects" }));
    expect(await screen.findByRole("button", { name: /1 chat/ })).toBeInTheDocument();
  });

  it("starts a new chat inside the project and opens it", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("button", { name: "New chat in this project" }));
    await waitFor(() => expect(useUi.getState().selectedChatId).toBe("c9"));
    expect(calls.find((c) => c.url === "/api/chats/c9" && c.method === "PATCH")?.body).toBe(JSON.stringify({ folder_id: "f1" }));
    expect(useUi.getState().page).toBe("chat");
  });

  it("creates a project by name and opens it", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New project" }));
    fireEvent.change(screen.getByRole("textbox", { name: "What are you working on?" }), { target: { value: "Farm" } });
    fireEvent.change(screen.getByRole("textbox", { name: /What are you trying to achieve/ }), { target: { value: "Plan the rice harvest." } });
    fireEvent.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f2" && c.method === "PATCH")).toBe(true));
    expect(calls.find((c) => c.url === "/api/folders" && c.method === "POST")?.body).toBe(JSON.stringify({ name: "Farm" }));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f2")!.body!)).toEqual({ instructions: "Plan the rice harvest.", all_documents: true });
  });

  it("in the desktop app a new project's folder is chosen with Windows' picker; nothing is copied", async () => {
    const calls = stub();
    window.desktop = { pickFolder: vi.fn(async () => "E:/Work/app") } as unknown as DesktopBridge;
    try {
      renderPage();
      fireEvent.click(await screen.findByRole("button", { name: "New project" }));
      fireEvent.change(screen.getByRole("textbox", { name: "What are you working on?" }), { target: { value: "App" } });
      fireEvent.click(screen.getByRole("button", { name: "Choose folder…" }));
      expect(await screen.findByText("E:/Work/app")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Create" }));
      await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f2" && c.method === "PATCH")).toBe(true));
      expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f2")!.body!)).toMatchObject({ root_path: "E:/Work/app" });
      expect(calls.some((c) => c.url.startsWith("/api/knowledge/documents"))).toBe(false);
    } finally {
      delete window.desktop;
    }
  });

  it("in a browser the folder cannot be chosen, and it says so", async () => {
    stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New project" }));
    expect(screen.queryByRole("button", { name: "Choose folder…" })).toBeNull();
    expect(screen.getByText(/chosen in the desktop app/)).toBeInTheDocument();
  });

  it("shows the project folder in Project settings and can remove it", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("button", { name: "Project settings…" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove the folder" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f1")!.body!)).toMatchObject({ root_path: "" });
  });
});
