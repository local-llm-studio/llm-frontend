import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PhoneCard } from "@/components/settings/PhoneCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const off = { enabled: false, running: false, url: null, port: 8766, error: null, extra_installed: true, ca_fingerprint: null, devices: [] };
const on = {
  ...off,
  enabled: true,
  running: true,
  url: "https://192.168.1.50:8766",
  ca_fingerprint: "AB:CD",
  devices: [{ id: "d1", name: "Android", created_at: "2026-10-19T10:00:00Z", last_seen: null }],
};

function show(status: object, calls: string[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push(`${method} ${url}`);
      if (url === "/api/remote/start") return new Response(JSON.stringify(on));
      if (url === "/api/remote/pairing")
        return new Response(JSON.stringify({ url: "https://192.168.1.50:8766/pair?c=x", expires_in: 300, qr_svg: "<svg xmlns='http://www.w3.org/2000/svg'/>" }));
      if (url.startsWith("/api/remote/devices/")) return new Response(JSON.stringify({ ...on, devices: [] }));
      return new Response(JSON.stringify(status));
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PhoneCard />
    </QueryClientProvider>,
  );
}

describe("Phone over Wi-Fi card", () => {
  it("is off by default and turns on with the switch", async () => {
    const calls: string[] = [];
    show(off, calls);
    const toggle = await screen.findByRole("checkbox", { name: "Allow phones on this Wi-Fi" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(calls).toContain("POST /api/remote/start"));
    expect(await screen.findByText("On at https://192.168.1.50:8766")).toBeInTheDocument();
  });

  it("shows a single-use QR code as a picture, and removes a paired phone", async () => {
    const calls: string[] = [];
    show(on, calls);
    fireEvent.click(await screen.findByRole("button", { name: "Pair a phone" }));
    const img = await screen.findByRole("img", { name: "QR code to pair a phone" });
    expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    expect(screen.getByText(/Works once, for 300 more seconds/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(calls).toContain("DELETE /api/remote/devices/d1"));
  });
});

describe("chat list on narrow screens", () => {
  it("opens from the header and closes when a chat is chosen", async () => {
    const { useUi } = await import("@/stores/ui");
    // a phone-sized window: ☰ is the menu (on wide windows it shows or hides the chat list)
    const media = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("899px"), addEventListener: () => {}, removeEventListener: () => {} })) as never;
    const { Header } = await import("@/components/shell/Header");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ values: {}, settings: { enabled: false } }))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Header />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(useUi.getState().listOpen).toBe(true);
    window.matchMedia = media;
    useUi.getState().selectChat("c1");
    expect(useUi.getState().listOpen).toBe(false);
  });

  it("knows a phone-sized window (short placeholder, fewer status items)", async () => {
    const { renderHook } = await import("@testing-library/react");
    const { useNarrow } = await import("@/lib/useNarrow");
    const media = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("899px"), addEventListener: () => {}, removeEventListener: () => {} })) as never;
    expect(renderHook(() => useNarrow()).result.current).toBe(true);
    window.matchMedia = media;
    expect(renderHook(() => useNarrow()).result.current).toBe(false);
  });

  it("wide windows: ☰ hides and shows the chat list, and the choice is saved", async () => {
    const { useUi } = await import("@/stores/ui");
    const { Header } = await import("@/components/shell/Header");
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
        return new Response(JSON.stringify({ values: {}, settings: { enabled: false } }));
      }),
    );
    useUi.setState({ page: "chat", chatList: null });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Header />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hide the chat list" }));
    expect(useUi.getState().chatList).toBe(false);
    await waitFor(() => expect(calls).toContainEqual({ url: "/api/settings", body: { "ui.chat_list": false } }));
    expect(screen.getByRole("button", { name: "Show the chat list" })).toBeInTheDocument();
  });

  it("the page icons are in the menu too, and choosing one closes it", async () => {
    const { useUi } = await import("@/stores/ui");
    const { Rail } = await import("@/components/shell/Rail");
    const closed: boolean[] = [];
    render(<Rail onNavigate={() => closed.push(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Memory" }));
    expect(useUi.getState().page).toBe("memory");
    expect(closed).toEqual([true]);
  });
});
