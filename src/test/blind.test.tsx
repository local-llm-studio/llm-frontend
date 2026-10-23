import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BlindRating, BlindSession } from "@/components/evals/BlindRating";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function stub(responses: Record<string, unknown>) {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      const key = Object.keys(responses).find((k) => url === k);
      return new Response(JSON.stringify(key ? responses[key] : {}));
    }),
  );
  return calls;
}

const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

const session = {
  id: "s1",
  run_id: "r1",
  rater: "Noy",
  total: 6,
  done: 1,
  finished: false,
  next: { key: "x|y", prompt: "Capital of Laos?", a: "Vientiane", b: "Luang Prabang" },
};

describe("blind rating (Phase 16)", () => {
  it("shows two unnamed answers and sends the vote", async () => {
    const calls = stub({ "/api/evals/blind/s1": session, "/api/evals/blind/s1/vote": { ...session, done: 2 } });
    wrap(<BlindSession sid="s1" onClose={() => {}} />);
    expect(await screen.findByText("Answer A")).toBeInTheDocument();
    expect(screen.getByText("Vientiane")).toBeInTheDocument();
    expect(screen.queryByText(/ollama/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "B is better" }));
    await waitFor(() => expect(calls.find((c) => c.url === "/api/evals/blind/s1/vote")?.body).toBe(JSON.stringify({ key: "x|y", choice: "b" })));
    expect(await screen.findByText("2 / 6 rated")).toBeInTheDocument();
  });

  it("names the models only after the session is finished", async () => {
    const done = { ...session, finished: true, next: null, votes: [{ model_a: "ollama:good", model_b: "ollama:weak", choice: "a" }] };
    stub({ "/api/evals/blind/s1": done });
    wrap(<BlindSession sid="s1" onClose={() => {}} />);
    expect(await screen.findByText("ollama:good beat ollama:weak")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "A is better" })).toBeNull();
  });

  it("the summary gives win rates, agreement and a few-votes warning", async () => {
    stub({
      "/api/evals/runs/r1/blind": {
        pairs: 6,
        sessions: [{ id: "s1", rater: "Noy", created_at: "2026-10-23T10:00:00", finished_at: "2026-10-23T10:05:00", votes: 6 }],
        summary: {
          sessions: 2,
          votes: 12,
          few_votes: 30,
          models: [{ model: "ollama:good", wins: 8, ties: 2, losses: 2, votes: 12, win_rate: 75 }],
          agreement: { pairs: 6, percent: 66.7 },
        },
      },
    });
    wrap(<BlindRating runId="r1" models={2} onOpen={() => {}} />);
    expect(await screen.findByText("ollama:good")).toBeInTheDocument();
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText(/Raters agreed 66.7% of the time/)).toBeInTheDocument();
    expect(screen.getByText(/Fewer than 30 votes/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start rating" })).toBeDisabled(); // no name yet
  });
});
