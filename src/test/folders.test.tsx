import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatList } from "@/components/shell/ChatList";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";

const now = new Date().toISOString();
const chat = (id: string, title: string, folder_id: string | null = null) => ({
  id, kind: "chat", title, folder_id, updated_at: now, pinned: false, tags: [],
});

type Call = { url: string; method: string; body: unknown };

function stub() {
  const calls: Call[] = [];
  let folders = [{ id: "f1", name: "Lao work", created_at: now }];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/chats") return json([chat("c1", "In the folder", "f1"), chat("c2", "Loose chat")]);
      if (url === "/api/folders" && method === "POST") {
        const f = { id: "f2", name: body.name, created_at: now };
        folders = [...folders, f];
        return json(f);
      }
      if (url === "/api/folders") return json(folders);
      if (url === "/api/folders/f2" && method === "PATCH") {
        folders = folders.map((f) => (f.id === "f2" ? { ...f, name: body.name } : f));
        return json(folders[1]);
      }
      return json({});
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => act(() => useUi.setState({ selectedChatId: "c2" })));
afterEach(() => vi.unstubAllGlobals());

function renderList() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ChatList />
    </QueryClientProvider>,
  );
}

describe("chat folders", () => {
  it("shows a folder's chats only in the folder, and it opens and closes", async () => {
    stub();
    renderList();
    const folder = await screen.findByRole("region", { name: "Lao work" });
    expect(within(folder).getByText("In the folder")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Today" })).not.toHaveTextContent("In the folder");
    expect(screen.getByRole("region", { name: "Today" })).toHaveTextContent("Loose chat");
    fireEvent.click(within(folder).getByRole("button", { expanded: true }));
    expect(within(folder).queryByText("In the folder")).toBeNull();
  });

  it("a new folder starts in its name field, and Enter saves the name", async () => {
    const calls = stub();
    renderList();
    await screen.findByRole("region", { name: "Lao work" });
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    const name = await screen.findByRole("textbox", { name: "Folder name" });
    expect(calls.find((c) => c.url === "/api/folders" && c.method === "POST")?.body).toEqual({ name: "New folder" });
    fireEvent.change(name, { target: { value: "Thai docs" } });
    fireEvent.keyDown(name, { key: "Enter" });
    await waitFor(() => expect(calls.find((c) => c.url === "/api/folders/f2")?.body).toEqual({ name: "Thai docs" }));
  });
});

describe("temporary chat (Phase 12 item 94)", () => {
  it("starts a temporary chat from the list header", async () => {
    const calls = stub();
    renderList();
    fireEvent.click(await screen.findByRole("button", { name: "Temporary chat (leaves no trace)" }));
    await waitFor(() =>
      expect(calls.find((c) => c.url === "/api/chats" && c.method === "POST")?.body).toEqual({ temporary: true }),
    );
  });
});
