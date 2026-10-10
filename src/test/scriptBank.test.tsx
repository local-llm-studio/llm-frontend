import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice, VoiceScript } from "@/api/voices";
import { ScriptBank } from "@/components/voicestudio/ScriptBank";
import i18n from "@/i18n";

const VOICE = { id: "v1", languages: ["lo"], consent_ok: true } as Voice;
const stats = { sentences: 2, characters: 120, distinct_characters: 30, reading_seconds: 12, chars_per_second: 10, tone_marks: { "U+0EC8": 3, "U+0EC9": 1 } };
const script = (over: Partial<VoiceScript>): VoiceScript => ({
  name: "everyday", language: "lo", source: "other", approved: false, approved_by: "", approved_at: null, imported_at: "", stats, ...over,
});
const SENTENCES = [
  { index: 1, text: "ສະບາຍດີ", takes: 2, accepted: 1 },
  { index: 2, text: "ຂອບໃຈ", takes: 0, accepted: 0 },
];

type Call = { url: string; method: string; body: unknown };

function stub(s: VoiceScript) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ?? null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/voices/v1/scripts/everyday") return json({ ...s, sentences: SENTENCES });
      return json({ items: [s] });
    }),
  );
  return calls;
}

function renderIt(onPick = vi.fn()) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <ScriptBank voice={VOICE} onPick={onPick} />
    </QueryClientProvider>,
  );
  return onPick;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Sentence lists", () => {
  it("an unchecked Lao list shows its numbers but cannot be read until a Lao reader checks it", async () => {
    const calls = stub(script({}));
    const onPick = renderIt();
    expect(await screen.findByText("Needs a Lao reader")).toBeInTheDocument();
    expect(screen.getByText(/2 sentences · about 0\.2 min to read \(estimate at 10 characters\/s\) · 30 different characters/)).toBeInTheDocument();
    expect(screen.getByText(/U\+0EC8 × 3/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show sentences" }));
    expect(await screen.findByText(/not checked yet/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Read sentence 2" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "Checked by (a person who reads Lao)" }), { target: { value: "Noy" } });
    fireEvent.click(screen.getByRole("button", { name: "Mark as checked" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/approve") && c.body === JSON.stringify({ reviewer: "Noy" }))).toBe(true));
    expect(onPick).not.toHaveBeenCalled();
  });

  it("a checked list: the next sentence not yet accepted goes to the recorder", async () => {
    stub(script({ approved: true, approved_by: "Noy" }));
    const onPick = renderIt();
    expect(await screen.findByText("Checked by Noy")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show sentences" }));
    fireEvent.click(await screen.findByRole("button", { name: "Read the next one (no. 2)" }));
    expect(onPick).toHaveBeenCalledWith("ຂອບໃຈ", "lo");
    fireEvent.click(screen.getByRole("button", { name: "Read sentence 1" }));
    expect(onPick).toHaveBeenLastCalledWith("ສະບາຍດີ", "lo");
  });

  it("adding a list sends the text with who wrote it", async () => {
    const calls = stub(script({ approved: true, source: "mine" }));
    renderIt();
    fireEvent.click(await screen.findByRole("button", { name: "Add a list" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Sentences, one per line/ }), { target: { value: "ສະບາຍດີ\nຂອບໃຈ" } });
    fireEvent.change(screen.getByRole("textbox", { name: /List name/ }), { target: { value: "ຊື່ຂອງຂ້ອຍ" } });
    fireEvent.click(screen.getByRole("button", { name: "Save list" }));
    await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
    const post = calls.find((c) => c.method === "POST")!;
    const params = new URL(post.url, "http://x").searchParams;
    expect([params.get("title"), params.get("language"), params.get("written_by_me")]).toEqual(["ຊື່ຂອງຂ້ອຍ", "lo", "true"]);
    expect(post.body).toBe("ສະບາຍດີ\nຂອບໃຈ");
  });
});
