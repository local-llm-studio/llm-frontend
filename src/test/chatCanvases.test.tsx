import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { useCanvasPanel } from "@/api/canvas";
import { ChatCanvases } from "@/components/chat/CanvasPanel";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

describe("the canvases of a chat", () => {
  it("lists them in the header and opens one again", async () => {
    const list = [{ id: "cv1", chat_id: "c1", title: "plan.md", language: "md", versions: [], updated_at: "2026-10-31T10:00:00Z" }];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(list))));
    wrap(<ChatCanvases chatId="c1" />);
    fireEvent.pointerDown(await screen.findByRole("button", { name: "1 canvas in this chat" }), { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: /plan\.md/ }));
    expect(useCanvasPanel.getState().openId).toBe("cv1");
  });

  it("shows nothing when the chat has no canvas", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]")));
    const { container } = wrap(<ChatCanvases chatId="c1" />);
    await new Promise((r) => setTimeout(r, 50));
    expect(container).toBeEmptyDOMElement();
  });
});
