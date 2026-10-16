import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { Followups } from "@/components/chat/Followups";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const answer = (o: Partial<Message> = {}) =>
  ({ id: "a1", chat_id: "c1", parent_id: "u1", role: "assistant", content: "Ti is faster.", status: "complete", ...o }) as Message;

function setup(followups: string[], values: Record<string, unknown> = {}) {
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") posts.push(url);
      if (url === "/api/settings") return new Response(JSON.stringify({ values, data_dir: "" }));
      return new Response(JSON.stringify({ followups }));
    }),
  );
  return posts;
}

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("suggested questions (Phase 12 item 93)", () => {
  it("asks once for a finished answer and sends a question on click", async () => {
    const posts = setup(["How much faster?", "Which is cheaper?"]);
    const onAsk = vi.fn();
    wrap(<Followups message={answer()} disabled={false} onAsk={onAsk} />);
    fireEvent.click(await screen.findByRole("button", { name: "How much faster?" }));
    expect(onAsk).toHaveBeenCalledWith("How much faster?");
    expect(posts).toEqual(["/api/messages/a1/followups"]);
  });

  it("uses saved questions, and asks nothing for an unfinished answer or when switched off", async () => {
    const posts = setup(["x"], { "chat.followups": false });
    const { rerender } = wrap(<Followups message={answer({ status: "streaming" })} disabled={false} onAsk={vi.fn()} />);
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <Followups message={answer({ followups: ["Saved one?"] })} disabled={false} onAsk={vi.fn()} />
      </QueryClientProvider>,
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(posts).toEqual([]);
    expect(screen.queryByRole("button", { name: "Saved one?" })).toBeNull(); // switched off
  });
});
