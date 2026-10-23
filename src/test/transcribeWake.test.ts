import { afterEach, describe, expect, it, vi } from "vitest";
import { transcribe } from "@/api/voice";

afterEach(() => vi.unstubAllGlobals());

describe("transcribe", () => {
  it("asks for the wake phrase's own fast model only when listening for it", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (urls.push(url), new Response(JSON.stringify({ text: "hello" })))));
    await transcribe(new Blob(["x"]), "auto", true);
    await transcribe(new Blob(["x"]), "lo");
    expect(urls).toEqual(["/api/voice/transcribe?lang=auto&purpose=wake", "/api/voice/transcribe?lang=lo"]);
  });
});
