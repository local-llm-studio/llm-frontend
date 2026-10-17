import { describe, expect, it } from "vitest";
import { isGarbled } from "@/stores/voice";

describe("garbled transcripts are not sent", () => {
  it("catches broken characters and one letter repeated", () => {
    // from a real case: English "hi" transcribed with the voice language forced to Lao
    expect(isGarbled("ວະຣາລາລລ ນິບລຸ້ລຖຸພດິມປບລະ�ລິລລິລພຽລລບລລລລຢູ່ຈຽລຜູດລລລລລທັຣທຫາ.")).toBe(true);
    expect(isGarbled("ລລລລລລລ")).toBe(true);
    expect(isGarbled("aaaaaaa")).toBe(true);
    expect(isGarbled("ฮฮฮฮฮฮฮฮ ฮฮ")).toBe(true);
  });

  it("lets real speech through, in every language", () => {
    for (const text of ["hi", "Hello, how are you?", "ສະບາຍດີ ເຈົ້າເປັນແນວໃດ", "สวัสดีครับ วันนี้อากาศดี", "Call 0000000", "Wow!!!!!!", ""])
      expect(isGarbled(text), text).toBe(false);
  });
});
