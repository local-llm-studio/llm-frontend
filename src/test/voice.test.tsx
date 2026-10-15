import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MicButton } from "@/components/voice/VoiceControls";
import i18n from "@/i18n";
import { detectLang, pickVoice, stripMarkdown } from "@/lib/speech";
import { useVoice } from "@/stores/voice";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  act(() => useVoice.setState({ mic: "idle", mode: null, error: null, handsFreeStopped: false, needsGesture: false }));
});

const voice = (lang: string, localService: boolean, name = lang) => ({ lang, localService, name }) as SpeechSynthesisVoice;

describe("speech helpers", () => {
  it("detects the reply language by script", () => {
    expect(detectLang("ສະບາຍດີ ທ່ານ")).toBe("lo");
    expect(detectLang("สวัสดีครับ")).toBe("th");
    expect(detectLang("Hello there")).toBe("en");
    expect(detectLang("OK ສະບາຍດີ ok")).toBe("lo");
  });

  it("prefers a voice installed on this PC", () => {
    const voices = [voice("th-TH", false, "online"), voice("th-TH", true, "local"), voice("en-US", true)];
    expect(pickVoice(voices, "th")?.name).toBe("local");
    expect(pickVoice([voice("th-TH", false, "online")], "th")?.name).toBe("online");
    expect(pickVoice([voice("en-US", true)], "th")).toBeNull();
  });

  it("strips Markdown before speaking", () => {
    expect(stripMarkdown("# Title\n**bold** and [a link](http://x) `code`\n```py\nprint(1)\n```\n- item")).toBe(
      "Title bold and a link code item",
    );
  });
});

function renderMic(values: Record<string, unknown> = {}) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ values }))));
  const onTranscript = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MicButton onTranscript={onTranscript} />
    </QueryClientProvider>,
  );
  return onTranscript;
}

describe("mic button", () => {
  it("shows the three states", () => {
    renderMic();
    expect(screen.getByRole("button", { name: "Speak" })).toHaveAttribute("data-state", "idle");
    act(() => useVoice.setState({ mic: "recording" }));
    expect(screen.getByRole("button", { name: "Stop recording" })).toHaveAttribute("aria-pressed", "true");
    act(() => useVoice.setState({ mic: "transcribing" }));
    expect(screen.getByRole("button", { name: "Transcribing…" })).toBeDisabled();
  });

  it("shows the hands-free states and stays clickable while transcribing", () => {
    renderMic();
    act(() => useVoice.setState({ mic: "listening", mode: "always" }));
    expect(screen.getByRole("button", { name: /Listening/ })).toHaveAttribute("data-state", "listening");
    act(() => useVoice.setState({ mic: "recording", mode: "always" }));
    expect(screen.getByRole("button", { name: "Hearing you…" })).toBeInTheDocument();
    act(() => useVoice.setState({ mic: "transcribing", mode: "always" }));
    expect(screen.getByRole("button", { name: "Transcribing…" })).toBeEnabled();
  });

  it("Ctrl+Space toggles recording, and a blocked mic gives MIC_DENIED", async () => {
    const getUserMedia = vi.fn(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
    renderMic();
    await act(async () => {
      fireEvent.keyDown(document, { code: "Space", key: " ", ctrlKey: true });
    });
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
    });
    expect(useVoice.getState().error?.code).toBe("MIC_DENIED");
  });
});

describe("voice error text", () => {
  it("translates the code and shows the install command", async () => {
    const { ApiError } = await import("@/api/client");
    const { VoiceErrorText } = await import("@/components/voice/VoiceErrorText");
    const { VoiceBanner } = await import("@/components/voice/VoiceControls");
    render(<VoiceErrorText error={new ApiError("VOICE_EXTRA_MISSING", { command: 'pip install -e ".[voice]"' })} />);
    expect(screen.getByText(/Speech features are not installed/)).toBeInTheDocument();
    expect(screen.getByText('pip install -e ".[voice]"')).toBeInTheDocument();

    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({}))));
    act(() => useVoice.setState({ error: new ApiError("VOICE_MODEL_MISSING", { kind: "whisper", size: "small" }) }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VoiceBanner />
      </QueryClientProvider>,
    );
    expect(screen.getByText("The speech model is not downloaded yet.")).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });
});

