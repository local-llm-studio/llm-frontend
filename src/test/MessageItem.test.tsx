import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Message } from "@/api/types";
import { MessageItem } from "@/components/chat/MessageItem";
import i18n from "@/i18n";
import { formatMessageTime } from "@/lib/format";
import { quoteText, visibleMessages } from "@/pages/ChatPage";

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
  corrections_used: null,
  error_code: null,
  created_at: "2026-10-07T10:00:00Z",
};

function renderItem(m: Partial<Message>, opts: { busy?: boolean; thinking?: boolean } = {}) {
  const props = {
    onStop: vi.fn(),
    onRegenerate: vi.fn(),
    onEdit: vi.fn(),
    onSwitchVersion: vi.fn(),
    onChooseModel: vi.fn(),
    onRate: vi.fn(),
    onCorrect: vi.fn(() => Promise.resolve()),
    onBranch: vi.fn(),
  };
  const { container } = render(
    <MessageItem
      message={{ ...base, ...m }}
      providerUrl="http://localhost:11434"
      busy={!!opts.busy}
      thinking={opts.thinking}
      {...props}
    />,
  );
  return { ...props, container };
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

// less used actions and the answer's numbers are in the ⋯ menu (radix opens it on pointerdown)
const openMore = (i = 0) => fireEvent.pointerDown(screen.getAllByRole("button", { name: "More" })[i], { button: 0, ctrlKey: false });

describe("asking about a part of an answer", () => {
  it("quotes the selected text, each line", () => {
    expect(quoteText("  ລາຄາ 100 ກີບ\nຕໍ່ໜ່ວຍ ")).toBe("> ລາຄາ 100 ກີບ\n> ຕໍ່ໜ່ວຍ");
  });
});

describe("translating one message", () => {
  it("shows the translation under the answer, from the ⋯ menu", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ to: "lo", text: "ລາຄາ 100 ກີບ" }))));
    renderItem({ content: "ราคา 100 กีบ" });
    openMore();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Translate into Lao" }));
    const box = await screen.findByRole("region", { name: "In Lao (translated on this PC)" });
    expect(await within(box).findByText("ລາຄາ 100 ກີບ")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});

describe("pinning and answering with another model", () => {
  it("pins and unpins an answer", () => {
    const onPin = vi.fn();
    const { rerender } = render(<MessageItem message={{ ...base, content: "Paris" }} busy={false} onStop={vi.fn()} onRegenerate={vi.fn()} onEdit={vi.fn()} onSwitchVersion={vi.fn()} onChooseModel={vi.fn()} onPin={onPin} />);
    fireEvent.click(screen.getByRole("button", { name: "Pin to the top of the chat" }));
    expect(onPin).toHaveBeenCalledWith("a1", true);
    rerender(<MessageItem message={{ ...base, content: "Paris", pinned: true }} busy={false} onStop={vi.fn()} onRegenerate={vi.fn()} onEdit={vi.fn()} onSwitchVersion={vi.fn()} onChooseModel={vi.fn()} onPin={onPin} />);
    fireEvent.click(screen.getByRole("button", { name: "Unpin" }));
    expect(onPin).toHaveBeenLastCalledWith("a1", false);
  });

  it("lists the other installed models and answers again with the one picked", async () => {
    const answer = vi.fn();
    const models = [
      { provider: "ollama", model: "llama3.2:1b" }, // this answer's own model: not listed
      { provider: "lmstudio", model: "qwen3-4b" },
    ];
    render(<MessageItem message={{ ...base, content: "Paris" }} busy={false} onStop={vi.fn()} onRegenerate={vi.fn()} onEdit={vi.fn()} onSwitchVersion={vi.fn()} onChooseModel={vi.fn()} onAnswerWith={{ models, answer }} />);
    openMore();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Answer again with…" }));
    const items = await screen.findAllByRole("menuitem", { name: /qwen3-4b|llama3\.2/ });
    expect(items.map((x) => x.textContent)).toEqual(["qwen3-4bLM Studio"]);
    fireEvent.click(items[0]);
    expect(answer).toHaveBeenCalledWith("a1", "lmstudio", "qwen3-4b");
  });
});

