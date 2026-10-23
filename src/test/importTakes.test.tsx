import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice } from "@/api/voices";
import { ImportTakes } from "@/components/voicestudio/ImportTakes";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
  URL.createObjectURL = vi.fn(() => "blob:x");
});
afterEach(() => vi.unstubAllGlobals());

describe("importing recordings made elsewhere", () => {
  it("each file gets its own text; files without text are skipped", async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body });
        return new Response(JSON.stringify({ id: "t1" }));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ImportTakes voice={{ id: "v1", consent_ok: true, languages: ["lo", "th"] } as unknown as Voice} />
      </QueryClientProvider>,
    );
    const a = new File(["aac"], "phone-1.m4a", { type: "audio/mp4" });
    const b = new File(["mp3"], "phone-2.mp3", { type: "audio/mpeg" });
    fireEvent.change(screen.getByLabelText("Choose audio files…"), { target: { files: [a, b] } });
    fireEvent.change(screen.getByRole("textbox", { name: "What is said in phone-1.m4a" }), { target: { value: "ສະບາຍດີ" } });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(await screen.findByText("imported: review it in the takes below")).toBeInTheDocument();
    await waitFor(() => expect(calls).toHaveLength(1)); // phone-2 has no text yet
    expect(calls[0].url).toBe(`/api/voices/v1/takes/import?${new URLSearchParams({ language: "lo", text: "ສະບາຍດີ" })}`);
    expect(calls[0].body).toBe(a);
  });
});
