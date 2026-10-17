import { describe, expect, it } from "vitest";
import { isDrawRequest } from "@/lib/drawIntent";

describe("drawing requests in a normal message", () => {
  it("finds them in Thai, Lao and English", () => {
    for (const text of [
      "สร้างรูปแมวให้หน่อย",
      "ช่วยวาดภาพทะเลตอนเย็น",
      "เจนรูปหมาใส่แว่น",
      "ສ້າງຮູບແມວໃຫ້ແດ່",
      "ແຕ້ມພາບພູເຂົາ",
      "Draw me a cat",
      "please paint a sunset over the Mekong",
      "Can you generate an image of a rice field?",
      "make a logo for my coffee shop",
    ])
      expect(isDrawRequest(text), text).toBe(true);
  });

  it("leaves look-alike words and questions about pictures alone", () => {
    for (const text of [
      "สร้างรูปแบบรายงาน",
      "ทำภาพรวมของโปรเจกต์",
      "สร้างภาพลักษณ์ให้แบรนด์",
      "ສ້າງຮູບແບບເອກະສານ",
      "draw a conclusion from this data",
      "what is a picture element?",
      "ขอลิงก์รูปแมวฟรี",
      "",
    ])
      expect(isDrawRequest(text), text).toBe(false);
  });
});
