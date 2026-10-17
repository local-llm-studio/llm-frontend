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
    fireEvent.click(screen.getByRole("button", { name: "End the voice conversation" }));
    expect(useVoice.getState().conversation).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes after the idle time, so the wake phrase listens again", async () => {
    show();
    act(() => useVoice.setState({ idleStopped: 10, handsFreeStopped: true, mic: "idle" }));
    await waitFor(() => expect(useVoice.getState().conversation).toBe(false));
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
