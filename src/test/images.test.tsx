import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { MessageItem } from "@/components/chat/MessageItem";
import { ImagesCard } from "@/components/settings/ImagesCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const status = {
  engine: false, models: [], state: "idle", file: "", bytes: 0, total: 0, error: null,
  available: [
    { key: "sd15", name: "Stable Diffusion 1.5", bytes: 4_265_146_304, license: "CreativeML OpenRAIL-M" },
    { key: "sdxl-turbo", name: "SDXL-Turbo", bytes: 6_938_078_334, license: "Non-Commercial" },
  ],
};

describe("pictures (Phase 12 item 99)", () => {
  it("downloads the chosen model and warns about SDXL-Turbo", async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") posts.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(status));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ImagesCard />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("License: CreativeML OpenRAIL-M")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Picture model" }), { target: { value: "sdxl-turbo" } });
    expect(screen.getByText(/may not fit a 4 GB GPU/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(posts[0]).toEqual({ model: "sdxl-turbo" }));
  });

  it("shows a drawn picture in the answer", () => {
    const m = {
      id: "a1", chat_id: "c1", parent_id: "u1", role: "assistant", status: "complete", content: "Stable Diffusion 1.5 · seed 7",
      model: "Stable Diffusion 1.5", attachments: [{ id: "img1", message_id: "a1", kind: "image", filename: "image-7.png", mime: "image/png", size: 10, text_chars: 0 }],
    } as unknown as Message;
    render(<MessageItem message={m} busy={false} onStop={vi.fn()} onRegenerate={vi.fn()} onEdit={vi.fn()} onSwitchVersion={vi.fn()} onChooseModel={vi.fn()} />);
    expect(screen.getByRole("img", { name: /image-7\.png/ })).toHaveAttribute("src", "/api/attachments/img1");
  });
});
