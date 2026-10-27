import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BehaviorFields } from "@/components/myai/AIFields";
import i18n from "@/i18n";

type Draft = Parameters<typeof BehaviorFields>[0]["draft"];

function Harness({ start, onChange }: { start: Draft; onChange: (params: Draft["params"]) => void }) {
  const [draft, setDraft] = useState(start);
  return <BehaviorFields draft={draft} setDraft={(d: Draft) => (setDraft(d), onChange(d.params))} />;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("My AI behaviour fields", () => {
  it("sets the longest answer, and clearing one parameter keeps the others", () => {
    const seen: { params?: Draft["params"] } = {};
    const start = { system_prompt: "", params: { temperature: 0.3 }, use_knowledge: false, use_memory: false } as unknown as Draft;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Harness start={start} onChange={(p) => (seen.params = p)} />
      </QueryClientProvider>,
    );
    const longest = screen.getByRole("spinbutton", { name: /Longest answer/ });
    expect(longest).toHaveAttribute("placeholder", "1024");
    fireEvent.change(longest, { target: { value: "2048" } });
    expect(seen.params).toEqual({ temperature: 0.3, max_tokens: 2048 });
    fireEvent.change(screen.getByRole("spinbutton", { name: /Temperature/ }), { target: { value: "" } });
    expect(seen.params).toEqual({ max_tokens: 2048 });
  });
});
