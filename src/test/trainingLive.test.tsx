import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import type { LossPoint } from "@/api/myai";
import { LossChart } from "@/components/myai/LossChart";
import i18n from "@/i18n";
import { formatDuration, overfitting, timeLeft } from "@/lib/trainingLive";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("training while it runs", () => {
  it("formats time and the time left at the pace so far", () => {
    expect(formatDuration(75)).toBe("1:15");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(timeLeft(80, 10, 60)).toEqual({ perStep: 8, left: 400 });
    expect(timeLeft(null, 10, 60)).toBeNull();
    expect(timeLeft(5, 0, 60)).toBeNull();
  });

  it("flags overfitting only when the validation loss rises while the training loss falls", () => {
    const h: LossPoint[] = [
      { step: 10, loss: 2.0 },
      { step: 10, eval_loss: 1.5 },
      { step: 20, loss: 1.0 },
      { step: 20, eval_loss: 1.2 },
      { step: 30, loss: 0.5 },
      { step: 30, eval_loss: 1.4 },
    ];
    expect(overfitting(h)).toEqual({ bestStep: 20, best: 1.2, latest: 1.4 });
    // a small wobble is noise; still falling is fine; too few evaluations say nothing
    expect(overfitting(h.map((p) => (p.step === 30 && p.eval_loss ? { ...p, eval_loss: 1.21 } : p)))).toBeNull();
    expect(overfitting(h.map((p) => (p.step === 30 && p.eval_loss ? { ...p, eval_loss: 1.1 } : p)))).toBeNull();
    expect(overfitting(h.slice(0, 4))).toBeNull();
  });

  it("the chart switches to the learning rate and marks checkpoints", () => {
    const history: LossPoint[] = [
      { step: 1, loss: 3.9, learning_rate: 6.7e-5, grad_norm: 2.1 },
      { step: 2, loss: 3.1, learning_rate: 1.3e-4, grad_norm: 1.8 },
    ];
    render(<LossChart history={history} maxSteps={60} checkpoints={[25, 50]} bestStep={50} />);
    expect(screen.getByText("Checkpoint saved")).toBeInTheDocument();
    expect(screen.getAllByText("Best checkpoint (step 50)")).toHaveLength(2); // legend and the mark's tooltip
    fireEvent.change(screen.getByRole("combobox", { name: "Show" }), { target: { value: "learning_rate" } });
    expect(screen.getByText(/rises during warm-up/)).toBeInTheDocument();
    expect(screen.getAllByText("1.30e-4").length).toBeGreaterThan(0); // the table, in the trainer's own units
  });
});
