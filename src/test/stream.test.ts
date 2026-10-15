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

  it("passes on each piece of the model's thinking", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          'event: start\ndata: {"user_message":{"id":"u"},"assistant_message":{"id":"a"}}\n\n',
          'event: thinking\ndata: {"text":"ຄິດ"}\n\nevent: thinking\ndata: {"text":" ก่อน"}\n\n',
          'event: delta\ndata: {"text":"ok"}\n\n',
          'event: done\ndata: {"message":{"id":"a","status":"complete"}}\n\n',
        ]),
      ),
    );
    const h = { ...handlers(), onThinking: vi.fn() };
    await postStream("/x", undefined, h);
    expect(h.onThinking.mock.calls.map((c) => c[0])).toEqual(["ຄິດ", " ก่อน"]);
    expect(h.onDelta).toHaveBeenCalledWith("ok");
  });

  it("passes on the summarizing and title events", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        sseResponse([
          "event: summarizing\ndata: {}\n\n",
          'event: start\ndata: {"user_message":{"id":"u"},"assistant_message":{"id":"a"}}\n\n',
          'event: done\ndata: {"message":{"id":"a","status":"complete"}}\n\n',
          'event: title\ndata: {"title":"ນະຄອນຫຼວງ"}\n\n',
        ]),
      ),
    );
    const h = { ...handlers(), onSummarizing: vi.fn(), onTitle: vi.fn() };
    await postStream("/x", undefined, h);
    expect(h.onSummarizing).toHaveBeenCalledOnce();
    expect(h.onTitle).toHaveBeenCalledWith("ນະຄອນຫຼວງ");
    expect(h.onSummarizing.mock.invocationCallOrder[0]).toBeLessThan(h.onStart.mock.invocationCallOrder[0]);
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
