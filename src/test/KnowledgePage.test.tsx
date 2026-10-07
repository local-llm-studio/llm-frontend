import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { KnowledgeStatus } from "@/api/knowledge";
import i18n from "@/i18n";
import { KnowledgePage } from "@/pages/KnowledgePage";

const status = (o: Partial<KnowledgeStatus> = {}): KnowledgeStatus => ({
  installed: true,
  missing_module: null,
  install_command: 'pip install -e ".[rag]"',
  embed_provider: "lmstudio",
  embed_model: "text-embedding-bge-m3",
  top_k: 4,
  documents: 1,
  stale: 0,
  ...o,
});

function stubApi(s: KnowledgeStatus) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ?? null });
      const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
      if (url === "/api/knowledge/status") return json(s);
      if (url === "/api/providers") return json([]);
      if (url.endsWith("/embedding-models")) return json([{ name: "text-embedding-bge-m3", size_bytes: 1, context_length: null }]);
      if (url === "/api/knowledge/documents" && method === "GET")
        return json([
          {
            id: "d1",
            name: "farm.pdf",
            status: "ready",
            error: null,
            size_bytes: 20480,
            mime: "application/pdf",
            chunk_count: 7,
            embed_model: "text-embedding-bge-m3",
            stale: false,
            progress: null,
            created_at: "2026-10-08T00:00:00Z",
          },
          {
            id: "d2",
            name: "scan.pdf",
            status: "error",
            error: { code: "DOCUMENT_EMPTY", params: {} },
            size_bytes: 1024,
            mime: "application/pdf",
            chunk_count: 0,
            embed_model: null,
            stale: false,
            progress: null,
            created_at: "2026-10-08T00:00:00Z",
          },
        ]);
      if (url.startsWith("/api/knowledge/documents?filename=")) return json({ id: "d3" });
      if (url === "/api/knowledge/search")
        return json([{ n: 1, document_id: "d1", name: "farm.pdf", part: 2, text: "The rice harvest is in October.", score: 0.81 }]);
      return json({});
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <KnowledgePage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Knowledge page", () => {
  it("shows the install command when the extra is missing", async () => {
    stubApi(status({ installed: false, missing_module: "sqlite_vec" }));
    renderPage();
    expect(await screen.findByText("Knowledge is not installed")).toBeInTheDocument();
    expect(screen.getByText('pip install -e ".[rag]"')).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add documents" })).toBeNull();
  });

  it("lists documents with their state and uploads files as the raw body", async () => {
    const calls = stubApi(status());
    renderPage();
    const row = (await screen.findByText("farm.pdf")).closest("tr")!;
    expect(within(row).getByText("20 KB")).toBeInTheDocument();
    expect(within(row).getByText("Ready")).toBeInTheDocument();
    expect(screen.getByText(/A scanned PDF has only images/)).toBeInTheDocument();

    const file = new File(["hello"], "notes ສະບາຍດີ.txt", { type: "text/plain" });
    fireEvent.change(screen.getByLabelText("Add documents"), { target: { files: [file] } });
    await waitFor(() => expect(calls.some((c) => c.url.startsWith("/api/knowledge/documents?filename="))).toBe(true));
    const up = calls.find((c) => c.url.startsWith("/api/knowledge/documents?filename="))!;
    expect(up.url).toBe(`/api/knowledge/documents?filename=${encodeURIComponent("notes ສະບາຍດີ.txt")}`);
    expect(up.method).toBe("POST");
    expect(up.body).toBe(file);
  });

  it("asks for an embedding model before uploads, and offers re-indexing stale documents", async () => {
    stubApi(status({ embed_model: "", stale: 2 }));
    renderPage();
    expect(await screen.findByText("Choose an embedding model first.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add documents" })).toBeDisabled();
    expect(screen.getByText(/2 documents were indexed with another model/)).toBeInTheDocument();
  });

  it("tests a question against the documents", async () => {
    stubApi(status());
    renderPage();
    fireEvent.change(await screen.findByRole("textbox", { name: "Question to search for" }), {
      target: { value: "harvest?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText("The rice harvest is in October.")).toBeInTheDocument();
    expect(screen.getByText("[1] farm.pdf")).toBeInTheDocument();
    expect(screen.getByText("match 0.81")).toBeInTheDocument();
  });
});