describe("adding an answer to the AI's data", () => {
  it("in a chat with a My AI, puts the answer into its training data once", async () => {
    const add = vi.fn(() => Promise.resolve());
    render(
      <MessageItem
        message={{ ...base, content: "ລາຄາ 100 ກີບ" }}
        busy={false}
        onStop={vi.fn()}
        onRegenerate={vi.fn()}
        onEdit={vi.fn()}
        onSwitchVersion={vi.fn()}
        onChooseModel={vi.fn()}
        onRate={vi.fn()}
        onAddToAI={{ name: "Eco", add }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add this question and answer to Eco's training data" }));
    expect(add).toHaveBeenCalledWith(base.id);
    expect(await screen.findByRole("button", { name: "Added to Eco's training data" })).toBeDisabled();
  });
});

describe("assistant message", () => {
  it("shows provider, model, duration and tokens/sec", () => {
    renderItem({ content: "Hello" });
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByText("3.2 s")).toBeInTheDocument();
    // the other numbers wait behind the info button (its tooltip lists them)
    const info = screen.getByRole("button", { name: "Details" });
    expect(info).toHaveAttribute("title", "Ollama · 41 tok/s");
    expect(screen.queryByText("41 tok/s")).not.toBeInTheDocument();
    fireEvent.click(info);
    expect(screen.getByText("Ollama")).toBeInTheDocument();
    expect(screen.getByText("41 tok/s")).toBeInTheDocument();
  });

  it("shows when the answer was written: the time today, the date too on another day", () => {
    const { container } = renderItem({ content: "Hello" });
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", base.created_at);
    expect(time?.textContent).toBe(formatMessageTime(base.created_at, "en"));
    const at = new Date(2026, 9, 7, 14, 32);
    expect(formatMessageTime(at.toISOString(), "en", new Date(2026, 9, 7, 20, 0))).toBe("2:32 PM");
    expect(formatMessageTime(at.toISOString(), "en", new Date(2026, 9, 9, 9, 0))).toBe("Oct 7, 2026, 2:32 PM");
  });

  it("explains an unreachable provider and offers Retry", () => {
    const p = renderItem({ status: "error", error_code: "PROVIDER_UNREACHABLE" });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cannot reach Ollama at http://localhost:11434. Check that Ollama is running",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(p.onRegenerate).toHaveBeenCalledWith("a1");
  });

  it("offers Choose model when the model is missing", () => {
    const p = renderItem({ status: "error", error_code: "MODEL_NOT_FOUND" });
    expect(screen.getByRole("alert")).toHaveTextContent("Model llama3.2:1b is not installed in Ollama");
    fireEvent.click(screen.getByRole("button", { name: "Choose model" }));
    expect(p.onChooseModel).toHaveBeenCalled();
  });

  it("marks interrupted replies and disables Retry while another reply streams", () => {
    renderItem({ status: "interrupted", content: "partial" }, { busy: true });
    expect(screen.getByRole("status")).toHaveTextContent("interrupted when the app closed");
    expect(screen.getByRole("button", { name: "Retry" })).toBeDisabled();
  });

  it("shows Stop while streaming and Thinking before the first words", () => {
    const p = renderItem({ status: "streaming", content: "" }, { busy: true, thinking: true });
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(p.onStop).toHaveBeenCalled();
  });

  it("previews the last lines of the thinking while the model thinks; the arrow opens it all", async () => {
    const { container } = renderItem({ status: "streaming", content: "", reasoning: "Let me check the dates" }, { busy: true, thinking: true });
    // folded, with only its last lines previewed
    const box = container.querySelector("details")!;
    expect(box.open).toBe(false);
    expect(screen.getByTestId("thinking-preview")).toHaveTextContent("Let me check the dates");
    expect(screen.getByTestId("thinking-preview")).toHaveClass("max-h-[4.5em]");
    // the arrow opens the whole text, and the preview gives way to it
    fireEvent.click(screen.getByText("Thinking…", { selector: "details span" }));
    expect(box.open).toBe(true);
    expect(box).toHaveTextContent("not sent back to the model");
    await waitFor(() => expect(screen.queryByTestId("thinking-preview")).toBeNull());
  });

  it("folds saved thinking under 'Thought for' and never renders its HTML", () => {
    const { container } = renderItem({ content: "Answer", reasoning: "**step** <img src=x onerror=alert(1)>", reasoning_ms: 20990 });
    const box = container.querySelector("details")!;
    expect(box.open).toBe(false);
    expect(screen.getByText("Thought for 21 s")).toBeInTheDocument();
    expect(box.querySelector("img")).toBeNull();
    expect(box.querySelector("strong")).toHaveTextContent("step");
  });

  it("shows the model above the answer and the action icons, named, only on hover or focus", () => {
    const p = renderItem({ content: "Answer" });
    expect(screen.getByText("llama3.2:1b")).toBeInTheDocument();
    const good = screen.getByRole("button", { name: "Good answer" });
    expect(good.closest(".group-hover\\:opacity-100")).toHaveClass("opacity-0");
    fireEvent.click(good);
    expect(p.onRate).toHaveBeenCalledWith("a1", 1);
    expect(screen.getByRole("button", { name: "Copy as Markdown" })).toHaveAttribute("title", "Copy as Markdown");
  });

  it("offers Answer again on a finished answer, not while another reply streams", () => {
    const p = renderItem({ content: "Answer" });
    fireEvent.click(screen.getByRole("button", { name: "Answer again" }));
    expect(p.onRegenerate).toHaveBeenCalledWith("a1");
  });

  it("disables Answer again while a reply streams", () => {
    renderItem({ content: "Answer" }, { busy: true });
    expect(screen.getByRole("button", { name: "Answer again" })).toBeDisabled();
  });

  it("shows the wait before the first token and the prompt size, with what they mean", () => {
    renderItem({ content: "Answer", first_token_ms: 16200, prompt_tokens: 1816 });
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText("first token 16.2 s")).toHaveAttribute("title", expect.stringContaining("loading the model"));
    expect(screen.getByText("1,816 prompt tokens")).toBeInTheDocument();
  });

  it("shows what the prompt was made of on a click, and when reference text was cut", () => {
    renderItem({
      content: "Answer",
      prompt_tokens: 1000,
      load_ms: 4200,
      prompt_parts: { parts: { system: 100, conversation: 300, web: 600, style: 0 }, trimmed: true, context: 8192 },
    });
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(screen.getByText("model load 4.2 s")).toBeInTheDocument();
    expect(screen.getByText("Shortened to fit")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "1,000 prompt tokens" }));
    const rows = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["Web pages≈600 tokens", "Conversation≈300 tokens", "Instructions≈100 tokens"]);
    expect(screen.getByText(/Context: 8,192 tokens/)).toBeInTheDocument();
  });

  it("shows why a picture failed, and never a bare {{reasonText}}", () => {
    renderItem({ status: "error", error_code: "IMAGE_FAILED", error_params: { reason: "image_program", detail: "out of memory" } });
    expect(screen.getByText("The picture could not be made. The program stopped: out of memory")).toBeInTheDocument();
    renderItem({ id: "a3", status: "error", error_code: "IMAGE_FAILED" });
    expect(screen.queryByText(/reasonText/)).toBeNull();
  });

  it("counts the seconds while the model thinks", () => {
    vi.useFakeTimers();
    try {
      render(
        <MessageItem
          message={{ ...base, status: "streaming", content: "", reasoning: "hmm" }}
          busy
          thinking
          thinkingSince={Date.now() - 5000}
          onStop={vi.fn()}
          onRegenerate={vi.fn()}
          onEdit={vi.fn()}
          onSwitchVersion={vi.fn()}
          onChooseModel={vi.fn()}
        />,
      );
      expect(screen.getByText("Thinking… 5 s")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(2000));
      expect(screen.getByText("Thinking… 7 s")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers Continue only on a stopped answer, and only when the provider can", () => {
    const onContinue = vi.fn();
    const { unmount } = render(
      <MessageItem
        message={{ ...base, status: "stopped", content: "1, 2," }}
        busy={false}
        onStop={vi.fn()}
        onRegenerate={vi.fn()}
        onEdit={vi.fn()}
        onSwitchVersion={vi.fn()}
        onChooseModel={vi.fn()}
        onContinue={onContinue}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue this answer" }));
    expect(onContinue).toHaveBeenCalledWith("a1");
    unmount();
    renderItem({ status: "stopped", content: "1, 2," }); // no onContinue: the provider cannot
    expect(screen.queryByRole("button", { name: "Continue this answer" })).toBeNull();
  });

  it("shows no thinking box for a reply without thinking", () => {
    const { container } = renderItem({ content: "Answer" });
    expect(container.querySelector("details")).toBeNull();
  });

  it("renders Markdown and code, never raw HTML or remote images", () => {
    const md = [
      "**bold** <script>alert(1)</script> <img src=x onerror=alert(2)>",
      "",
      "![tracker](http://example.com/pixel.png)",
      "",
      "```python",
      "print('hi')",
      "```",
    ].join("\n");
    const { container } = renderItem({ content: md });
    expect(container.querySelector("strong")).toHaveTextContent("bold");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("link", { name: "tracker" })).toHaveAttribute("href", "http://example.com/pixel.png");
    expect(container.querySelector("pre code")).toHaveTextContent("print('hi')");
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument(); // code block copy
  });

  it("switches between versions", () => {
    const p = renderItem({ content: "v2", version: { index: 2, count: 3, ids: ["x", "a1", "z"] } });
    expect(screen.getByText("2/3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous version" }));
    expect(p.onSwitchVersion).toHaveBeenCalledWith("x");
    fireEvent.click(screen.getByRole("button", { name: "Next version" }));
    expect(p.onSwitchVersion).toHaveBeenCalledWith("z");
  });

  it("shows every version side by side and puts the one picked in the chat", async () => {
    const versions = [
      { ...base, id: "x", content: "first answer", model: "llama3.2:1b" },
      { ...base, id: "a1", content: "v2", model: "qwen3-4b", provider: "lmstudio" },
    ];
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(versions))));
    const p = renderItem({ content: "v2", version: { index: 2, count: 2, ids: ["x", "a1"] } });
    fireEvent.click(screen.getByRole("button", { name: "See the versions side by side" }));
    const dialog = await screen.findByRole("dialog", { name: "2 versions of this answer" });
    expect(await within(dialog).findByText("first answer")).toBeInTheDocument();
    expect(within(dialog).getByText("qwen3-4b")).toBeInTheDocument();
    expect(within(dialog).getByText("Shown in the chat")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Show this one" }));
    expect(p.onSwitchVersion).toHaveBeenCalledWith("x");
    vi.unstubAllGlobals();
  });

  it("has no Regenerate button under a finished answer (Retry stays for failed ones)", () => {
    renderItem({ content: "answer" });
    expect(screen.queryByRole("button", { name: "Regenerate" })).toBeNull();
  });
});

