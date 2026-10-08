import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { RestartCard } from "@/components/settings/RestartCard";
import i18n from "@/i18n";

function stub(trainingRunning: boolean) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/training")
        return json({ job: trainingRunning ? { status: "running", stage: "train" } : null, python: "", python_found: true, llama_cpp: true });
      if (url === "/api/training/setup") return json({ task: null });
      return json({ restarting: true });
    }),
  );
  return calls;
}

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <RestartCard />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Restart backend", () => {
  it("asks first, then restarts and waits", async () => {
    const calls = stub(false);
    renderCard();
    fireEvent.click(await screen.findByRole("button", { name: "Restart backend" }));
    expect(calls).not.toContain("POST /api/system/restart");
    fireEvent.click(screen.getByRole("button", { name: "Yes, restart" }));
    await waitFor(() => expect(calls).toContain("POST /api/system/restart"));
    expect(await screen.findByText(/the page reloads by itself/)).toBeInTheDocument();
  });

  it("is not offered while training runs", async () => {
    stub(true);
    renderCard();
    expect(await screen.findByText(/wait until it ends/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restart backend" })).toBeDisabled();
  });
});
