import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ProjectDialog } from "@/components/shell/ProjectDialog";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("project settings (Phase 11 item 86)", () => {
  it("saves the instructions and only the ticked documents", async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PATCH") bodies.push(JSON.parse(String(init.body)));
        if (url.startsWith("/api/knowledge/documents"))
          return new Response(JSON.stringify([{ id: "d1", name: "farm.pdf", status: "ready" }, { id: "d2", name: "songs.txt", status: "ready" }]));
        return new Response(JSON.stringify({ id: "f1", name: "Farm" }));
      }),
    );
    const onClose = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ProjectDialog folder={{ id: "f1", name: "Farm", created_at: "", instructions: "", document_ids: null }} onClose={onClose} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Instructions for the project's chats" }), { target: { value: "Answer in Lao." } });
    fireEvent.click(screen.getByRole("radio", { name: "Only these:" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "farm.pdf" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(bodies[0]).toEqual({ instructions: "Answer in Lao.", document_ids: ["d1"] }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
