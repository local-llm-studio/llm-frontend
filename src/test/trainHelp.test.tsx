import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { SettingsHelp } from "@/components/myai/TrainingPanel";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("training settings help", () => {
  it("explains each number and gives starting points", () => {
    render(<SettingsHelp />);
    fireEvent.click(screen.getByText("How to set these numbers"));
    for (const name of ["Steps", "Epochs", "Max length", "LoRA r"]) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.getByText(/Real run: Steps -1, Epochs 2/)).toBeInTheDocument();
    expect(screen.getByText(/Graphics card with 4 GB/)).toBeInTheDocument();
  });
});
