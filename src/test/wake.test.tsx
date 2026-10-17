import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WakeListener, greeting, wakeMatch } from "@/components/voice/WakeListener";
import { useUi } from "@/stores/ui";
import { type MicOptions, useVoice } from "@/stores/voice";

describe("wake phrase", () => {
  it("matches the phrase at the start, also when Hey comes out in Thai or Lao", () => {
    for (const said of ["Hey", "hey!", "Hey, what's up", "เฮ้", "เฮ้ ช่วยหน่อย", "ເຮ້", "ເຮ້ ສະບາຍດີ"]) expect(wakeMatch(said, "Hey"), said).toBe(true);
    for (const said of ["hello", "they said", "okay hey", ""]) expect(wakeMatch(said, "Hey"), said).toBe(false);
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
        startConversation: vi.fn(() => useVoice.setState({ conversation: true })),
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    act(() => useVoice.setState(real));
  });

  const run = (values: Record<string, unknown>) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ values }))));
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

  it("listens when on, and the phrase starts a voice conversation with a greeting", async () => {
    act(() => useUi.setState({ selectedChatId: "c1", page: "chat" }));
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
    await waitFor(() => expect(useVoice.getState().startConversation).toHaveBeenCalled());
    expect(useVoice.getState().speak).toHaveBeenCalledWith("ສະບາຍດີ");
    // the mic was held for the greeting and is free again once it is spoken
    await waitFor(() => expect(useVoice.getState().handsFreeStopped).toBe(false));
    expect(show).toHaveBeenCalled();
    window.desktop = undefined;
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
