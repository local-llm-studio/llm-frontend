import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SearchResults, splitMarks } from "@/components/shell/SearchResults";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("search", () => {
  it("splits snippets on the match markers", () => {
    expect(splitMarks("…ช่วย\u0002จดหมาย\u0003ฉบับ")).toEqual([
      { text: "…ช่วย", match: false },
      { text: "จดหมาย", match: true },
      { text: "ฉบับ", match: false },
    ]);
    expect(splitMarks("no markers")).toEqual([{ text: "no markers", match: false }]);
  });

  it("lists results with highlighted matches and never renders HTML", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        // the projects' notes found as well: a picture's HTML in a note is never rendered either
        url.startsWith("/api/search/notes")
          ? new Response(JSON.stringify([{ note_id: "n1", project_id: "f1", title: "Plan", updated_at: "2026-10-07T10:00:00", snippet: "<img src=y>rent ບາຍ" }]))
          : new Response(
          JSON.stringify([
            {
              chat_id: "c1",
              title: "<b>Letter</b>",
              updated_at: "2026-10-07T10:00:00",
              message_id: "m1",
              role: "user",
              snippet: "<img src=x>ສະ\u0002ບາຍ\u0003ດີ",
            },
          ]),
        ),
      ),
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <SearchResults query="ບາຍ" onOpen={() => {}} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("1 result")).toBeInTheDocument();
    expect(screen.getByText("<b>Letter</b>")).toBeInTheDocument();
    expect(container.querySelector("mark")).toHaveTextContent("ບາຍ");
    expect(await screen.findByText("1 note")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Plan/ })).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
