import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { ChatDetail } from "@/api/types";
import { ComposerMenu, ThinkButton } from "@/components/chat/ComposerMenu";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const chat = { id: "c1", params: {}, use_web: true, use_knowledge: false, use_memory: true, ai_id: null } as unknown as ChatDetail;

function Host({ onPrompts = () => {} }: { onPrompts?: () => void }) {
  const [research, setResearch] = useState(false);
  const [image, setImage] = useState(false);
  return (
    <ComposerMenu chat={chat} onFiles={() => {}} onPrompts={onPrompts} research={research} onResearch={setResearch} imageMode={image} onImageMode={setImage} />
  );
}

// radix opens menus on pointerdown
const open = () => fireEvent.pointerDown(screen.getByRole("button", { name: "Add files and options" }), { button: 0, ctrlKey: false });

function stub() {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      return new Response(JSON.stringify(url === "/api/knowledge/status" ? { installed: false } : { ...chat }));
    }),
  );
  return calls;
}

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("composer + menu", () => {
  it("holds the files, prompts and switches in one menu", async () => {
    const calls = stub();
    const onPrompts = vi.fn();
    wrap(<Host onPrompts={onPrompts} />);
    open();
    expect(await screen.findByRole("menuitem", { name: "Add files or photos" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemcheckbox", { name: "Search the web" })).toHaveAttribute("aria-checked", "true");
    // documents need the Knowledge setup first (the reason is the hover text)
    await waitFor(() => expect(screen.getByRole("menuitemcheckbox", { name: "Use my documents" })).toHaveAttribute("data-disabled"));
    // a switch keeps the menu open and saves on the chat
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Use memory" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "PATCH")!.body!)).toEqual({ use_memory: false });
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Prompt library" }));
    expect(onPrompts).toHaveBeenCalled();
  });

  it("shows next-message modes as chips that turn off with x", async () => {
    stub();
    wrap(<Host />);
    open();
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: /Deep research/ }));
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: /Draw a picture/ }));
    expect(screen.getByText("Research")).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Turn off: Picture" }));
    expect(screen.queryByText("Picture")).toBeNull();
    expect(screen.getByText("Research")).toBeInTheDocument();
  });

  it("switches web search off for the chat, and locks the switches for a My AI chat", async () => {
    const calls = stub();
    const { unmount } = wrap(<Host />);
    open();
    fireEvent.click(await screen.findByRole("menuitemcheckbox", { name: "Search the web" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.method === "PATCH")!.body!)).toEqual({ use_web: false });
    unmount();
    wrap(<ComposerMenu chat={{ ...chat, ai_id: "a1" } as ChatDetail} onFiles={() => {}} onPrompts={() => {}} research={false} onResearch={() => {}} imageMode={null} onImageMode={() => {}} />);
    open();
    expect(await screen.findByRole("menuitemcheckbox", { name: "Use memory" })).toHaveAttribute("data-disabled");
    expect(screen.queryByRole("menuitemcheckbox", { name: /Draw a picture/ })).toBeNull();
  });

  it("Think on the bar: three modes, one click to the next (on → off → auto → on)", async () => {
    const patched = async (params: typeof chat.params, name: string) => {
      const calls = stub();
      const { unmount } = wrap(<ThinkButton chat={{ ...chat, params }} />);
      const think = screen.getByRole("button", { name });
      fireEvent.click(think);
      await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
      unmount();
      return JSON.parse(calls.find((c) => c.method === "PATCH")!.body!).params;
    };
    expect(await patched({}, "Think first: on")).toEqual({ think: "off" });
    expect(await patched({ think: "off" }, "Think first: off")).toEqual({ think: "auto" });
    expect(await patched({ think: "auto" }, "Think first: automatic")).toEqual({});
    wrap(<ThinkButton chat={{ ...chat, params: { think: "auto" } }} />);
    expect(screen.getByRole("button", { name: "Think first: automatic" })).toHaveTextContent("Think: Auto");
  });
});
