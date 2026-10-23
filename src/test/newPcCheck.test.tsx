import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { DoctorReport, MyAI, TrainJob } from "@/api/myai";
import { NewPcCheck, TEST_BASE, marks } from "@/components/myai/NewPcCheck";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const ready = { ready: true, issues: [], torch_gpu: { name: "RTX 5070 Ti" }, nvidia_smi: null, disk_free_bytes: null } as DoctorReport;
const job = (stage: TrainJob["stage"], status: TrainJob["status"], registered = false) => ({ run: "run-009", ai_id: "a1", stage, status, registered }) as TrainJob;

describe("new PC check", () => {
  it("marks each step from the check and the test run", () => {
    expect(marks(null, true, null).check).toBe("running");
    expect(marks(ready, false, job("train", "running"))).toEqual({ check: "ok", train: "running", export: "todo", register: "todo" });
    expect(marks(ready, false, job("export", "failed"))).toEqual({ check: "ok", train: "ok", export: "failed", register: "todo" });
    expect(marks(ready, false, job("register", "finished", true))).toEqual({ check: "ok", train: "ok", export: "ok", register: "ok" });
    expect(marks(ready, false, job("register", "finished", false)).register).toBe("failed");
    expect(marks({ ...ready, ready: false }, false, null).check).toBe("failed");
  });

  it("starts a 10-step run of the small model only after the PC check passes, and labels it", async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
        if (url === "/api/training/doctor") return new Response(JSON.stringify(ready));
        if (url === "/api/myai/a1/train") return new Response(JSON.stringify({ run: "run-009", ai_id: "a1", stage: "doctor", status: "running" }));
        if (url === "/api/training") return new Response(JSON.stringify({ job: null }));
        return new Response("{}");
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <NewPcCheck ai={{ id: "a1" } as MyAI} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Run the check" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/myai/a1/runs/run-009/note")).toBe(true));
    const body = JSON.parse(calls.find((c) => c.url === "/api/myai/a1/train")!.body!);
    expect(body).toMatchObject({ base_model: TEST_BASE, max_steps: 10, confirm_risks: true });
    expect(calls.findIndex((c) => c.url === "/api/training/doctor")).toBeLessThan(calls.findIndex((c) => c.url === "/api/myai/a1/train"));
  });
});
