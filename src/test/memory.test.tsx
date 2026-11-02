import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MemoryProposals } from "@/components/chat/MemoryProposals";
import i18n from "@/i18n";
import { MemoryPage } from "@/pages/MemoryPage";

type Call = { url: string; method: string; body: Record<string, unknown> | null };

function stub(onPost: (body: Record<string, unknown>) => Response) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ url, method, body });
      if (url === "/api/memories" && method === "POST") return onPost(body);
      if (url.startsWith("/api/memories")) return new Response(JSON.stringify([]));
      if (url === "/api/settings") return new Response(JSON.stringify({ values: { "memory.propose": true }, data_dir: "C:/d" }));
      return new Response(JSON.stringify({}));
    }),
  );
  return calls;
}

const secret = () =>
  new Response(JSON.stringify({ error: { code: "MEMORY_LOOKS_SECRET", params: { reasons: ["password"] } } }), { status: 409 });
const ok = () => new Response(JSON.stringify({ id: "m1", text: "x", tags: [], enabled: true }));

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("memory proposals under an answer", () => {
  it("saves only on Accept, with the edited text and the proposal it came from", async () => {
    const calls = stub(ok);
    wrap(<MemoryProposals messageId="a1" chatId="c1" proposals={["The user's dog is Mali."]} />);
    expect(screen.getByText("Remember this?")).toBeInTheDocument();
    expect(calls).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Fact"), { target: { value: "My dog Mali" } });
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      text: "My dog Mali",
      confirm: false,
      from_message_id: "a1",
      proposal: "The user's dog is Mali.",
    });
  });

  it("Reject drops the proposal without saving", async () => {
    const calls = stub(ok);
    wrap(<MemoryProposals messageId="a1" chatId="c1" proposals={["x"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(calls.map((c) => c.url)).toEqual(["/api/messages/a1/memory-proposals/dismiss"]));
  });
});

describe("Memory page", () => {
  it("warns about a secret and saves only after Save anyway", async () => {
    const calls = stub((body) => (body.confirm ? ok() : secret()));
    wrap(<MemoryPage />);
    fireEvent.change(await screen.findByLabelText("New fact"), { target: { value: "my password is x1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText(/This looks like a secret \(a password\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save anyway" }));
    await waitFor(() => expect(calls.filter((c) => c.method === "POST").map((c) => c.body?.confirm)).toEqual([false, true]));
  });
});

describe("memories of one project", () => {
  it("a fact can be moved from every chat to one project, and the list filtered by where it is used", async () => {
    const calls: Call[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
        if (url === "/api/folders") return new Response(JSON.stringify([{ id: "f1", name: "Farm", icon: "🌾", created_at: "x" }]));
        if (url.startsWith("/api/memories") && method === "GET")
          return new Response(JSON.stringify([
            { id: "m1", text: "Lives in Vientiane", tags: [], enabled: true, source_chat_id: null, project_id: null, created_at: "", updated_at: "" },
            { id: "m2", text: "3 hectares of rice", tags: [], enabled: true, source_chat_id: null, project_id: "f1", created_at: "", updated_at: "" },
          ]));
        if (url === "/api/settings") return new Response(JSON.stringify({ values: { "memory.propose": true }, data_dir: "C:/d" }));
        return new Response(JSON.stringify({ id: "m1", text: "x", tags: [], enabled: true, project_id: "f1" }));
      }),
    );
    wrap(<MemoryPage />);
    expect(await screen.findByText("Lives in Vientiane")).toBeInTheDocument();
    fireEvent.change(await screen.findByRole("combobox", { name: "Where it is used" }), { target: { value: "f1" } });
    expect(screen.queryByText("Lives in Vientiane")).toBeNull();
    expect(screen.getByText("3 hectares of rice")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Where it is used" }), { target: { value: "" } });
    fireEvent.change(screen.getAllByRole("combobox", { name: "Used in" })[0], { target: { value: "f1" } });
    await waitFor(() => expect(calls.some((c) => c.url === "/api/memories/m1" && c.method === "PUT")).toBe(true));
    expect(calls.find((c) => c.url === "/api/memories/m1")?.body).toMatchObject({ text: "Lives in Vientiane", project_id: "f1", set_project: true });
  });
});
