import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { PinnedMessages } from "@/components/chat/PinnedMessages";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

const msg = (id: string, content: string, pinned: boolean) => ({ id, content, pinned }) as Message;

describe("pinned messages", () => {
  it("lists only the pinned ones; a click goes to the message and ✕ unpins it", () => {
    const target = document.createElement("div");
    target.id = "msg-b";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const onUnpin = vi.fn();
    render(<PinnedMessages messages={[msg("a", "Hello", false), msg("b", "ລາຄາ   100\nກີບ", true)]} onUnpin={onUnpin} />);
    const strip = screen.getByRole("region", { name: "Pinned" });
    expect(strip).not.toHaveTextContent("Hello");
    fireEvent.click(screen.getByRole("button", { name: "ລາຄາ 100 ກີບ" }));
    expect(target.scrollIntoView).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Unpin" }));
    expect(onUnpin).toHaveBeenCalledWith("b");
  });

  it("shows nothing when no message is pinned", () => {
    const { container } = render(<PinnedMessages messages={[msg("a", "Hello", false)]} onUnpin={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
