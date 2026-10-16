import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Skill } from "@/api/skills";
import { pickerItems, skillCommand } from "@/components/chat/PromptPicker";
import { PluginsTab } from "@/components/customize/PluginsTab";
import { SkillsTab } from "@/components/customize/SkillsTab";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const skill = (over: Partial<Skill> = {}): Skill => ({
  id: "s1",
  name: "meeting-notes",
  description: "Minutes from notes",
  body: "# Meeting notes",
  enabled: true,
  source: "catalog",
  plugin: null,
  updated_at: "x",
  ...over,
});

type Call = { url: string; method: string; body?: unknown };

function stub(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body });
      const key = `${method} ${url.split("?")[0]}`;
      const value = key in routes ? routes[key] : url === "/api/settings" ? { values: { "skills.auto": true } } : [];
      return new Response(JSON.stringify(value));
    }),
  );
  return calls;
}

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("Customize › Skills", () => {
  it("lists your skills with on/off, and Discover adds one from the catalog", async () => {
    const calls = stub({
      "GET /api/skills": [skill(), skill({ id: "s2", name: "code-review", description: "Reviews", plugin: { id: "p", name: "Developer", enabled: false }, source: "plugin" })],
      "GET /api/skills/catalog": [
        { name: "meeting-notes", description: "Minutes", body: "b", category: "work", installed: true },
        { name: "email-writer", description: "Emails", body: "# Email", category: "writing", installed: false },
      ],
    });
    wrap(<SkillsTab />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Use meeting-notes" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url === "/api/skills/s1")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "PATCH")!.body as string)).toEqual({ enabled: false });
    // a plugin's skill: no Remove button, and its plugin is off
    const pluginRow = screen.getByText("/code-review").closest("li") as HTMLElement;
    expect(within(pluginRow).getByText("from Developer")).toBeInTheDocument();
    expect(within(pluginRow).getByText("its plugin is off")).toBeInTheDocument();
    expect(within(pluginRow).queryByRole("button", { name: "Remove" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    expect(await screen.findByRole("img", { name: "meeting-notes is added" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add email-writer" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/skills/catalog/email-writer")).toBe(true));
  });

  it("shows an imported file in full before adding it", async () => {
    const calls = stub({
      "POST /api/skills/import": {
        skills: [{ name: "weekly-report", description: "Weekly report", body: "Use three headings.", exists: false }],
        ignored: ["r/run.ps1"],
      },
    });
    wrap(<SkillsTab />);
    const file = new File(["zip"], "r.zip");
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Import…", { selector: "input" }), { target: { files: [file] } });
    });
    const dialog = await screen.findByRole("dialog", { name: "Import 1 skill" });
    expect(within(dialog).getByText("Use three headings.")).toBeInTheDocument();
    expect(within(dialog).getByText("r/run.ps1")).toBeInTheDocument();
    expect(calls.filter((c) => c.url.startsWith("/api/skills/import"))[0].url).toContain("dry_run=true");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/skills/import?filename=r.zip")).toBe(true));
  });

  it("creates a skill and turns the automatic choice off", async () => {
    const calls = stub({ "GET /api/skills": [] });
    wrap(<SkillsTab />);
    expect(await screen.findByText(/No skills yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Let the AI choose/ }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url === "/api/settings")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Create skill" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Name" }), { target: { value: "my-style" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Description" }), { target: { value: "How I write" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Instructions" }), { target: { value: "Short." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/skills")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "POST")!.body as string)).toEqual({ name: "my-style", description: "How I write", body: "Short." });
  });
});

describe("Customize › Plugins", () => {
  it("adds the featured plugin and lists what a plugin needs", async () => {
    const calls = stub({
      "GET /api/plugins/catalog": [
        { slug: "productivity", name: "Productivity", description: "Everyday", skills: [{ name: "task-planner", description: "d" }], prompts: ["Plan my day"], requires: [], color: "green", featured: true, installed: false },
        { slug: "notion", name: "Notion workspace", description: "Notes", skills: [], prompts: ["Save"], requires: ["notion"], color: "slate", featured: false, installed: true },
      ],
    });
    wrap(<PluginsTab />);
    const banner = await screen.findByRole("region", { name: "Productivity" });
    fireEvent.click(within(banner).getByRole("button", { name: "Add" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/plugins/catalog/productivity")).toBe(true));
    expect(screen.getByText(/needs Notion/)).toBeInTheDocument();
  });

  it("switches a plugin off and removes it after asking", async () => {
    const calls = stub({
      "GET /api/plugins": [
        { id: "p1", slug: "developer", name: "Developer", description: "Code", version: "", source: "catalog", requires: [], enabled: true, skills: [{ id: "s", name: "code-review", description: "Reviews", enabled: true }], prompts: [{ id: "x", title: "Write tests" }], created_at: "x" },
      ],
    });
    wrap(<PluginsTab />);
    fireEvent.click(screen.getByRole("button", { name: "Yours" }));
    fireEvent.click(await screen.findByRole("button", { name: /Developer/ }));
    expect(screen.getByText("Write tests")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Use Developer" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && c.url === "/api/plugins/p1")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    const dialog = screen.getByRole("dialog", { name: "Remove Developer?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url === "/api/plugins/p1")).toBe(true));
  });
});

describe("skills in the message box", () => {
  it("lists matching skills before saved prompts, and /name closes the list", () => {
    const skills = [skill(), skill({ id: "s2", name: "email-writer", description: "Emails" })];
    const prompts = [{ id: "p", title: "Email boss", text: "Write to my boss", updated_at: "x" }];
    expect(pickerItems(skills, prompts, "email").map((i) => i.title)).toEqual(["/email-writer", "Email boss"]);
    expect(pickerItems(skills, prompts, "").map((i) => i.title)).toEqual(["/meeting-notes", "/email-writer", "Email boss"]);
    const names = new Set(skills.map((s) => s.name));
    expect(skillCommand("/email-writer ask for leave", names)).toBe("email-writer");
    expect(skillCommand("/email-writer", names)).toBeNull(); // still typing the name
    expect(skillCommand("/other x", names)).toBeNull();
  });
});
