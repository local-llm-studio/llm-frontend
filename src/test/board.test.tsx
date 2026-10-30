import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { LossPoint } from "@/api/myai";
import { LiveCharts } from "@/components/board/LiveCharts";
import i18n from "@/i18n";
import { historyCsv, series, smooth } from "@/lib/board";
import { BoardPage } from "@/pages/BoardPage";
import { useUi } from "@/stores/ui";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const H: LossPoint[] = [
  { step: 10, loss: 2.0, epoch: 0.5, t: 60, learning_rate: 2e-4, grad_norm: 1.1, vram_used: 2 * 1024 ** 3, gpu_util: 95, gpu_temp: 70 },
  { step: 20, loss: 1.5, epoch: 1.0, t: 120, learning_rate: 1e-4, grad_norm: 0.9 },
  { step: 20, eval_loss: 1.8 },
  { step: 30, loss: 1.2, epoch: 1.5, t: 150 },
];

describe("training board numbers", () => {
  it("takes each metric from the reported points, and works out gap and speed", () => {
    expect(series(H, "loss", "step")).toEqual([{ x: 10, y: 2 }, { x: 20, y: 1.5 }, { x: 30, y: 1.2 }]);
    expect(series(H, "gap", "step")).toEqual([{ x: 20, y: 1.8 - 1.5 }]);
    // 10 steps in 60 s, then 10 steps in 30 s
    expect(series(H, "speed", "step")).toEqual([{ x: 20, y: 10 }, { x: 30, y: 20 }]);
    expect(series(H, "vram_used", "step")).toEqual([{ x: 10, y: 2 }]);
    // on the epoch axis an evaluation point takes the epoch of the training point at its step
    expect(series(H, "eval_loss", "epoch")).toEqual([{ x: 1, y: 1.8 }]);
    expect(series(H, "loss", "time")).toEqual([{ x: 1, y: 2 }, { x: 2, y: 1.5 }, { x: 2.5, y: 1.2 }]);
  });

  it("the best checkpoint measured again at the end is not drawn as a drop at the last step", () => {
    const h: LossPoint[] = [
      { step: 25, loss: 1, eval_loss: 4.051 },
      { step: 50, loss: 0.5, eval_loss: 4.084 },
      { step: 50, eval_loss: 4.051 }, // the trainer's final evaluate() of its best checkpoint
    ];
    expect(series(h, "eval_loss", "step")).toEqual([{ x: 25, y: 4.051 }, { x: 50, y: 4.084 }]);
    expect(series(h, "gap", "step").map((p) => p.x)).toEqual([25, 50]);
  });

  it("works out tokens per second between counted points", () => {
    const h: LossPoint[] = [
      { step: 1, loss: 2, t: 10, tokens: 1000 },
      { step: 2, loss: 1.9, t: 20, tokens: 3000 },
      { step: 3, loss: 1.8, t: 25, tokens: 4000 },
    ];
    expect(series(h, "tokens_per_sec", "step")).toEqual([{ x: 2, y: 200 }, { x: 3, y: 200 }]);
  });

  it("smooths like TensorBoard: 0 keeps the line, the start is not pulled to zero", () => {
    const pts = [{ x: 1, y: 10 }, { x: 2, y: 0 }, { x: 3, y: 10 }];
    expect(smooth(pts, 0)).toBe(pts);
    const s = smooth(pts, 0.6);
    expect(s[0].y).toBeCloseTo(10);
    expect(s[1].y).toBeGreaterThan(0);
    expect(s[1].y).toBeLessThan(10);
  });

  it("writes every reported number to CSV, one row per point", () => {
    const csv = historyCsv([{ name: 'Eco, "v2" · run-001', history: H.slice(0, 1) }]);
    const [head, row] = csv.trim().split("\n");
    expect(head).toBe("run,step,epoch,t,loss,eval_loss,learning_rate,grad_norm,vram_used,gpu_util,gpu_temp,ram_used,disk_free,tokens");
    expect(row.startsWith('"Eco, ""v2"" · run-001",10,0.5,60,2,,0.0002,1.1,')).toBe(true);
  });
});

const RUNS = [
  { ai_id: "a1", ai_name: "Eco", run: "run-002", status: "finished", base_model: "gemma", checkpoints: 1, measured: { seconds: 600, vram_peak_bytes: 3 * 1024 ** 3 }, metrics: { train_loss: 1.2, eval_loss: 1.8 }, exported: true, error: null, config: { epochs: 2, max_seq_length: 512, lora_r: 16, learning_rate: 0.0002, batch_size: 1, grad_accum: 4 }, snapshot: { "train.jsonl": { sha256: "06de76c8abcdef", rows: 7 } }, eval: { answers: 9, good: 4, ok: 4, bad: 1, auto: 0.43, at: null } },
  { ai_id: "a1", ai_name: "Eco", run: "run-001", status: "finished", base_model: "gemma", checkpoints: 1, measured: null, metrics: {}, exported: false, error: null },
  { ai_id: "a2", ai_name: "Lao helper", run: "run-001", status: "failed", base_model: "qwen", checkpoints: 0, measured: null, metrics: {}, exported: false, error: null },
];

function stub() {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/board/runs") return json(RUNS);
      if (url.endsWith("/history")) return json({ history: H, live: url.includes("a2/"), log: ["llama_quantize: WARNING: 130 of 340 tensors", "done"] });
      if (url.endsWith("/answers"))
        return json({
          quick: [{ question: "ສະບາຍດີ", answer: url.includes("run-002") ? "ສະບາຍດີ ທ່ານ" : "สวัสดี", language: "lo", problems: url.includes("run-002") ? [] : ["wrong_language"] }],
          samples: null,
        });
      return json({});
    }),
  );
  return calls;
}

