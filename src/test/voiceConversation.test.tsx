import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MicButton } from "@/components/voice/VoiceControls";
import { VoiceConversation, VoiceModeButton, conversationStatus } from "@/components/voice/VoiceConversation";
import i18n from "@/i18n";
import { useVoice } from "@/stores/voice";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => act(() => useVoice.setState({ conversation: false, mic: "idle", speaking: false, handsFreeStopped: false, needsGesture: false })));
afterEach(() => vi.unstubAllGlobals());

const base = { mic: "idle", speaking: false, needsGesture: false, handsFreeStopped: false, busy: false };

describe("voice conversation", () => {
  it("says what it is doing", () => {
    expect(conversationStatus({ ...base, mic: "listening" })).toBe("listening");
    expect(conversationStatus({ ...base, mic: "recording" })).toBe("hearing");
    expect(conversationStatus({ ...base, mic: "transcribing" })).toBe("transcribing");
    expect(conversationStatus({ ...base, busy: true })).toBe("thinking");
    expect(conversationStatus({ ...base, speaking: true, busy: true })).toBe("speaking");
    expect(conversationStatus({ ...base, handsFreeStopped: true })).toBe("muted");
    expect(conversationStatus({ ...base, needsGesture: true })).toBe("click");
  });

  it("starts from the bar button, mutes, and ends", () => {
    render(
      <>
        <VoiceModeButton />
        <VoiceConversation />
      </>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Talk by voice" }));
    expect(useVoice.getState().conversation).toBe(true);
    act(() => useVoice.setState({ mic: "listening" }));
    expect(screen.getByRole("dialog", { name: "Voice conversation" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Listening…");
    fireEvent.click(screen.getByRole("button", { name: "Turn the microphone off" }));
    expect(useVoice.getState().handsFreeStopped).toBe(true);
    expect(screen.getByRole("status")).toHaveTextContent("Microphone off");
    fireEvent.click(screen.getByRole("button", { name: "Turn the microphone on" }));
    expect(useVoice.getState().handsFreeStopped).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "End the voice conversation" }));
    expect(useVoice.getState().conversation).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("makes the mic listen hands-free while it runs, whatever the saved mode, and saves nothing", async () => {
    const getUserMedia = vi.fn(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
    const calls: (RequestInit | undefined)[] = [];
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(init);
      return new Response(JSON.stringify({ values: { "voice.mic_mode": "press" }, url }));
    });
    vi.stubGlobal("fetch", fetch);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MicButton onTranscript={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 30));
    expect(getUserMedia).not.toHaveBeenCalled(); // press mode: waits for a click
    act(() => useVoice.getState().startConversation());
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledOnce()); // hands-free started by itself
    expect(calls.every((init) => init?.method !== "PATCH")).toBe(true);
  });
});
