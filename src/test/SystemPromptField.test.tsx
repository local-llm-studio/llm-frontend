import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SystemPromptField } from "@/components/chat/SystemPromptField";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("SystemPromptField", () => {
  it("shows Save while edited, saves with Ctrl+Enter and confirms", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      return new Response(JSON.stringify({ id: "c1", system_prompt: body.system_prompt, messages: [] }));
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SystemPromptField chatId="c1" value="" />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    const box = screen.getByRole("textbox", { name: "System prompt" });
    fireEvent.change(box, { target: { value: "Answer in Thai." } });
    expect(screen.getByText(/Not saved yet/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ system_prompt: "Answer in Thai." });
    expect(await screen.findByText(/Saved/)).toBeInTheDocument();
  });
});
