import { afterEach, describe, expect, it, vi } from "vitest";
import { postStream } from "@/api/stream";

function sseResponse(chunks: string[]) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder();
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

const handlers = () => ({ onStart: vi.fn(), onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn() });

afterEach(() => vi.unstubAllGlobals());

describe("postStream", () => {
  it("parses events split across network chunks", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          'event: start\ndata: {"user_message":{"id":"u"},"assistant_message":{"id":"a"}}\n\n',
          'event: delta\ndata: {"text":"สวั',
          'สดี"}\n\nevent: delta\ndata: {"text":"!"}\n\n',
          'event: done\ndata: {"message":{"id":"a","status":"complete"}}\n\n',
        ]),
      ),
    );
    const h = handlers();
    await postStream("/api/chats/c/messages", { content: "hi" }, h);
    expect(h.onStart).toHaveBeenCalledOnce();
    expect(h.onDelta.mock.calls.map((c) => c[0])).toEqual(["สวัสดี", "!"]);
    expect(h.onDone).toHaveBeenCalledWith({ id: "a", status: "complete" });
  });

  it("reports stream errors with code and params", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse(['event: error\ndata: {"code":"MODEL_NOT_FOUND","params":{"model":"x"},"message":{"id":"a"}}\n\n']),
      ),
    );
    const h = handlers();
    await postStream("/x", undefined, h);
    expect(h.onError).toHaveBeenCalledWith("MODEL_NOT_FOUND", { model: "x" }, { id: "a" });
  });

  it("throws ApiError when the request is rejected before streaming", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { code: "NO_MODEL_SELECTED", params: {} } }), { status: 400 })),
    );
    await expect(postStream("/x", {}, handlers())).rejects.toMatchObject({ code: "NO_MODEL_SELECTED", status: 400 });
  });
});
