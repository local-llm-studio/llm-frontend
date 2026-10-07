import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { MessageItem } from "@/components/chat/MessageItem";
import i18n from "@/i18n";

const base: Message = {
  id: "a1",
  chat_id: "c1",
  parent_id: "u1",
  role: "assistant",
  content: "",
  status: "complete",
  model: "llama3.2:1b",
  provider: "ollama",
  duration_ms: 3200,
  tokens_per_sec: 41,
  prompt_tokens: null,
  completion_tokens: null,
  rating: null,
  error_code: null,
  created_at: "2026-10-07T10:00:00Z",
};

function renderItem(m: Partial<Message>, busy = false) {
  const props = { onStop: vi.fn(), onRetry: vi.fn(), onChooseModel: vi.fn() };
  render(<MessageItem message={{ ...base, ...m }} providerUrl="http://localhost:11434" busy={busy} {...props} />);
  return props;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("MessageItem", () => {
  it("shows provider, model, duration and tokens/sec", () => {
    renderItem({ content: "Hello" });
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByText("Ollama")).toBeInTheDocument();
    expect(screen.getByText("3.2 s")).toBeInTheDocument();
    expect(screen.getByText("41 tok/s")).toBeInTheDocument();
  });

  it("explains an unreachable provider and offers Retry", () => {
    const p = renderItem({ status: "error", error_code: "PROVIDER_UNREACHABLE" });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cannot reach Ollama at http://localhost:11434. Check that Ollama is running",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(p.onRetry).toHaveBeenCalledWith("a1");
  });

  it("offers Choose model when the model is missing", () => {
    const p = renderItem({ status: "error", error_code: "MODEL_NOT_FOUND" });
    expect(screen.getByRole("alert")).toHaveTextContent("Model llama3.2:1b is not installed in Ollama");
    fireEvent.click(screen.getByRole("button", { name: "Choose model" }));
    expect(p.onChooseModel).toHaveBeenCalled();
  });

  it("marks interrupted replies and disables Retry while another reply streams", () => {
    renderItem({ status: "interrupted", content: "partial" }, true);
    expect(screen.getByRole("status")).toHaveTextContent("interrupted when the app closed");
    expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
  });

  it("shows Stop while streaming", () => {
    const p = renderItem({ status: "streaming", content: "Sure" });
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(p.onStop).toHaveBeenCalled();
  });
});

describe("MessageItem thinking state", () => {
  it("shows Thinking while a reasoning model has not answered yet", () => {
    render(
      <MessageItem
        message={{ ...base, status: "streaming", content: "" }}
        busy
        thinking
        onStop={vi.fn()}
        onRetry={vi.fn()}
        onChooseModel={vi.fn()}
      />,
    );
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
  });
});
