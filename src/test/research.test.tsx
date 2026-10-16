import { afterEach, describe, expect, it, vi } from "vitest";
import { useStream } from "@/stores/stream";

afterEach(() => vi.unstubAllGlobals());

describe("web search decided by the model", () => {
  it("clears the checking status when the model decides not to search", async () => {
    const seen: unknown[] = [];
    const events = 'event: searching_web\ndata: {}\n\nevent: searching_web\ndata: {"skipped":true}\n\n';
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode(events)), c.close()) }))),
    );
    const unsub = useStream.subscribe((s) => seen.push(s.searchingWeb));
    await useStream.getState().send("c1", "hello");
    unsub();
    expect(seen).toContainEqual({ query: "" });
    expect(seen.at(-1)).toBeNull();
  });
});

describe("deep research (Phase 11 item 84)", () => {
  it("sends research: true only when asked, and shows each research step", async () => {
    const bodies: unknown[] = [];
    const seen: unknown[] = [];
    const events =
      'event: researching\ndata: {"step":"search","query":"cat clinic","n":1,"total":3}\n\n' +
      'event: searching_web\ndata: {"query":"cat clinic"}\n\n';
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body)));
        return new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(new TextEncoder().encode(events));
              // hold the stream open long enough to look at the state
              setTimeout(() => c.close(), 50);
            },
          }),
          { headers: { "content-type": "text/event-stream" } },
        );
      }),
    );
    const unsub = useStream.subscribe((s) => s.researching && seen.push(s.researching));
    await useStream.getState().send("c1", "cats?", "text", [], true);
    await useStream.getState().send("c1", "cats?");
    unsub();
    expect(bodies[0]).toEqual({ content: "cats?", source: "text", attachment_ids: [], research: true });
    expect(bodies[1]).toEqual({ content: "cats?", source: "text", attachment_ids: [] });
    expect(seen[0]).toEqual({ step: "search", query: "cat clinic", n: 1, total: 3 });
  });
});
