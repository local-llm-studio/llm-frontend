import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTargetModels, useTargetProviders } from "@/api/llama";

afterEach(() => vi.unstubAllGlobals());

function stub(installed: boolean, files: object[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/providers") return json([{ name: "ollama", reachable: true, capabilities: {} }, { name: "lmstudio", reachable: false, capabilities: {} }]);
      if (url === "/api/llama/status") return json({ installed, running: false, model: null, version: "b1", bytes: 1, download: { state: "idle", bytes: 0, total: 0, error: null } });
      if (url === "/api/llama/models") return json(files);
      return json([]);
    }),
  );
}

const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
const FILE = { name: "eco-run-003-Q4_K_M", ai_id: "a1", ai_name: "Eco", version: 4, bytes: 1_000_000_000 };

describe("Compare and Evaluate on the engine in the app", () => {
  it("offer it once it is downloaded and a My AI file exists, with the files as its models", async () => {
    stub(true, [FILE]);
    const providers = renderHook(() => useTargetProviders(), { wrapper });
    await waitFor(() => expect(providers.result.current).toEqual(["ollama", "lmstudio", "llamacpp"]));
    const models = renderHook(() => useTargetModels("llamacpp"), { wrapper });
    await waitFor(() => expect(models.result.current.data).toEqual([{ name: FILE.name, size_bytes: FILE.bytes, context_length: null }]));
  });

  it("do not offer it before it is downloaded", async () => {
    stub(false, [FILE]);
    const providers = renderHook(() => useTargetProviders(), { wrapper });
    await waitFor(() => expect(providers.result.current).toEqual(["ollama", "lmstudio"]));
  });
});
