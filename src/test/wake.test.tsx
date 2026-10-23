import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { WakeListener, greeting, wakeMatch, wakeMatchAny, wakePhrases } from "@/components/voice/WakeListener";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";
import { type MicOptions, useVoice } from "@/stores/voice";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("wake phrase", () => {
  it("matches the phrase at the start, also when Hey comes out in Thai or Lao", () => {
    for (const said of ["Hey", "hey!", "Hey, what's up", "เฮ้", "เฮ้ ช่วยหน่อย", "ເຮ້", "ເຮ້ ສະບາຍດີ"]) expect(wakeMatch(said, "Hey"), said).toBe(true);
    for (const said of ["hello", "they said", "okay hey", ""]) expect(wakeMatch(said, "Hey"), said).toBe(false);
  });

  it("several wake phrases, separated by commas: any of them wakes it", () => {
    expect(wakePhrases("Hello, ສະບາຍດີ ,  ")).toEqual(["Hello", "ສະບາຍດີ"]);
    expect(wakePhrases("")).toEqual(["Hey"]);
    expect(wakeMatchAny("ສະບາຍດີ ເຈົ້າ", "Hello, ສະບາຍດີ")).toBe(true);
    expect(wakeMatchAny("hello there", "Hello, ສະບາຍດີ")).toBe(true);
    expect(wakeMatchAny("good morning", "Hello, ສະບາຍດີ")).toBe(false);
  });

  it("a Lao phrase also matches when the speech model wrote it in Thai letters", () => {
    // what Whisper small wrote for "ສະບາຍດີ ຂ້ອຍຊື່ຕ້ອມ" in a real recording
    expect(wakeMatch("สบายดีค่อยซื้อต้อง", "ສະບາຍດີ")).toBe(true);
    expect(wakeMatch("ສະບາຍດີ", "ສະບາຍດີ")).toBe(true);
    expect(wakeMatch("สวัสดี", "ສະບາຍດີ")).toBe(false);
    expect(wakeMatch("ขอบใจ", "ສະບາຍດີ")).toBe(false);
    // the speech model often writes a short "hey" as "Hi"
    for (const said of ["Hi.", "ไฮ", "ໄຮ"]) expect(wakeMatch(said, "Hey"), said).toBe(true);
    expect(wakeMatch("Hey Studio, open", "Hey Studio")).toBe(true);
    expect(wakeMatch("เฮ้ studio", "Hey Studio")).toBe(true);
    expect(wakeMatch("hey there", "Hey Studio")).toBe(false);
    expect(wakeMatch("ສະບາຍດີ ສະຕູດິໂອ", "ສະບາຍດີ ສະຕູດິໂອ")).toBe(true);
  });

  it("greets in the voice language, or the app's when it is automatic", () => {
    expect(greeting("lo", "en")).toBe("ສະບາຍດີ");
    expect(greeting("th", "en")).toBe("สวัสดี");
    expect(greeting("en", "lo")).toBe("Hello");
    expect(greeting("auto", "th")).toBe("สวัสดี");
    expect(greeting(undefined, undefined)).toBe("Hello");
  });
});

