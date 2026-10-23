import { afterEach, describe, expect, it, vi } from "vitest";
import { farewell, isClosePhrase, sayGoodbyeAndEnd } from "@/lib/closePhrase";
import { useVoice } from "@/stores/voice";

describe("closing a voice conversation by voice", () => {
  it("closes only for goodbye, also as the speech model writes it in Thai or Lao letters", () => {
    // "ກຸດບ່າຍ": what BuzzASR wrote for a spoken "goodbye" (short u, a tone mark)
    for (const said of ["Goodbye!", "good bye", "Good-bye.", "กู๊ดบาย", "กู๊ดบายครับ", "ກູດບາຍ", "ກູດບາຍເດີ", "ກຸດບ່າຍ", "กุ๊ดบ่าย"])
      expect(isClosePhrase(said), said).toBe(true);
  });

  it("no other word closes, and a sentence that contains goodbye is sent as usual", () => {
    for (const said of ["bye", "stop", "ลาก่อน", "ລາກ່ອນ", "ພໍແລ້ວ", "how do I say goodbye in Lao", "", "ครับ"])
      expect(isClosePhrase(said), said).toBe(false);
  });

  it("says goodbye in the voice language", () => {
    expect(farewell("th", "en")).toBe("ลาก่อน");
    expect(farewell("auto", "lo")).toBe("ລາກ່ອນ");
    expect(farewell(undefined, "en")).toBe("Goodbye");
  });
});

describe("saying goodbye", () => {
  const real = useVoice.getState();
  afterEach(() => useVoice.setState(real));

  it("holds the mic, speaks, then ends the conversation", async () => {
    const order: string[] = [];
    useVoice.setState({
      conversation: true,
      stopMic: () => order.push("stopMic"),
      speak: vi.fn(async (text: string) => {
        order.push(`speak:${text}`);
        expect(useVoice.getState().handsFreeStopped).toBe(true);
      }),
      endConversation: () => {
        order.push("end");
        useVoice.setState({ conversation: false });
      },
    });
    await sayGoodbyeAndEnd("ลาก่อน");
    expect(order).toEqual(["stopMic", "speak:ลาก่อน", "end"]);
  });
});