describe("rating and correcting", () => {
  it("rates good", () => {
    const p = renderItem({ content: "answer" });
    fireEvent.click(screen.getByRole("button", { name: "Good answer" }));
    expect(p.onRate).toHaveBeenCalledWith("a1", 1);
  });

  it("clears a rating when its button is clicked again", () => {
    const p = renderItem({ content: "answer", rating: -1 });
    const bad = screen.getByRole("button", { name: "Bad answer" });
    expect(bad).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(bad);
    expect(p.onRate).toHaveBeenCalledWith("a1", null);
  });

  it("saves a corrected answer with its kind and note", async () => {
    const p = renderItem({ content: "Paris" });
    openMore();
    fireEvent.click(screen.getByRole("menuitem", { name: "Correct the answer" }));
    const answer = screen.getByRole("textbox", { name: "Correct answer" });
    expect(answer).toHaveValue("Paris");
    fireEvent.change(answer, { target: { value: "Vientiane" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Problem" }), { target: { value: "wrong_translation" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Note (optional)" }), { target: { value: "capital" } });
    fireEvent.click(screen.getByRole("button", { name: "Save correction" }));
    expect(p.onCorrect).toHaveBeenCalledWith("a1", {
      corrected_answer: "Vientiane",
      kind: "wrong_translation",
      note: "capital",
    });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "Correct answer" })).toBeNull());
  });

  it("edits an existing correction and shows how many corrections were used", () => {
    renderItem({
      content: "Paris",
      corrections_used: 2,
      correction: { id: "c1", corrected_answer: "Vientiane", kind: "other", note: "", enabled: true },
    });
    expect(screen.getByText("Corrected")).toBeInTheDocument();
    expect(screen.getByText("Used 2 corrections")).toBeInTheDocument();
    openMore();
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit correction" }));
    expect(screen.getByRole("textbox", { name: "Correct answer" })).toHaveValue("Vientiane");
  });

  it("does not offer rating on a failed or streaming reply", () => {
    renderItem({ status: "error", error_code: "PROVIDER_UNREACHABLE" });
    expect(screen.queryByRole("button", { name: "Good answer" })).toBeNull();
  });
});

