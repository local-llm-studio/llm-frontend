import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ShareDialog } from "@/components/dialogs/ShareDialog";
import { Dialog } from "@/components/ui/dialog";
import i18n from "@/i18n";

const chat = {
  id: "c1",
  title: "Letter",
  messages: [
    { id: "u1", role: "user", content: "hello", model: null },
    { id: "a1", role: "assistant", content: "hi there", model: "gemma" },
  ],
};

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/chats/c1") return new Response(JSON.stringify(chat));
    const opts = JSON.parse(String(init?.body));
    const content = opts.format === "md" ? "# Letter" : "<!DOCTYPE html><title>Letter</title>";
    return new Response(JSON.stringify({ filename: "Letter.html", mime: opts.format === "md" ? "text/markdown" : "text/html", content }));
  });
  vi.stubGlobal("fetch", fetchMock);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <Dialog open>
        <ShareDialog chatId="c1" />
      </Dialog>
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("ShareDialog", () => {
  it("previews the HTML file in a sandboxed frame with safe defaults", async () => {
    const fetchMock = setup();
    const frame = await screen.findByTitle("Preview");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute("sandbox", "");
    expect(screen.getByText(/best effort and not guaranteed/)).toBeInTheDocument();
    const shareCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith("/share"));
    expect(JSON.parse(String(shareCall?.[1]?.body))).toMatchObject({
      format: "html",
      scope: "all",
      include_system: false,
      include_versions: false,
      show_meta: true,
      redact: true,
    });
  });

  it("asks to pick messages when Selected is chosen", async () => {
    setup();
    await screen.findByTitle("Preview");
    fireEvent.click(screen.getByLabelText("Selected messages (0)"));
    expect(screen.getByText("Tick the messages you want to share.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save file" })).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /hi there/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save file" })).toBeEnabled());
  });
});
