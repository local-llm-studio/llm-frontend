import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SetupWizard } from "@/components/dialogs/SetupWizard";
import { DesktopCard } from "@/components/settings/DesktopCard";
import i18n from "@/i18n";

const values = {
  "app.setup_done": false,
  "desktop.close_to_tray": true,
  "desktop.start_with_windows": false,
  "desktop.mic_shortcut": "Ctrl+Alt+M",
};

function stub() {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/settings") return json({ values, data_dir: "C:/d" });
      if (url === "/api/providers") return json([{ name: "lmstudio", base_url: "http://localhost:1234", reachable: true, capabilities: {} }]);
      if (url === "/api/system") return json({ gpu: { status: "ok", name: "RTX 4060" }, cpu: {}, ram: {}, disks: [], voice: {} });
      if (url.startsWith("/api/extras"))
        return json({
          extras: {
            voice: { installed: false, packages: [], approx_mb: 1200 },
            rag: { installed: true, packages: [], approx_mb: 10 },
            translate: { installed: false, packages: [], approx_mb: 60 },
            agent: { installed: true, packages: [], approx_mb: 1 },
          },
          job: null,
        });
      return json({});
    }),
  );
  return calls;
}

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete window.desktop;
});

describe("first-run setup", () => {
  it("shows what was found and installs an extra only after confirming", async () => {
    const calls = stub();
    wrap(<SetupWizard />);
    expect(await screen.findByText("RTX 4060: models and voice can run on the GPU.")).toBeInTheDocument();
    expect(screen.getByText("Found")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Install…" })[0]);
    expect(screen.getByText("Download about 1200 MB from PyPI?")).toBeInTheDocument();
    expect(calls.some((c) => c.url.includes("/install"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Yes, install" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/extras/voice/install")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ "app.setup_done": true });
  });
});

describe("Desktop card", () => {
  it("is shown only in the desktop app and reports a shortcut conflict", async () => {
    stub();
    const { unmount } = wrap(<DesktopCard />);
    expect(screen.queryByText("Desktop app")).toBeNull();
    unmount();
    const applySettings = vi.fn(async () => ({ shortcut: "Ctrl+Alt+K", shortcutOk: false }));
    window.desktop = { onMicToggle: () => () => {}, applySettings, openInstaller: vi.fn() };
    wrap(<DesktopCard />);
    fireEvent.change(await screen.findByLabelText("Mic shortcut"), { target: { value: "Ctrl+Alt+K" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/already used by Windows or another program/)).toBeInTheDocument();
    expect(applySettings).toHaveBeenCalled();
  });
});
