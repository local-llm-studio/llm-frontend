import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { useUi } from "@/stores/ui";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  useUi.setState({ projectId: null, projectChatId: null, projectTab: "overview", page: "chat" }); // each test starts on the list
});

const chat = (id: string, title: string, folder_id: string | null) => ({
  id, title, folder_id, pinned: false, tags: [], updated_at: "2026-10-17T01:00:00Z", created_at: "2026-10-17T01:00:00Z",
});

const FARM = { id: "f1", name: "Rice farm", created_at: "x", instructions: "Answer in Lao.", document_ids: null, root_path: "E:/Work/Farm" };

const SHOP = { id: "f3", name: "Rice shop", icon: "🏠", created_at: "x", instructions: "", document_ids: null, root_path: null };

let notes: unknown[] = [];

function stub(project: Record<string, unknown> = {}) {
  const calls: { url: string; method: string; body?: string }[] = [];
  notes = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body as string | undefined });
      if (url === "/api/folders" && method === "POST") return new Response(JSON.stringify({ id: "f2", name: "Farm", created_at: "x" }));
      if (url === "/api/folders/f1/summary")
        return new Response(JSON.stringify({ ...FARM, ...project, summary: "## Done\n- planted rice", summary_at: "2026-11-02T01:00:00Z" }));
      if (url === "/api/folders") return new Response(JSON.stringify([{ ...FARM, ...project }, SHOP]));
      if (url === "/api/folders/f1/notes" && method === "POST")
        return new Response(JSON.stringify({ id: "n1", project_id: "f1", title: "", body: "", created_at: "2026-11-02T01:00:00Z", updated_at: "2026-11-02T01:00:00Z" }));
      if (url === "/api/folders/f1/notes") return new Response(JSON.stringify(notes));
      if (/^\/api\/folders\/f\d\/tasks$/.test(url)) return new Response(JSON.stringify([]));
      if (url === "/api/notes/n1") return new Response(JSON.stringify({ ...JSON.parse(String(init?.body)), id: "n1", project_id: "f1", created_at: "x", updated_at: "2026-11-02T02:00:00Z" }));
      if (url.startsWith("/api/memories"))
        return new Response(JSON.stringify([
          { id: "m1", text: "The farm has 3 hectares", tags: [], enabled: true, source_chat_id: null, project_id: "f1", created_at: "", updated_at: "" },
          { id: "m2", text: "The user lives in Vientiane", tags: [], enabled: true, source_chat_id: null, project_id: null, created_at: "", updated_at: "" },
        ]));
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
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    expect(within(overview).getByText("Answer in Lao.")).toBeInTheDocument();
    expect(within(overview).getByRole("button", { name: /Harvest plan/ })).toBeInTheDocument();
    expect(screen.queryByText("Other")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All projects" }));
    expect(await screen.findByRole("button", { name: /1 chat/ })).toBeInTheDocument();
  });

  it("starts a new chat inside the project and opens it there, not on the Chats page", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("button", { name: "New chat in this project" }));
    await waitFor(() => expect(useUi.getState().projectChatId).toBe("c9"));
    expect(calls.find((c) => c.url === "/api/chats/c9" && c.method === "PATCH")?.body).toBe(JSON.stringify({ folder_id: "f1" }));
    expect(useUi.getState()).toMatchObject({ page: "projects", projectId: "f1", projectTab: "chats" });
    expect(useUi.getState().selectedChatId).not.toBe("c9"); // the Chats page keeps its own chat
  });

  it("a chat of the overview opens beside the project's chat list", async () => {
    stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    fireEvent.click(within(overview).getByRole("button", { name: /Harvest plan/ }));
    expect(useUi.getState()).toMatchObject({ projectChatId: "c1", projectTab: "chats", page: "projects" });
    expect(screen.getByRole("tab", { name: "1 chat" })).toHaveAttribute("aria-selected", "true");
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
    fireEvent.click(screen.getByRole("tab", { name: "Files" }));
    const files = screen.getAllByRole("tabpanel", { hidden: true })[3];
    fireEvent.click(within(files).getByRole("button", { name: "Remove the folder" }));
    fireEvent.click(within(files).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f1")!.body!)).toMatchObject({ root_path: "" });
  });

  it("opens on the overview: summarizes the project on a click, in the app's language", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
    expect(calls.some((c) => c.url.endsWith("/summary"))).toBe(false); // nothing on its own
    fireEvent.click(screen.getByRole("button", { name: "Summarize the project" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/folders/f1/summary")?.body).toBe(JSON.stringify({ lang: "en" })));
  });

  it("shows only this project's memories on its overview, and adds new ones to it", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    expect(await within(overview).findByText("The farm has 3 hectares")).toBeInTheDocument();
    expect(within(overview).queryByText("The user lives in Vientiane")).toBeNull();
    fireEvent.change(within(overview).getByRole("textbox", { name: "New fact" }), { target: { value: "Harvest is in October" } });
    fireEvent.click(within(overview).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/memories" && c.method === "POST")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/memories" && c.method === "POST")!.body!)).toMatchObject({
      text: "Harvest is in October",
      project_id: "f1",
      set_project: true,
    });
  });

  it("a new chat starts with the project's model, set in its Settings tab", async () => {
    const calls = stub({ defaults: { provider: "ollama", model: "gemma3:4b" } });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("button", { name: "New chat in this project" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/chats/c9" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/chats/c9" && c.method === "PATCH")!.body!)).toEqual({
      folder_id: "f1",
      provider: "ollama",
      model: "gemma3:4b",
    });
    fireEvent.click(screen.getByRole("tab", { name: "Settings" }));
    const settings = screen.getAllByRole("tabpanel", { hidden: true })[5];
    fireEvent.change(within(settings).getByRole("combobox", { name: "Model app or My AI" }), { target: { value: "" } });
    fireEvent.click(within(settings).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f1")!.body!)).toEqual({
      name: "Rice farm",
      role: "",
      instructions: "Answer in Lao.",
      defaults: {},
    });
  });

  it("links another project from the overview, and opens or unlinks it there", async () => {
    const calls = stub({ links: [] });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    expect(within(overview).getByText("Not linked to another project yet.")).toBeInTheDocument();
    fireEvent.change(within(overview).getByRole("combobox", { name: "Link a project…" }), { target: { value: "f3" } });
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f1")!.body!)).toEqual({ links: ["f3"] });
  });

  it("a linked project can be opened from the overview or unlinked", async () => {
    const calls = stub({ links: ["f3"] });
    renderPage();
    expect(await screen.findByText("Shares with 🏠 Rice shop")).toBeInTheDocument(); // on its card
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    fireEvent.click(within(overview).getByRole("button", { name: "Unlink Rice shop" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f1" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f1")!.body!)).toEqual({ links: [] });
    fireEvent.click(within(overview).getByRole("button", { name: "Rice shop" }));
    expect(useUi.getState().projectId).toBe("f3");
  });

  it("notes: a new note is made, written in and saved by itself", async () => {
    const calls = stub();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    const panel = screen.getAllByRole("tabpanel", { hidden: true })[1];
    expect(await within(panel).findByText("No notes yet.")).toBeInTheDocument();
    notes = [{ id: "n1", project_id: "f1", title: "", body: "", created_at: "2026-11-02T01:00:00Z", updated_at: "2026-11-02T01:00:00Z" }];
    fireEvent.click(within(panel).getAllByRole("button", { name: "New note" })[0]);
    fireEvent.change(await within(panel).findByRole("textbox", { name: "Note title" }), { target: { value: "Harvest" } });
    fireEvent.change(await within(panel).findByRole("textbox", { name: "Note" }), { target: { value: "- [ ] rent a truck" } });
    await waitFor(() => expect(calls.some((c) => c.url === "/api/notes/n1" && c.method === "PUT")).toBe(true), { timeout: 3000 });
    const last = calls.filter((c) => c.url === "/api/notes/n1").at(-1)!;
    expect(JSON.parse(last.body!)).toEqual({
      icon: "",
      title: "Harvest",
      body: "- [ ] rent a truck", // the Markdown a project chat reads
    });
    // deleting is on the page's row in the list
    fireEvent.pointerDown(within(panel).getByRole("button", { name: /^More for / }), { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Delete note" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/notes/n1" && c.method === "DELETE")).toBe(true));
  });

  it("notes: shows its own pictures (never a web one) and sizes the one the caret is on", async () => {
    const pic = "![field](/api/note-files/f1/ab12.png)";
    const calls = stub();
    notes = [
      {
        id: "n1",
        project_id: "f1",
        title: "Field",
        body: `${pic}\n\n![web](https://example.com/x.png)`,
        created_at: "2026-11-02T01:00:00Z",
        updated_at: "2026-11-02T01:00:00Z",
      },
    ];
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    const panel = screen.getAllByRole("tabpanel", { hidden: true })[1];
    // reading: the note's own picture is shown, a web picture stays a link (nothing is loaded)
    expect(await within(panel).findByRole("img", { name: "field" })).toHaveAttribute("src", "/api/note-files/f1/ab12.png");
    expect(within(panel).getByRole("link", { name: "web" })).toHaveAttribute("href", "https://example.com/x.png");
    fireEvent.click(within(panel).getAllByRole("button", { name: "Edit" })[0]); // the top bar's
    // writing: the picture is shown with its sizes on it; a code box comes from the toolbar
    fireEvent.click(within(panel).getByRole("button", { name: "50%" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/notes/n1" && c.method === "PUT")).toBe(true), { timeout: 3000 });
    const saved = JSON.parse(calls.filter((c) => c.url === "/api/notes/n1").at(-1)!.body!);
    expect(saved.body.split("\n")[0]).toBe('![field](/api/note-files/f1/ab12.png "50%")');
    fireEvent.click(within(panel).getByRole("button", { name: "Code box" }));
    expect(await within(panel).findByRole("textbox", { name: "Code (Plain text)" })).toBeInTheDocument();
  });

  it("notes: to-dos tick while reading; code boxes indent, move, and come from VS Code with their language", async () => {
    const calls = stub();
    notes = [
      {
        id: "n1",
        project_id: "f1",
        title: "Plan",
        body: "- [ ] rent a truck\n- [ ] call Noy\n```python\ndef go():\n```",
        created_at: "2026-11-02T01:00:00Z",
        updated_at: "2026-11-02T01:00:00Z",
      },
    ];
    const lastBody = () => JSON.parse(calls.filter((c) => c.url === "/api/notes/n1").at(-1)!.body!).body as string;
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    const panel = screen.getAllByRole("tabpanel", { hidden: true })[1];
    // reading: the second to-do's box ticks it (and the page stays to read)
    const boxes = await within(panel).findAllByRole("checkbox");
    fireEvent.click(boxes[1]);
    await waitFor(() => expect(lastBody()).toBe("- [ ] rent a truck\n- [x] call Noy\n```python\ndef go():\n```"), { timeout: 3000 });
    expect(within(panel).queryByRole("textbox", { name: "Note" })).toBeNull();

    fireEvent.click(within(panel).getAllByRole("button", { name: "Edit" })[0]);
    // Enter after "def go():" goes one step deeper (Python's four spaces)
    const code = within(panel).getByRole("textbox", { name: "Code (python)" }) as HTMLTextAreaElement;
    code.setSelectionRange(9, 9);
    fireEvent.keyDown(code, { key: "Enter" });
    await waitFor(() => expect(lastBody()).toContain("```python\ndef go():\n    \n```"), { timeout: 3000 });
    // the code box goes up past the to-dos
    fireEvent.click(within(panel).getByRole("button", { name: "Move up" }));
    await waitFor(() => expect(lastBody().startsWith("```python")).toBe(true), { timeout: 3000 });

    // code copied from VS Code becomes a code box in its language
    const text = within(panel).getAllByRole("textbox", { name: "Note" }).at(-1)!;
    const data: Record<string, string> = { "text/plain": "const a = 1;\nconst b = 2;", "vscode-editor-data": JSON.stringify({ mode: "typescriptreact" }) };
    fireEvent.paste(text, { clipboardData: { files: [], getData: (k: string) => data[k] ?? "" } });
    expect(await within(panel).findByRole("textbox", { name: "Code (tsx)" })).toHaveValue("const a = 1;\nconst b = 2;");
  });

  it("gives a linked project its part of the work from this project's overview", async () => {
    const calls = stub({ links: ["f3"], role: "the farm work" });
    renderPage();
    expect(await screen.findByText("the farm work")).toBeInTheDocument(); // on its card
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    expect(within(overview).getByText("Not set (it can do any part)")).toBeInTheDocument(); // the shop has none yet
    fireEvent.click(within(overview).getByRole("button", { name: "Give Rice shop its part of the work" }));
    fireEvent.change(within(overview).getByRole("textbox", { name: "Give Rice shop its part of the work" }), { target: { value: "selling the rice" } });
    fireEvent.click(within(overview).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/folders/f3" && c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/folders/f3")!.body!)).toEqual({ role: "selling the rice" });
  });

  it("links at most 5 projects: then the list to link another is gone", async () => {
    stub({ links: ["f3", "x1", "x2", "x3", "x4"] });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    const overview = screen.getAllByRole("tabpanel", { hidden: true })[2];
    expect(within(overview).getByText("5/5")).toBeInTheDocument();
    expect(within(overview).queryByRole("combobox", { name: "Link a project…" })).toBeNull();
    expect(within(overview).getByText(/links to 5 projects at most/)).toBeInTheDocument();
  });

  it("notes are searched by their title and text", async () => {
    stub();
    notes = [
      { id: "n1", project_id: "f1", title: "Harvest", body: "rent a truck", created_at: "x", updated_at: "2026-11-02T01:00:00Z" },
      { id: "n2", project_id: "f1", title: "Prices", body: "rice 9000 kip", created_at: "x", updated_at: "2026-11-02T01:00:00Z" },
    ];
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Rice farm/ }));
    fireEvent.click(screen.getByRole("tab", { name: "Notes" }));
    const panel = screen.getAllByRole("tabpanel", { hidden: true })[1];
    fireEvent.change(await within(panel).findByRole("searchbox", { name: "Search notes" }), { target: { value: "truck" } });
    expect(within(panel).getByRole("button", { name: "Harvest" })).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Prices" })).toBeNull();
  });
});
