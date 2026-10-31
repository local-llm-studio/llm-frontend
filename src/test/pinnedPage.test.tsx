import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { PinnedPage } from "@/pages/PinnedPage";
import { useUi } from "@/stores/ui";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const pinned = [
  { chat_id: "c1", chat_title: "Prices", message: { id: "m1", role: "assistant", content: "ລາຄາ 100 ກີບ", model: "qwen3-4b", created_at: "2026-10-30T10:00:00Z" } },
  { chat_id: "c2", chat_title: null, message: { id: "m2", role: "user", content: "Plan the trip", model: null, created_at: "2026-10-29T10:00:00Z" } },
];

describe("pinned messages of every chat", () => {
  it("lists them, filters by words and opens one in its chat", async () => {
    const calls: { url: string; method?: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method });
        return new Response(JSON.stringify(url.endsWith("/api/pinned") ? pinned : {}));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PinnedPage />
      </QueryClientProvider>,
    );
    const card = await screen.findByLabelText("Prices");
    expect(within(card).getByText("ລາຄາ 100 ກີບ")).toBeInTheDocument();
    expect(screen.getByLabelText("New chat")).toHaveTextContent("Plan the trip");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search pinned" }), { target: { value: "trip" } });
    expect(screen.queryByLabelText("Prices")).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search pinned" }), { target: { value: "" } });
    fireEvent.click(within(screen.getByLabelText("Prices")).getByRole("button", { name: "Open in chat" }));
    await waitFor(() => expect(useUi.getState().selectedChatId).toBe("c1"));
    expect(useUi.getState().focusMessageId).toBe("m1");
    expect(calls).toContainEqual({ url: "/api/messages/m1/activate", method: "POST" });
    // a note on why it is pinned, saved when the box is left
    const note = within(screen.getByLabelText("Prices")).getByRole("textbox", { name: "Note" });
    fireEvent.change(note, { target: { value: "price list" } });
    fireEvent.blur(note);
    await waitFor(() => expect(calls).toContainEqual({ url: "/api/messages/m1/pin", method: "PUT" }));
  });
});
