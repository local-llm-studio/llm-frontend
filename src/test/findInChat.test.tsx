import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { FindInChat, findMatches } from "@/components/chat/FindInChat";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

const messages = [
  { id: "a", content: "ລາຄາ 100 ກີບ" },
  { id: "b", content: "Hello there" },
  { id: "c", content: "ລາຄາແພງ" },
];

describe("find in this chat", () => {
  it("finds the messages holding the words and goes from one to the next", () => {
    expect(findMatches(messages, " ລາຄາ ")).toEqual(["a", "c"]);
    expect(findMatches(messages, "HELLO")).toEqual(["b"]);
    for (const m of messages) {
      const el = document.createElement("div");
      el.id = `msg-${m.id}`;
      document.body.appendChild(el);
    }
    const onClose = vi.fn();
    render(<FindInChat messages={messages} onClose={onClose} />);
    const box = screen.getByRole("searchbox", { name: "Find in this chat" });
    fireEvent.change(box, { target: { value: "ລາຄາ" } });
    expect(screen.getByRole("status")).toHaveTextContent("1/2");
    expect(document.getElementById("msg-a")).toHaveClass("ring-2");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(screen.getByRole("status")).toHaveTextContent("2/2");
    expect(document.getElementById("msg-c")).toHaveClass("ring-2");
    expect(document.getElementById("msg-a")).not.toHaveClass("ring-2");
    fireEvent.change(box, { target: { value: "nothing" } });
    expect(screen.getByRole("status")).toHaveTextContent("Not found");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
