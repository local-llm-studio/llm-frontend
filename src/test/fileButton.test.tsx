import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FileButton } from "@/components/ui/FileButton";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("FileButton", () => {
  it("is a button, shows the chosen file's name and hands the file over", () => {
    const onFile = vi.fn();
    render(<FileButton label="Attach a consent file" accept=".pdf" onFile={onFile} />);
    expect(screen.getByRole("button", { name: "Attach a consent file" })).toBeInTheDocument();
    expect(screen.getByText("No file chosen")).toBeInTheDocument();
    const file = new File(["x"], "consent.pdf");
    fireEvent.change(screen.getByLabelText("Attach a consent file"), { target: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file);
    expect(screen.getByText("consent.pdf")).toBeInTheDocument();
  });
});