describe("sources", () => {
  it("lists the document parts given to the model", () => {
    renderItem({
      content: "In October [1].",
      sources: {
        items: [{ n: 1, document_id: "d", name: "farm.pdf", part: 3, text: "Harvest in October.", score: 0.8 }],
        error: null,
      },
    });
    fireEvent.click(screen.getByText("1 source"));
    expect(screen.getByText("[1] farm.pdf")).toBeInTheDocument();
    expect(screen.getByText("Harvest in October.")).toBeInTheDocument();
  });

  it("lists web pages as links, with the search text and why a search failed", () => {
    renderItem({
      content: "See [1].",
      sources: {
        items: [
          { n: 1, kind: "web", url: "https://vet.example.la/", document_id: "https://vet.example.la/", name: "Cat clinic", part: 0, text: "We spay cats.", score: 0 },
        ],
        error: null,
        web_query: "cat clinic Vientiane",
      },
    });
    fireEvent.click(screen.getByText("1 source"));
    expect(screen.getByRole("link", { name: "[1] Cat clinic" })).toHaveAttribute("href", "https://vet.example.la/");
    expect(screen.getByRole("link", { name: "[1] Cat clinic" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByText("Searched the web for: cat clinic Vientiane")).toBeInTheDocument();
  });

  it("[n] in the answer opens that source; numbers without a source stay text", () => {
    const { container } = renderItem({
      content: "Clinic [1], also [5]. Code: `[1]`",
      sources: {
        items: [{ n: 1, kind: "web", url: "https://vet.example.la/", document_id: "u", name: "Vet", part: 0, text: "x", score: 0 }],
        error: null,
      },
    });
    const cite = screen.getByRole("button", { name: "Source 1" });
    expect(screen.queryByRole("button", { name: "Source 5" })).toBeNull();
    expect(container.textContent).toContain("[5]");
    expect(container.querySelector("code")?.textContent).toBe("[1]"); // code is left alone
    const details = container.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    fireEvent.click(cite);
    expect(details.open).toBe(true);
    expect(document.activeElement?.id).toBe("src-a1-1");
  });

  it("shows nothing when no part of the documents was used", () => {
    const { container } = renderItem({ content: "x", sources: { items: [], error: "EMBED_MODEL_NOT_SET", web_error: null } as never });
    expect(container.querySelector("details")).toBeNull();
    expect(screen.queryByText("No document parts were used")).toBeNull();
  });

  it("says when the web search failed", () => {
    renderItem({ content: "x", sources: { items: [], error: null, web_error: "WEB_SEARCH_FAILED" } });
    expect(screen.getByText(/The web search did not work/)).toBeInTheDocument();
  });

  it("says when a project's files were read in full", () => {
    renderItem({
      content: "May [1].",
      sources: { items: [{ n: 1, document_id: "d", name: "farm.txt", part: 0, text: "Plant in May.", score: 1 }], error: null, whole: true },
    });
    expect(screen.getByText(/read them in full/)).toBeInTheDocument();
    expect(screen.getByText(/whole file/)).toBeInTheDocument();
  });

});

describe("branch", () => {
  it("branches from an answer and from a question", () => {
    const p = renderItem({ content: "answer" });
    openMore();
    fireEvent.click(screen.getByRole("menuitem", { name: "Branch" }));
    expect(p.onBranch).toHaveBeenCalledWith("a1");
    const q = renderItem({ id: "u9", role: "user", content: "question" });
    fireEvent.click(screen.getByRole("button", { name: "Branch" })); // a question keeps its button
    expect(q.onBranch).toHaveBeenCalledWith("u9");
  });

  it("does not branch from a failed reply or while a reply streams", () => {
    renderItem({ status: "error", error_code: "PROVIDER_UNREACHABLE" });
    openMore();
    expect(screen.queryByRole("menuitem", { name: "Branch" })).toBeNull();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    renderItem({ id: "a2", content: "x" }, { busy: true });
    openMore(1);
    expect(screen.getByRole("menuitem", { name: "Branch" })).toHaveAttribute("data-disabled");
  });
});

describe("user message", () => {
  it("edits and resends", () => {
    const p = renderItem({ id: "u2", role: "user", content: "old question" });
    fireEvent.click(screen.getByRole("button", { name: "Edit and resend" }));
    const box = screen.getByRole("textbox", { name: "Edit message" });
    fireEvent.change(box, { target: { value: "new question" } });
    fireEvent.click(screen.getByRole("button", { name: "Save and send" }));
    expect(p.onEdit).toHaveBeenCalledWith("u2", "new question");
  });
});

describe("visibleMessages", () => {
  const u1 = { ...base, id: "u1", role: "user" as const, parent_id: null };
  const a1 = { ...base, id: "a1", parent_id: "u1" };
  const u2 = { ...base, id: "u2", role: "user" as const, parent_id: "a1" };
  const a2 = { ...base, id: "a2", parent_id: "u2" };

  it("appends a new exchange", () => {
    const nu = { ...u2, id: "u3", parent_id: "a2" };
    const na = { ...a2, id: "a3", parent_id: "u3" };
    expect(visibleMessages([u1, a1, u2, a2], nu, na).map((m) => m.id)).toEqual(["u1", "a1", "u2", "a2", "u3", "a3"]);
  });

  it("replaces the tail for an edited question", () => {
    const edited = { ...u2, id: "u2b" };
    const reply = { ...a2, id: "a2b", parent_id: "u2b" };
    expect(visibleMessages([u1, a1, u2, a2], edited, reply).map((m) => m.id)).toEqual(["u1", "a1", "u2b", "a2b"]);
  });

  it("replaces the answer when regenerating", () => {
    const again = { ...a2, id: "a2c" };
    expect(visibleMessages([u1, a1, u2, a2], u2, again).map((m) => m.id)).toEqual(["u1", "a1", "u2", "a2c"]);
  });
});

describe("live Markdown", () => {
  it("draws Markdown while streaming, without the <remember> part", async () => {
    renderItem({ status: "streaming", content: "**bold** text <remember>a fact" }, { busy: true });
    const strong = await screen.findByText("bold");
    expect(strong.tagName).toBe("STRONG");
    expect(screen.queryByText(/a fact/)).toBeNull();
  });
});

describe("an answer of a project's chat as a note", () => {
  it("is saved in the project, or sent to a linked one, from the ⋯ menu", async () => {
    const save = vi.fn(() => Promise.resolve());
    render(
      <MessageItem
        message={{ ...base, content: "Plant rice in June." }}
        busy={false}
        onStop={vi.fn()}
        onRegenerate={vi.fn()}
        onEdit={vi.fn()}
        onSwitchVersion={vi.fn()}
        onChooseModel={vi.fn()}
        onRate={vi.fn()}
        notes={{ own: { id: "f1", name: "Farm" }, linked: [{ id: "f2", name: "Shop", icon: "🏠" }], save }}
      />,
    );
    openMore();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Save as a note" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(base.id, "f1"));
    openMore();
    fireEvent.pointerMove(await screen.findByRole("menuitem", { name: "Send to a linked project" }));
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Send to a linked project" }), { key: "ArrowRight" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "🏠 Shop" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith(base.id, "f2"));
  });
});
