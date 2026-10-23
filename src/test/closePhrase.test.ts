import { afterEach, describe, expect, it, vi } from "vitest";
import { farewell, isClosePhrase, sayGoodbyeAndEnd } from "@/lib/closePhrase";
import { useVoice } from "@/stores/voice";

describe("closing a voice conversation by voice", () => {
  it("knows the close words in English, Thai and Lao, said on their own", () => {
    for (const said of ["Bye.", "bye-bye", "Goodbye!", "Good-bye.", "OK, bye.", "กู๊ดบาย", "ກູດບາຍ", "บายๆ", "Stop", "That's all", "ลาก่อน", "บ๊ายบาย", "พอแล้วครับ", "ปิดค่ะ", "ขอบคุณบาย", "ລາກ່ອນ", "ພໍແລ້ວ", "ປິດເດີ"])
      expect(isClosePhrase(said), said).toBe(true);
  });

  it("does not close for a sentence that only contains such a word", () => {
    for (const said of ["Stop the timer at five", "how do I say goodbye in Lao", "พอแล้วหรือยังที่จะเรียน", "ປິດປະຕູແລ້ວບໍ່", "", "ครับ"])
      expect(isClosePhrase(said), said).toBe(false);
  });

  it("also closes for the user's own phrases, said on their own", () => {
    expect(isClosePhrase("ໄປກ່ອນເດີ", "ໄປກ່ອນ, see you")).toBe(true); // a polite ending does not count
    expect(isClosePhrase("See you!", "ໄປກ່ອນ, see you")).toBe(true);
    expect(isClosePhrase("see you tomorrow at nine", "ໄປກ່ອນ, see you")).toBe(false);
    expect(isClosePhrase("ໄປກ່ອນ")).toBe(false); // not set: only the built-in ones
    expect(isClosePhrase("ไปก่อน", "ໄປກ່ອນ")).toBe(true); // written in Thai letters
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