function renderBoard() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BoardPage />
    </QueryClientProvider>,
  );
}

describe("training board page", () => {
  it("shows the newest run first, its charts and table, and adds runs on demand", async () => {
    act(() => useUi.setState({ boardRuns: null }));
    const calls = stub();
    renderBoard();
    expect(await screen.findByRole("figure", { name: "Training loss" })).toBeInTheDocument();
    expect(calls).toContain("/api/board/runs/a1/run-002/history");
    expect(screen.getByRole("figure", { name: /Gap: validation minus training loss/ })).toBeInTheDocument();
    expect(screen.getByRole("figure", { name: "Graphics card temperature" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "512" })).toBeInTheDocument(); // the run's settings in the table
    expect(screen.getByRole("cell", { name: "2.0e-4" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "7 · 06de76c8" })).toBeInTheDocument(); // rows and the data's code
    expect(screen.getByRole("cell", { name: "4/9 good · checks 43%" })).toBeInTheDocument(); // its newest evaluation
    fireEvent.click(screen.getByRole("checkbox", { name: /Lao helper · run-001/ }));
    await waitFor(() => expect(calls).toContain("/api/board/runs/a2/run-001/history"));
    expect(await screen.findAllByText("Training now")).not.toHaveLength(0); // the run being trained is marked
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(await screen.findByText(/Choose one or more runs/)).toBeInTheDocument();
  });

  it("groups the charts in folding sections and draws both losses on one chart", async () => {
    act(() => useUi.setState({ boardRuns: null }));
    localStorage.removeItem("boardFolded");
    stub();
    renderBoard();
    expect(await screen.findByRole("figure", { name: /Training and validation loss/ })).toBeInTheDocument();
    const system = screen.getByRole("button", { name: /^System/ });
    expect(system).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(system);
    expect(screen.queryByRole("figure", { name: "Graphics card temperature" })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("boardFolded") ?? "[]")).toEqual(["system"]); // kept for next time
    fireEvent.click(system);
    expect(screen.getByRole("figure", { name: "Graphics card temperature" })).toBeInTheDocument();
  });

  it("shows the chosen run's log in its own folding group", async () => {
    act(() => useUi.setState({ boardRuns: null }));
    localStorage.removeItem("boardFolded");
    stub();
    renderBoard();
    const group = await screen.findByRole("region", { name: "Log" });
    expect(group).toHaveTextContent("Eco · run-002");
    expect(group).toHaveTextContent("(1 warning or error)");
    expect(group).toHaveTextContent("llama_quantize: WARNING");
  });

  it("compares runs: answers side by side, settings that differ, the best run, sorting and a filter", async () => {
    act(() => useUi.setState({ boardRuns: ["a1/run-002", "a1/run-001"] }));
    localStorage.removeItem("boardFolded");
    stub();
    renderBoard();
    const answers = await screen.findByRole("table", { name: "Quick test answers" });
    expect(answers).toHaveTextContent("ສະບາຍດີ ທ່ານ");
    expect(answers).toHaveTextContent("Answered in another language");
    expect(screen.getByText(/Settings in colour are not the same/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Epochs" })).toHaveClass("text-acc"); // 2 against none
    fireEvent.click(screen.getByRole("button", { name: "Eval loss" }));
    expect(screen.getByRole("columnheader", { name: /Eval loss/ })).toHaveAttribute("aria-sort", "ascending");
    // the filter: only the run that failed
    fireEvent.change(screen.getByRole("combobox", { name: "Show" }), { target: { value: "failed" } });
    expect(screen.getByRole("checkbox", { name: /Lao helper · run-001/ })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /Eco · run-002/ })).not.toBeInTheDocument();
  });

  it("charts can switch to a log scale and be saved as a picture", async () => {
    act(() => useUi.setState({ boardRuns: null }));
    stub();
    renderBoard();
    const chart = await screen.findByRole("figure", { name: "Training loss" });
    const log = within(chart).getByRole("button", { name: "log" });
    fireEvent.click(log);
    expect(log).toHaveAttribute("aria-pressed", "true");
    expect(within(chart).getByRole("button", { name: "Save as a picture (PNG)" })).toBeEnabled();
  });

  it("opens with the runs that Open in board chose", async () => {
    act(() => useUi.setState({ boardRuns: ["a1/run-001"] }));
    const calls = stub();
    renderBoard();
    await waitFor(() => expect(calls).toContain("/api/board/runs/a1/run-001/history"));
    expect(calls).not.toContain("/api/board/runs/a1/run-002/history");
    expect(screen.getByRole("checkbox", { name: /Eco · run-001/ })).toBeChecked();
  });
});

describe("charts while training", () => {
  it("shows learning rate, stability, gap, speed and the graphics card once they have numbers", () => {
    render(<LiveCharts history={H} name="run-003" />);
    for (const title of ["Learning rate", /Gradient norm/, /Gap:/, /Speed/, "Graphics memory in use", "Graphics card load", "Graphics card temperature"])
      expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
    render(<LiveCharts history={[{ step: 1, loss: 2 }]} name="run-004" />);
  });

  it("shows the computer's memory, free disk space and tokens per second while training", () => {
    const h: LossPoint[] = [
      { step: 1, loss: 2, t: 10, tokens: 1000, ram_used: 11e9, disk_free: 200e9 },
      { step: 2, loss: 1.9, t: 20, tokens: 3000, ram_used: 12e9, disk_free: 199e9 },
    ];
    render(<LiveCharts history={h} name="run-005" />);
    for (const title of [/Computer memory in use/, /Free disk space/, /Tokens per second/])
      expect(screen.getByRole("figure", { name: title })).toBeInTheDocument();
  });
});
