import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import type { Message } from "@/api/types";
import { ContextMeter, contextUsage } from "@/components/chat/ContextMeter";
import i18n from "@/i18n";

const msg = (m: Partial<Message>): Message => ({
  id: Math.random().toString(),
  chat_id: "c",
  parent_id: null,
  role: "user",
  content: "",
  status: "complete",
  model: null,
  provider: null,
  duration_ms: null,
  tokens_per_sec: null,
  prompt_tokens: null,
  completion_tokens: null,
  rating: null,
  corrections_used: null,
  error_code: null,
  created_at: "2026-10-07T10:00:00Z",
  ...m,
});

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("context meter", () => {
  it("uses the provider's token counts when present", () => {
    const usage = contextUsage([msg({ content: "x".repeat(400) }), msg({ role: "assistant", prompt_tokens: 6900, completion_tokens: 100 })]);
    expect(usage).toEqual({ tokens: 7000, exact: true });
  });

  it("estimates from text when counts are missing", () => {
    expect(contextUsage([msg({ content: "x".repeat(400) })])).toEqual({ tokens: 100, exact: false });
  });

  it("warns when nearing the limit", () => {
    render(<ContextMeter messages={[msg({ role: "assistant", prompt_tokens: 6900, completion_tokens: 0 })]} limit={8192} />);
    expect(screen.getByText("6.9k / 8.2k")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Nearing the limit");
  });

  it("explains an unknown limit and marks estimates", () => {
    render(<ContextMeter messages={[msg({ content: "x".repeat(4000) })]} limit={null} />);
    expect(screen.getByText("≈1k")).toBeInTheDocument();
    expect(screen.getByText(/Limit not known/)).toBeInTheDocument();
  });
});
