import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const status = (installed: boolean, job: unknown = null) => ({
  extras: { voice: { installed, packages: ["faster-whisper>=1.1"], approx_mb: 1200 } },
  job,
});

describe("installing an optional part from the app", () => {
  it("asks with the download size, then installs into the app's own Python", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        if (init?.method === "POST") return new Response(JSON.stringify(status(false, { name: "voice", state: "running", log: ["Collecting faster-whisper"], returncode: null })));
        return new Response(JSON.stringify(status(false)));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ExtraInstall name="voice" command='"C:\\App\\python.exe" -m pip install faster-whisper' />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Install…" }));
    expect(screen.getByText("Download about 1200 MB from PyPI?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes, install" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url === "/api/extras/voice/install")).toBe(true));
    expect(await screen.findByText("Collecting faster-whisper")).toBeInTheDocument();
    expect(screen.getByText("Or install it by command")).toBeInTheDocument(); // folded, for experts
  });

  it("says when it is installed, and shows only the command when the installer is unknown", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(status(true)))));
    const { unmount } = render(
      <QueryClientProvider client={new QueryClient()}>
        <ExtraInstall name="voice" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Installed")).toBeInTheDocument();
    unmount();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ExtraInstall name="voice" command="pip install x" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("pip install x")).toBeInTheDocument();
  });
});
