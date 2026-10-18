import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { takeSentences } from "@/lib/speech";
import { useVoice } from "@/stores/voice";

describe("finished sentences while the model writes", () => {
  it("takes whole sentences and leaves the one still being written", () => {
    const text = "Hello there. This is the second sentence! And a third that is not fini";
    const first = takeSentences(text, 0);
    expect(first.speech).toBe("Hello there. This is the second sentence!");
    expect(text.slice(first.next)).toBe("And a third that is not fini");
    expect(takeSentences(text, first.next).speech).toBe("");
    expect(takeSentences(text + "shed.", first.next, true).speech).toBe("And a third that is not finished.");
  });

  it("breaks at a line end, and at a space once Thai or Lao text without full stops gets long", () => {
    expect(takeSentences("- first item\n- second", 0).speech).toBe("first item");
    const thai = "สวัสดีครับ ".repeat(12); // no full stop, about 130 characters
    const taken = takeSentences(thai, 0);
    expect(taken.speech.length).toBeGreaterThan(50);
    expect(taken.speech.endsWith("สวัสดีครับ")).toBe(true);
  });

  it("does not read code or the memory proposal", () => {
    const open = "Run this:\n```python\nprint('a.')\nmore. code\n";
    const t = takeSentences(open, 0);
    expect(t.speech).toBe("Run this:");
    expect(takeSentences(`${open}\`\`\`\nDone. `, t.next).speech).toBe("Done.");
    const remember = "Nice to meet you. <remember>The user's name is Tom. They like tea.</remember>";
    expect(takeSentences(remember, 0, true).speech).toBe("Nice to meet you.");
  });
});

describe("speech queue", () => {
  const spoken: string[] = [];
  beforeEach(() => {
    spoken.length = 0;
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("offline")))); // no app voice: the browser speaks
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        voice: unknown = null;
        lang = "";
        rate = 1;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(public text: string) {}
      },
    );
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "en-US", localService: true, name: "English" }],
      speak: (u: { text: string; onend: (() => void) | null }) => {
        spoken.push(u.text);
        setTimeout(() => u.onend?.(), 5);
      },
      cancel: () => {},
      speaking: false,
      pending: false,
      addEventListener: () => {},
    });
  });
  afterEach(() => {
    useVoice.getState().stopSpeech();
    vi.unstubAllGlobals();
  });

  it("plays the pieces of one reply in order and is not speaking once done", async () => {
    const token = useVoice.getState().beginSpeech();
    useVoice.getState().enqueueSpeech("One.", token);
    useVoice.getState().enqueueSpeech("Two.", token);
    useVoice.getState().enqueueSpeech("Three.", token);
    await vi.waitFor(() => expect(spoken).toEqual(["One.", "Two.", "Three."]));
    await vi.waitFor(() => expect(useVoice.getState().speaking).toBe(false));
  });

  it("stopping (Esc, barge-in, end) drops the rest of the reply, also pieces that come later", async () => {
    const token = useVoice.getState().beginSpeech();
    useVoice.getState().enqueueSpeech("One.", token);
    useVoice.getState().enqueueSpeech("Two.", token);
    useVoice.getState().stopSpeech();
    useVoice.getState().enqueueSpeech("Three.", token);
    await new Promise((r) => setTimeout(r, 60));
    expect(spoken).not.toContain("Two.");
    expect(spoken).not.toContain("Three.");
    expect(useVoice.getState().speaking).toBe(false);
  });
});