describe("listening for the wake phrase", () => {
  let started: MicOptions[];
  const real = useVoice.getState();
  beforeEach(() => {
    started = [];
    act(() =>
      useVoice.setState({
        mic: "idle",
        mode: null,
        conversation: false,
        error: null,
        toggleMic: async (opts) => {
          started.push(opts);
          useVoice.setState({ mic: "listening", mode: opts.mode });
        },
        stopMic: () => useVoice.setState({ mic: "idle", mode: null }),
        speak: vi.fn(async () => {}),
        startConversation: vi.fn((view) => useVoice.setState({ conversation: true, conversationView: view ?? "full" })),
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    act(() => useVoice.setState(real));
  });

  let sent: { url: string; method: string; body?: string }[];
  const run = (values: Record<string, unknown>, chats: string[] = []) => {
    sent = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        sent.push({ url, method, body: init?.body as string | undefined });
        if (url.endsWith("/api/chats") && method === "POST") return new Response(JSON.stringify({ id: "v1", title: null }));
        const known = /\/api\/chats\/(\w+)$/.exec(url)?.[1];
        if (known && method === "GET")
          return chats.includes(known) ? new Response(JSON.stringify({ id: known })) : new Response(JSON.stringify({ code: "NOT_FOUND" }), { status: 404 });
        return new Response(JSON.stringify({ values }));
      }),
    );
    return render(
      <QueryClientProvider client={new QueryClient()}>
        <WakeListener />
      </QueryClientProvider>,
    );
  };

  it("does nothing while the setting is off", async () => {
    run({ "voice.wake_word": false });
    await new Promise((r) => setTimeout(r, 30));
    expect(started).toEqual([]);
  });

  it("listens when on, and the phrase starts a small voice box with a greeting, in its own chat", async () => {
    act(() => useUi.setState({ selectedChatId: "c1", page: "data" }));
    const show = vi.fn(async () => true);
    vi.stubGlobal("desktop", { show });
    window.desktop = { show } as unknown as Window["desktop"];
    run({ "voice.wake_word": true, "voice.wake_phrase": "Hey", "voice.language": "lo" });
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].mode).toBe("wake");
    expect(started[0].idleMinutes).toBe(0);
    act(() => started[0].onText("what time is it")); // not the phrase: shown briefly, nothing else
    expect(useVoice.getState().startConversation).not.toHaveBeenCalled();
    expect(useVoice.getState().wakeHeard?.text).toBe("what time is it");
    await act(async () => started[0].onText("Hey"));
    await waitFor(() => expect(useVoice.getState().startConversation).toHaveBeenCalledWith("bubble"));
    expect(useVoice.getState().speak).toHaveBeenCalledWith("ສະບາຍດີ");
    // a new "Voice chat" was made and remembered; the page you were on stays open
    expect(useVoice.getState().voiceChatId).toBe("v1");
    expect(sent.some((r) => r.url.endsWith("/api/chats/v1") && r.method === "PATCH" && r.body?.includes("Voice chat"))).toBe(true);
    expect(sent.some((r) => r.url.endsWith("/api/settings") && r.method === "PATCH" && r.body?.includes('"voice.wake_chat":"v1"'))).toBe(true);
    expect(useUi.getState().page).toBe("data");
    expect(useUi.getState().selectedChatId).toBe("c1");
    // the mic was held for the greeting and is free again once it is spoken
    await waitFor(() => expect(useVoice.getState().handsFreeStopped).toBe(false));
    expect(show).toHaveBeenCalled();
    window.desktop = undefined;
  });

  it("reuses the remembered voice chat", async () => {
    run({ "voice.wake_word": true, "voice.wake_chat": "abc" }, ["abc"]);
    await waitFor(() => expect(started).toHaveLength(1));
    await act(async () => started[0].onText("hey"));
    await waitFor(() => expect(useVoice.getState().voiceChatId).toBe("abc"));
    expect(sent.some((r) => r.method === "POST")).toBe(false);
  });

  it("leaves the mic alone in hands-free mode", async () => {
    run({ "voice.wake_word": true, "voice.mic_mode": "always" });
    await new Promise((r) => setTimeout(r, 30));
    expect(started).toEqual([]);
  });
});

describe("the mic button while the wake phrase is listened for", () => {
  it("looks as usual (only the status bar shows it) and a press still records", async () => {
    const { default: i18n } = await import("@/i18n");
    await i18n.changeLanguage("en");
    const { MicButton } = await import("@/components/voice/VoiceControls");
    const { fireEvent, screen } = await import("@testing-library/react");
    const asked: MicOptions[] = [];
    act(() =>
      useVoice.setState({
        mic: "listening",
        mode: "wake",
        needsGesture: true,
        conversation: false,
        toggleMic: async (opts) => {
          asked.push(opts);
        },
      }),
    );
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ values: { "voice.mic_mode": "press" } }))));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MicButton onTranscript={() => {}} />
      </QueryClientProvider>,
    );
    const button = screen.getByRole("button", { name: "Speak" });
    expect(button).toHaveAttribute("data-state", "idle");
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(asked[0].mode).toBe("press");
    vi.unstubAllGlobals();
  });
});
