import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice } from "@/api/voices";
import i18n from "@/i18n";
import { VoicesPage } from "@/pages/VoicesPage";

const VOICE: Voice = {
  id: "abcdef123456", name: "My Lao voice", icon: "", speaker_name: "Tom", languages: ["lo"],
  consent: { kind: "own", speaker_name: "Tom", confirmed_at: "2026-10-10T01:00:00+00:00" }, consent_ok: true,
  status: "draft", folder: "E:/LLM/LocalLLMStudio/voices/abcdef123456", takes: { unreviewed: 0, accepted: 0, rejected: 0 },
  accepted_ms: 0, sessions: 0, created_at: "", updated_at: "",
};

type Call = { url: string; method: string; body: unknown };

function stub(items: Voice[]) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : (init?.body ?? null);
      calls.push({ url, method, body });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/voices" && method === "POST") return json({ ...VOICE, id: "new000000000" });
      if (url === "/api/voices") return json({ root: "E:/LLM/LocalLLMStudio/voices", items });
      if (url.endsWith("/delete-preview"))
        return json({ folder: VOICE.folder, files: [{ path: "voice.json", bytes: 300 }, { path: "recordings/t1.wav", bytes: 96000 }], bytes: 96300 });
      return json({ items: [] });
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <VoicesPage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Voices", () => {
  it("a voice's picture can be an emoji, picked from its square", async () => {
    const calls = stub([VOICE]);
    renderPage();
    const square = await screen.findByRole("button", { name: "Change the picture of My Lao voice" });
    fireEvent.pointerDown(square, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: "🦊" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ url: `/api/voices/${VOICE.id}`, method: "PATCH", body: { icon: "🦊" } }),
    );
  });

  it("a new own voice needs the speaker's name and the confirmation", async () => {
    const calls = stub([]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New voice" }));
    const submit = screen.getByRole("button", { name: "Create voice" });
    fireEvent.change(screen.getByRole("textbox", { name: "Name of this voice" }), { target: { value: "Mine" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Speaker's name" }), { target: { value: "Tom" } });
    expect(submit).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /I confirm this is my own voice/ }));
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(calls.some((c) => c.url === "/api/voices" && c.method === "POST")).toBe(true));
    const post = calls.find((c) => c.method === "POST")!;
    expect(post.body).toMatchObject({ name: "Mine", languages: ["lo"], consent: { kind: "own", speaker_name: "Tom", confirmed: true } });
  });

  it("another person's voice needs a date of consent", async () => {
    stub([]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "New voice" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name of this voice" }), { target: { value: "Noy" } });
    fireEvent.click(screen.getByRole("radio", { name: "Another person's voice" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Speaker's name" }), { target: { value: "Noy" } });
    const submit = screen.getByRole("button", { name: "Create voice" });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Date of consent"), { target: { value: "2026-10-10" } });
    expect(submit).toBeEnabled();
  });

  it("delete lists every file and its size, and says erasure is not guaranteed", async () => {
    const calls = stub([VOICE]);
    renderPage();
    expect(await screen.findByText("Own voice, confirmed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText(/recordings\/t1\.wav/)).toBeInTheDocument();
    expect(screen.getByText(/secure erasure from the disk is not guaranteed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete everything" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url === `/api/voices/${VOICE.id}`)).toBe(true));
  });

  it("an attached consent file can be deleted, with a warning when it is the only proof", async () => {
    const other: Voice = { ...VOICE, consent: { kind: "other", speaker_name: "Noy", date: "2026-10-10", note: "", files: ["consent-1.png"] } };
    const calls = stub([other]);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Open" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete consent-1.png" }));
    expect(screen.getByText(/only proof of consent/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url === `/api/voices/${VOICE.id}/consent-file/consent-1.png`)).toBe(true));
  });
});
