import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { LookPage } from "@/pages/LookPage";
import { useStream } from "@/stores/stream";
import { type MicOptions, useVoice } from "@/stores/voice";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("Look page (camera and screen)", () => {
  const stops: string[] = [];
  const realStream = useStream.getState();
  let calls: { url: string; method: string; body?: unknown }[];
  let drawn = 0; // pictures drawn into the sent frame
  beforeEach(() => {
    drawn = 0;
    stops.length = 0;
    calls = [];
    const track = { stop: () => stops.push("track"), addEventListener: () => {} };
    const media = { getTracks: () => [track], getVideoTracks: () => [track] };
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: { getUserMedia: vi.fn(async () => media), getDisplayMedia: vi.fn(async () => media) },
    });
    Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: () => Promise.resolve() });
    Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", { configurable: true, get: () => 1920 });
    Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", { configurable: true, get: () => 1080 });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => ({ drawImage: () => void drawn++, fillRect: () => {} }) });
    Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", {
      configurable: true,
      value(cb: (b: Blob) => void) {
        cb(new Blob(["jpeg"], { type: "image/jpeg" }));
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        calls.push({ url, method, body: init?.body });
        if (url.endsWith("/api/chats") && method === "POST")
          return new Response(JSON.stringify({ id: "t1", temporary: true, provider: "lmstudio", model: "gemma", messages: [] }));
        if (url.includes("/api/attachments")) return new Response(JSON.stringify({ id: "a1", kind: "image", filename: "look.jpg" }));
        if (url.includes("/vision")) return new Response(JSON.stringify({ available: true, reason: null }));
        if (url.includes("/models")) return new Response(JSON.stringify([{ name: "gemma", size_bytes: null, context_length: null }]));
        if (url.includes("/api/chats/t1")) return new Response(JSON.stringify({ id: "t1", provider: "lmstudio", model: "gemma", messages: [] }));
        return new Response(JSON.stringify({ values: {} }));
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    act(() => useStream.setState(realStream));
  });

  const show = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LookPage />
      </QueryClientProvider>,
    );

  it("offers example questions under the picture that fill the question box", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Camera" }));
    await screen.findByText("Camera on");
    fireEvent.click(screen.getByRole("button", { name: "Read the text in the picture" }));
    expect(screen.getByRole("textbox", { name: "Ask about what is on screen" })).toHaveValue("Read the text in the picture");
    expect(screen.getByText("How it works")).toBeInTheDocument();
  });

  it("shows the screen big and the camera small at once, swaps them on a click, and stops each on its own", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Camera" }));
    await screen.findByText("Camera on");
    expect(screen.getByText("Press Share screen above to show it here")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Share screen" }));
    await screen.findByText("Sharing the screen");
    expect(screen.getByText("Camera on")).toBeInTheDocument(); // both on
    fireEvent.click(screen.getByRole("button", { name: "Show this one big" }));
    expect(screen.getByRole("button", { name: "Show this one big" })).toBeInTheDocument();
    // a question sends one picture with both: the big one and the small one in its corner
    const send = vi.fn(async () => {});
    act(() => useStream.setState({ send }));
    fireEvent.change(screen.getByRole("textbox", { name: "Ask about what is on screen" }), { target: { value: "Who is there?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask about what is on screen" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("t1", "Who is there?", "text", ["a1"]));
    expect(drawn).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Camera", pressed: true })); // the camera off, the screen stays
    expect(screen.queryByText("Camera on")).toBeNull();
    expect(screen.getByText("Sharing the screen")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Show this one big" })).toBeNull();
    expect(screen.getByText("Press Camera above to show your face here")).toBeInTheDocument();
  });

  it("keeps the camera on while another page is open, with a bar to go back or stop", async () => {
    const qc = new QueryClient();
    const view = (active: boolean) => (
      <QueryClientProvider client={qc}>
        <LookPage active={active} />
      </QueryClientProvider>
    );
    const { rerender } = render(view(true));
    fireEvent.click(screen.getByRole("button", { name: "Camera" }));
    await screen.findByText("Camera on");
    rerender(view(false)); // another page
    expect(stops).toEqual([]); // still on
    const bar = screen.getByRole("button", { name: "Back to Look" }).parentElement!;
    fireEvent.click(within(bar).getByRole("button", { name: "Stop" }));
    expect(stops).toContain("track");
    expect(screen.queryByRole("button", { name: "Back to Look" })).toBeNull();
  });

  it("starts only on a click, shows that it is on, and stops", async () => {
    show();
    expect(screen.getByText(/The camera and the screen are off/)).toBeInTheDocument();
    expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Camera" }));
    expect(await screen.findByText("Camera on")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(stops).toContain("track");
    expect(screen.queryByText("Camera on")).toBeNull();
  });

  it("a question sends the frame on screen to a temporary chat", async () => {
    const send = vi.fn(async () => {});
    act(() => useStream.setState({ send }));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Share screen" }));
    await screen.findByText("Sharing the screen");
    fireEvent.change(screen.getByRole("textbox", { name: "Ask about what is on screen" }), { target: { value: "What does it say?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask about what is on screen" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("t1", "What does it say?", "text", ["a1"]));
    const made = calls.find((c) => c.url.endsWith("/api/chats") && c.method === "POST");
    expect(JSON.parse(String(made?.body))).toEqual({ temporary: true });
    expect(calls.some((c) => c.url.startsWith("/api/attachments?filename=look-") && c.method === "POST")).toBe(true);
  });

  it("talks live: listens hands-free, asks with the frame, reads answers aloud, and ends on goodbye", async () => {
    const send = vi.fn(async () => {});
    const started: MicOptions[] = [];
    const realVoice = useVoice.getState();
    act(() => {
      useStream.setState({ send });
      useVoice.setState({ toggleMic: vi.fn(async (o: MicOptions) => void started.push(o)), stopMic: vi.fn(), stopSpeech: vi.fn() });
    });
    try {
      show();
      expect(screen.queryByRole("button", { name: "Talk live" })).toBeNull(); // needs the camera or the screen first
      fireEvent.click(screen.getByRole("button", { name: "Camera" }));
      expect(await screen.findByRole("button", { name: "Speak" })).toBeInTheDocument();
      fireEvent.click(await screen.findByRole("button", { name: "Talk live" }));
      await waitFor(() => expect(started).toHaveLength(1));
      expect(started[0].mode).toBe("always");
      expect(useVoice.getState().speakReplies).toBe(true); // answers are read aloud
      expect(screen.queryByRole("button", { name: "Speak" })).toBeNull(); // one mic at a time
      await act(async () => started[0].onText("What is this?"));
      await waitFor(() => expect(send).toHaveBeenCalledWith("t1", "What is this?", "voice", ["a1"]));
      act(() => started[0].onText("Goodbye."));
      expect(send).toHaveBeenCalledTimes(1);
      expect(useVoice.getState().speakReplies).toBe(false);
      expect(screen.getByRole("button", { name: "Talk live" })).toHaveAttribute("aria-pressed", "false");
    } finally {
      act(() => useVoice.setState(realVoice));
    }
  });

  it("explains a refused permission", async () => {
    vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Camera" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not allowed to use the camera");
  });
});
