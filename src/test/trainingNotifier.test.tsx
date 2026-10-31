import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { TrainJob, TrainSchedule } from "@/api/myai";
import { TrainingNotifier, scheduleOutcome } from "@/components/myai/TrainingNotifier";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => (vi.unstubAllGlobals(), localStorage.clear()));

const schedule = (over: Partial<TrainSchedule>): TrainSchedule => ({ ai_id: "a1", ai_name: "Eco", at: "2026-11-01T15:00:00Z", status: "waiting", ...over });
const job = (over: Partial<TrainJob>) => ({ ai_id: "a1", ai_name: "Eco", run: "run-004", stage: "export", status: "running", ...over }) as TrainJob;

describe("a notification about a scheduled training", () => {
  it("is due when the run ended or did not start, not while it waits or trains", () => {
    expect(scheduleOutcome(schedule({}), null)).toBeNull();
    expect(scheduleOutcome(schedule({ status: "started", run: "run-004" }), job({}))).toBeNull();
    expect(scheduleOutcome(schedule({ status: "started", run: "run-004" }), job({ status: "finished" }))?.text).toBe("trainNotify.finished");
    expect(scheduleOutcome(schedule({ status: "started", run: "run-004" }), job({ run: "run-005", status: "finished" }))).toBeNull(); // another run
    expect(scheduleOutcome(schedule({ status: "missed" }), null)?.text).toBe("trainNotify.missed");
  });

  it("is shown once, with the AI's name", async () => {
    const shown: { title: string; body?: string }[] = [];
    class FakeNotification {
      static permission = "granted";
      onclick: (() => void) | null = null;
      constructor(title: string, opts?: { body?: string }) {
        shown.push({ title, body: opts?.body });
      }
    }
    vi.stubGlobal("Notification", FakeNotification);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        new Response(JSON.stringify(url === "/api/training/schedule" ? { schedule: schedule({ status: "started", run: "run-004" }) } : { job: job({ status: "finished" }) })),
      ),
    );
    const view = () => render(<QueryClientProvider client={new QueryClient()}><TrainingNotifier /></QueryClientProvider>);
    const first = view();
    await waitFor(() => expect(shown).toEqual([{ title: "Scheduled training", body: "Eco: training finished (run-004)." }]));
    first.unmount();
    view(); // opened again later: already told
    await new Promise((r) => setTimeout(r, 50));
    expect(shown).toHaveLength(1);
  });
});
