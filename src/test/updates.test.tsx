import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { UpdatesCard } from "@/components/settings/UpdatesCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function stub(enabled: boolean) {
  const calls: { url: string; method: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/settings")
        return json({ values: { "updates.enabled": enabled, "updates.feed_url": "https://api.github.com/x", "updates.last_check": "" }, data_dir: "C:/d" });
      const release = {
        version: "0.2.0",
        current: "0.1.0",
        newer: true,
        notes: "Faster.",
        page: "https://github.com/x",
        installer: { url: "https://github.com/x.exe", size: 138_000_000 },
        checksums: "https://github.com/SHA256SUMS",
      };
      if (url === "/api/updates/check") return json({ current: "0.1.0", release, download: null });
      return json({ current: "0.1.0", release: null, download: null });
    }),
  );
  return calls;
}

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <UpdatesCard />
    </QueryClientProvider>,
  );
}

describe("Updates card", () => {
  it("cannot check while switched off", async () => {
    const calls = stub(false);
    renderCard();
    expect(await screen.findByRole("button", { name: "Check now" })).toBeDisabled();
    expect(calls.some((c) => c.url === "/api/updates/check")).toBe(false);
  });

  it("shows a newer version with the unsigned warning and offers a checked download", async () => {
    stub(true);
    renderCard();
    fireEvent.click(await screen.findByRole("button", { name: "Check now" }));
    expect(await screen.findByText("Version 0.2.0 is available")).toBeInTheDocument();
    expect(screen.getByText(/never installed by itself/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Download \(0\.13 GB\)$/ })).toBeInTheDocument());
  });
});
