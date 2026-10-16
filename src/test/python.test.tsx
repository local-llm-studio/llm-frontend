import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PythonRun } from "@/components/chat/PythonRun";
import i18n from "@/i18n";
import { PYTHON_SRC, resetPythonSandbox, runPython } from "@/lib/pythonSandbox";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  resetPythonSandbox();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const frame = () => document.querySelector(`iframe[src="${PYTHON_SRC}"]`) as HTMLIFrameElement;
const fromFrame = (data: unknown) =>
  window.dispatchEvent(new MessageEvent("message", { data, source: frame().contentWindow }));

describe("Python sandbox (Phase 11 item 85)", () => {
  it("runs code in a hidden sandboxed frame, after its ready signal", async () => {
    const result = runPython("print(1)", [{ name: "a.csv", data: new ArrayBuffer(2) }]);
    await waitFor(() => expect(frame()).not.toBeNull());
    expect(frame().getAttribute("sandbox")).toBe("allow-scripts");
    const post = vi.spyOn(frame().contentWindow as Window, "postMessage");
    fromFrame({ type: "sandbox-ready" });
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [msg, target] = post.mock.calls[0];
    expect(target).toBe("*");
    expect(msg).toMatchObject({ type: "run", code: "print(1)", files: [{ name: "a.csv" }] });
    // a message from any other window is ignored
    window.dispatchEvent(new MessageEvent("message", { data: { type: "result", id: 1, stdout: "fake" }, source: window }));
    fromFrame({ type: "result", id: (msg as { id: number }).id, stdout: "1\n", stderr: "", images: [], error: "" });
    expect(await result).toEqual({ stdout: "1\n", stderr: "", images: [], error: "" });
  });

  it("stops a run that takes too long", async () => {
    const result = runPython("while True: pass", [], undefined, 0.05);
    await waitFor(() => expect(frame()).not.toBeNull());
    const post = vi.spyOn(frame().contentWindow as Window, "postMessage");
    fromFrame({ type: "sandbox-ready" });
    expect((await result).error).toBe("TIMEOUT 0.05");
    expect(post).toHaveBeenCalledWith({ type: "stop" }, "*");
  });
});

describe("Run under a Python block", () => {
  function stub(installed: boolean) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        new Response(JSON.stringify(url === "/api/sandbox/python/status" ? { installed, version: "0.28.3", state: "idle", done: 0, total: 0, bytes: 0, error: null } : {})),
      ),
    );
  }
  const renderRun = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <PythonRun code={"print('hi')"} />
      </QueryClientProvider>,
    );

  it("asks to download Python first", async () => {
    stub(false);
    renderRun();
    expect(await screen.findByText("To run this code, download Python first.")).toBeInTheDocument();
  });

  it("shows the output and sends it to the message box", async () => {
    stub(true);
    renderRun();
    fireEvent.click(await screen.findByRole("button", { name: "Run" }));
    await waitFor(() => expect(frame()).not.toBeNull());
    const post = vi.spyOn(frame().contentWindow as Window, "postMessage");
    fromFrame({ type: "sandbox-ready" });
    await waitFor(() => expect(post).toHaveBeenCalled());
    const id = (post.mock.calls[0][0] as { id: number }).id;
    act(() => fromFrame({ type: "result", id, stdout: "hi\n", stderr: "", images: ["iVBOR"], error: "" }));
    expect(await screen.findByText("hi")).toBeInTheDocument();
    expect(screen.getByAltText("Figure 1")).toHaveAttribute("src", "data:image/png;base64,iVBOR");
    const inserted: string[] = [];
    window.addEventListener("composer-insert", (e) => inserted.push((e as CustomEvent<string>).detail));
    fireEvent.click(screen.getByRole("button", { name: "Send to chat" }));
    expect(inserted[0]).toBe("Output of the code:\n```\nhi\n```");
  });
});