describe("conversation mode", () => {
  it("starts listening by itself, and not again after a refused microphone", async () => {
    const getUserMedia = vi.fn(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
    renderMic({ "voice.mic_mode": "always", "voice.language": "lo" });
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce());
    expect(useVoice.getState().error?.code).toBe("MIC_DENIED");
    expect(useVoice.getState().handsFreeStopped).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(getUserMedia).toHaveBeenCalledOnce();
  });

  it("asks for one click when the browser keeps audio paused", () => {
    renderMic();
    act(() => useVoice.setState({ mic: "listening", mode: "always", needsGesture: true }));
    expect(screen.getByRole("button", { name: "Click anywhere to start listening" })).toBeInTheDocument();
  });
});

describe("reading aloud", () => {
  it("cuts long text into short pieces", async () => {
    const { speechChunks } = await import("@/lib/speech");
    const text = "สวัสดีครับ ".repeat(60).trim();
    const pieces = speechChunks(text, 180);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.every((p) => p.length <= 180)).toBe(true);
    expect(pieces.join(" ")).toBe(text);
  });

  it("finishes even when the browser never fires 'end' (so hands-free can listen again)", async () => {
    const spoken: string[] = [];
    vi.stubGlobal("SpeechSynthesisUtterance", class {
      voice: unknown = null;
      lang = "";
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    });
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "th-TH", localService: true, name: "Thai" }],
      speak: (u: { text: string }) => spoken.push(u.text), // never calls onend
      cancel: () => {},
      speaking: false,
      pending: false,
      addEventListener: () => {},
    });
    const start = Date.now();
    await useVoice.getState().speak("สวัสดีครับ ".repeat(40));
    expect(spoken.length).toBeGreaterThan(1);
    expect(useVoice.getState().speaking).toBe(false);
    expect(Date.now() - start).toBeLessThan(15_000);
  }, 20_000);
});

describe("switching mic mode", () => {
  it("leaving conversation mode closes the mic and does not reopen it", async () => {
    const getUserMedia = vi.fn(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
    const { VoiceOptions } = await import("@/components/voice/VoiceControls");
    const values = {
      "voice.mic_mode": "always",
      "voice.language": "lo",
      "voice.auto_send": true,
      "voice.read_aloud": true,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: string, init?: RequestInit) => {
        const changes = init?.body ? JSON.parse(String(init.body)) : {};
        Object.assign(values, changes);
        return new Response(JSON.stringify({ values, data_dir: "" }));
      }),
    );
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MicButton onTranscript={() => {}} />
        <VoiceOptions />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1)); // conversation mode starts by itself
    const select = await screen.findByRole("combobox", { name: /Mic/ });
    const before = getUserMedia.mock.calls.length;
    fireEvent.change(select, { target: { value: "press" } });
    await new Promise((r) => setTimeout(r, 100));
    expect(getUserMedia.mock.calls.length).toBe(before); // not reopened after leaving the mode
    expect(useVoice.getState().handsFreeStopped).toBe(true);
    expect(screen.getByRole("button", { name: "Speak" })).toBeInTheDocument();
  });
});

describe("read-aloud speed", () => {
  it("offers the speeds and saves the one chosen", async () => {
    const { VoiceOptions } = await import("@/components/voice/VoiceControls");
    const values: Record<string, unknown> = {
      "voice.mic_mode": "press",
      "voice.language": "lo",
      "voice.auto_send": true,
      "voice.read_aloud": true,
      "voice.speed": 1,
    };
    const patches: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_u: string, init?: RequestInit) => {
        const changes = init?.body ? JSON.parse(String(init.body)) : {};
        if (init?.method === "PATCH") patches.push(changes);
        Object.assign(values, changes);
        return new Response(JSON.stringify({ values, data_dir: "" }));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VoiceOptions />
      </QueryClientProvider>,
    );
    const select = await screen.findByRole("combobox", { name: "Speed" });
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual(["0.75×", "0.9×", "1×", "1.15×", "1.3×", "1.5×"]);
    fireEvent.change(select, { target: { value: "1.3" } });
    await waitFor(() => expect(patches).toEqual([{ "voice.speed": 1.3 }]));
  });
});

describe("voice fallback notice", () => {
  it("says when the default voice read instead of the chosen one, and why", async () => {
    const { VoiceBanner } = await import("@/components/voice/VoiceControls");
    act(() => useVoice.setState({ error: null, idleStopped: null, fellBack: "vram" }));
    render(<VoiceBanner />);
    expect(screen.getByText(/your chosen voice could not be used\. The graphics card ran out of memory/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(useVoice.getState().fellBack).toBeNull();
  });
});
