import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { LossChart, lossTicks } from "@/components/myai/LossChart";
import { SplitBar } from "@/components/myai/SplitBar";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("LossChart", () => {
  it("rounds the loss axis up from zero", () => {
    expect(lossTicks(2.3)).toEqual([0, 1, 2, 3]);
    expect(lossTicks(0.9)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(lossTicks(0)).toEqual([0, 1]);
  });

  it("says when there is nothing to draw yet", () => {
    render(<LossChart history={[]} maxSteps={60} />);
    expect(screen.getByText("The loss chart appears after the first training steps.")).toBeInTheDocument();
  });

  it("draws both series and lists the reported numbers as a table", () => {
    const history = [
      { step: 1, loss: 2 },
      { step: 2, loss: 1.5 },
      { step: 2, eval_loss: 1.8 },
      { step: 3, loss: 1.2 },
    ];
    render(<LossChart history={history} maxSteps={60} />);
    expect(screen.getByRole("img", { name: /up to step 3: latest training loss 1\.2, latest validation loss 1\.8/ })).toBeInTheDocument();
    expect(screen.getAllByText("Validation loss").length).toBeGreaterThan(0);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows.map((r) => r.textContent)).toEqual(["StepTraining lossValidation loss", "12", "21.51.8", "31.2"]);
    // hovering shows the nearest step's values
    fireEvent.pointerMove(screen.getByRole("img"), { clientX: 0 });
    expect(screen.getByText("Step 1", { selector: "span" })).toBeInTheDocument();
  });

  it("explains that validation loss needs a validation split", () => {
    render(<LossChart history={[{ step: 1, loss: 1 }]} maxSteps={10} />);
    expect(screen.getByText(/only when the data has a validation split/)).toBeInTheDocument();
  });
});

describe("SplitBar", () => {
  it("shows each part with its count and the whole split as text", () => {
    render(<SplitBar counts={{ train: 80, val: 10, test: 10 }} />);
    expect(screen.getByRole("group", { name: "Last split: train 80, val 10, test 10" })).toBeInTheDocument();
    expect(screen.getByText("Validation 10")).toBeInTheDocument();
  });

  it("draws nothing for an empty split", () => {
    const { container } = render(<SplitBar counts={{}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
