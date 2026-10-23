import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { VoiceBubble } from "@/components/voice/VoiceBubble";
import { VoiceConversation } from "@/components/voice/VoiceConversation";
import i18n from "@/i18n";
import { useStream } from "@/stores/stream";
import { useUi } from "@/stores/ui";
import { type MicOptions, useVoice } from "@/stores/voice";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("the small voice box (wake phrase)", () => {
  let started: MicOptions[];
  const real = useVoice.getState();
  const realStream = useStream.getState();
  beforeEach(() => {
    started = [];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ values: { "voice.language": "th", "voice.mic_mode": "press" } }))));
    act(() => {
      useUi.setState({ page: "data", selectedChatId: "c1" });
      useVoice.setState({
        mic: "idle",
        mode: null,
        conversation: true,
        conversationView: "bubble",
        voiceChatId: "v1",
        handsFreeStopped: false,
        idleStopped: null,
        speaking: false,
        needsGesture: false,
        toggleMic: async (opts) => {
          started.push(opts);
          useVoice.setState({ mic: "listening", mode: opts.mode });
        },
        stopMic: () => useVoice.setState({ mic: "idle", mode: null }),
      });
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    act(() => {
      useVoice.setState(real);
      useStream.setState(realStream);
    });
  });

  const show = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VoiceBubble />
        <VoiceConversation />
      </QueryClientProvider>,
    );

  it("shows a small box, not the full screen, and listens hands-free into the voice chat", async () => {
    const send = vi.fn(async () => {});
    act(() => useStream.setState({ send }));
    show();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await waitFor(() => expect(started).toHaveLength(1));
    expect(started[0].mode).toBe("always");
    expect(started[0].lang).toBe("th");
    act(() => started[0].onText("what time is it"));
    expect(send).toHaveBeenCalledWith("v1", "what time is it", "voice");
    // the page you were on stays open
    expect(useUi.getState().page).toBe("data");
    expect(screen.getByText('Say "goodbye" to close')).toBeInTheDocument();
    // "goodbye" on its own is not sent: it says goodbye and closes the box
    const speak = vi.fn(async () => {});
    act(() => useVoice.setState({ speak }));
    await act(async () => started[0].onText("Goodbye."));
    expect(send).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith("ลาก่อน");
    expect(useVoice.getState().conversation).toBe(false);
  });

  it("waits while the mic is held (the greeting), mutes, opens the chat and ends", async () => {
    act(() => useVoice.setState({ handsFreeStopped: true }));
    show();
    await new Promise((r) => setTimeout(r, 30));
    expect(started).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent("Microphone off");
    fireEvent.click(screen.getByRole("button", { name: "Turn the microphone on" }));
    await waitFor(() => expect(started).toHaveLength(1));
    fireEvent.click(screen.getByRole("button", { name: "Open in chat" }));
    expect(useUi.getState().selectedChatId).toBe("v1");
    // end says goodbye in the voice language first, then closes
    const speak = vi.fn(async () => {});
    act(() => useVoice.setState({ speak }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "End the voice conversation" })));
    expect(speak).toHaveBeenCalledWith("ลาก่อน");
    await waitFor(() => expect(useVoice.getState().conversation).toBe(false));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("a second press of end, while the goodbye is spoken, closes at once", async () => {
    // a goodbye that never finishes by itself
    const speak = vi.fn(() => new Promise<void>(() => {}));
    act(() => useVoice.setState({ speak }));
    show();
    const end = screen.getByRole("button", { name: "End the voice conversation" });
    await act(async () => fireEvent.click(end));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(useVoice.getState().conversation).toBe(true);
    await act(async () => fireEvent.click(end));
    expect(useVoice.getState().conversation).toBe(false);
  });

  it("closes after the idle time, so the wake phrase listens again", async () => {
    show();
    act(() => useVoice.setState({ idleStopped: 10, handsFreeStopped: true, mic: "idle" }));
    await waitFor(() => expect(useVoice.getState().conversation).toBe(false));
  });

  it("leaves the chat's mic button as it is; a press there closes the box", async () => {
    const { MicButton } = await import("@/components/voice/VoiceControls");
    act(() => useVoice.setState({ mic: "recording", mode: "always" }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MicButton onTranscript={() => {}} />
      </QueryClientProvider>,
    );
    const button = screen.getByRole("button", { name: "Speak" });
    expect(button).toHaveAttribute("data-state", "idle");
    expect(screen.queryByRole("meter")).toBeNull();
    fireEvent.click(button);
    expect(useVoice.getState().conversation).toBe(false);
    expect(started.at(-1)?.mode).toBe("press");
  });

  it("can be dragged anywhere on screen, stays on screen, and keeps its place", () => {
    localStorage.removeItem("voiceBubblePos");
    show();
    const box = screen.getByRole("dialog");
    expect(box.style.left).toBe("");
    fireEvent.pointerDown(box, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.pointerMove(box, { clientX: 110, clientY: 210, pointerId: 1 });
    fireEvent.pointerUp(box, { pointerId: 1 });
    expect(box.style.left).toBe("100px");
    expect(box.style.top).toBe("200px");
    expect(JSON.parse(localStorage.getItem("voiceBubblePos") ?? "null")).toEqual({ x: 100, y: 200 });
    // a press on a button does not drag
    fireEvent.pointerDown(screen.getByRole("button", { name: "Open in chat" }), { button: 0, clientX: 0, clientY: 0, pointerId: 2 });
    fireEvent.pointerMove(box, { clientX: 500, clientY: 500, pointerId: 2 });
    expect(box.style.left).toBe("100px");
    localStorage.removeItem("voiceBubblePos");
  });

  it("keeps the box fully on screen", async () => {
    const { clampPos } = await import("@/components/voice/VoiceBubble");
    expect(clampPos({ x: -50, y: 900 }, 300, 80, 1000, 700)).toEqual({ x: 0, y: 620 });
    expect(clampPos({ x: 950, y: 10 }, 300, 80, 1000, 700)).toEqual({ x: 700, y: 10 });
  });

  it("is hidden for the full-screen conversation", () => {
    act(() => useVoice.setState({ conversationView: "full" }));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VoiceBubble />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
