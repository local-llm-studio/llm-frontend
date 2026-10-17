import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { PictureAnswer, pictureCaption } from "@/components/chat/Pictures";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

const answer = {
  id: "a1",
  role: "assistant",
  provider: null,
  status: "complete",
  content: "Stable Diffusion 1.5 · seed 7\n\nPrompt: a cute cat, soft light",
  attachments: [{ id: "p1", message_id: "a1", kind: "image", filename: "image-7.png", mime: "image/png", size: 10, text_chars: 0 }],
} as unknown as Message;

describe("pictures in answers", () => {
  it("reads the prompt out of the answer", () => {
    expect(pictureCaption(answer.content)).toEqual({ prompt: "a cute cat, soft light", meta: "Stable Diffusion 1.5 · seed 7" });
    expect(pictureCaption("SDXL-Turbo · seed 3")).toEqual({ prompt: "", meta: "SDXL-Turbo · seed 3" });
  });

  it("shows the picture large with Edit and Download, and edits from the viewer", () => {
    const onEdit = vi.fn();
    render(<PictureAnswer m={answer} onEdit={onEdit} />);
    expect(screen.getByAltText("a cute cat, soft light")).toHaveAttribute("src", "/api/attachments/p1");
    expect(screen.getAllByRole("link", { name: "Download" })[0]).toHaveAttribute("download", "image-7.png");
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const viewer = screen.getByRole("dialog", { name: "Picture" });
    expect(viewer).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Describe edits" }), { target: { value: "make it black" } });
    fireEvent.click(screen.getByRole("button", { name: "Make the change" }));
    expect(onEdit).toHaveBeenCalledWith("p1", "make it black");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the viewer on a click and closes it with Esc; no Edit without the picture maker", () => {
    render(<PictureAnswer m={answer} />);
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open the picture" }));
    expect(screen.getByRole("dialog", { name: "Picture" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Describe edits" })).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
