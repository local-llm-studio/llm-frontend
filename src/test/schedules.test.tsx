import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SchedulesCard } from "@/components/settings/SchedulesCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("scheduled prompts (Phase 12 item 98)", () => {
  it("creates a weekly prompt with its model, and runs one now", async () => {
    const calls: { url: string; method: string; body: unknown }[] = [];
    const saved = {
      id: "s1", title: "News", prompt: "News?", every: "daily", at_time: "08:00", weekday: 0, provider: "lmstudio",
      model: "qwen3-8b", use_web: true, enabled: true, chat_id: "c9", last_run: null, last_error: null,
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
        if (url.endsWith("/models")) return new Response(JSON.stringify([{ name: "qwen3-8b" }]));
        if (url === "/api/schedules" && method === "GET") return new Response(JSON.stringify([saved]));
        return new Response(JSON.stringify(saved));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SchedulesCard />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Every day at 08:00")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run now" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/schedules/s1/run" && c.method === "POST")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Add a scheduled prompt" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Weekly plan" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Prompt" }), { target: { value: "Plan my week." } });
    fireEvent.change(screen.getByRole("combobox", { name: "How often" }), { target: { value: "weekly" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Day" }), { target: { value: "4" } });
    await screen.findByRole("option", { name: "qwen3-8b" });
    fireEvent.change(screen.getByRole("combobox", { name: "Model" }), { target: { value: "qwen3-8b" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(calls.find((c) => c.url === "/api/schedules" && c.method === "POST")?.body).toEqual({
        title: "Weekly plan", prompt: "Plan my week.", every: "weekly", at_time: "08:00", weekday: 4,
        provider: "lmstudio", model: "qwen3-8b", use_web: true, enabled: true,
      }),
    );
  });
});
