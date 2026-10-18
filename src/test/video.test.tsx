import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { VideoPage } from "@/pages/VideoPage";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const setupBase = {
  libraries: false,
  model: false,
  state: "idle",
  error: null,
  log: [],
  model_bytes: 0,
  model_total: 34_210_000_000,
  model_name: "Wan 2.2 TI2V-5B",
  license: "Apache-2.0",
  libraries_gb: 4,
  machine: { verdict: "ok", reasons: [], gpu: "NVIDIA GeForce RTX 5070 Ti", vram_gb: 15.9, ram_gb: 31.8, disk_free_gb: 500, need: { vram_gb: 16, ram_gb: 32, disk_gb: 41 } },
};

function show(setup: object, videos: object[], calls: { url: string; method: string; body?: string }[] = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body as string | undefined });
      if (url === "/api/video/status" || url === "/api/video/setup") return new Response(JSON.stringify({ ...setup, state: method === "POST" ? "libraries" : (setup as { state: string }).state }));
      if (url === "/api/videos" && method === "POST") return new Response(JSON.stringify({ id: "v9" }));
      if (url === "/api/videos") return new Response(JSON.stringify(videos));
      return new Response("{}");
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VideoPage />
    </QueryClientProvider>,
  );
}

describe("Video page", () => {
  it("asks before downloading, saying how big it is", async () => {
    const calls: { url: string; method: string }[] = [];
    show(setupBase, [], calls);
    expect(await screen.findByText(/about 34.2 GB for the model/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download and set up" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/video/setup" && c.method === "POST")).toBe(true));
    expect(await screen.findByText("Installing the libraries…")).toBeInTheDocument();
  });

  it("checks this PC first and advises against the download when it cannot run the model", async () => {
    const calls: { url: string; method: string }[] = [];
    const laptop = { verdict: "no", reasons: ["low_vram", "tight_ram"], gpu: "NVIDIA GeForce GTX 1650 Ti", vram_gb: 4, ram_gb: 15.4, disk_free_gb: 569, need: { vram_gb: 16, ram_gb: 32, disk_gb: 41 } };
    show({ ...setupBase, machine: laptop }, [], calls);
    expect(await screen.findByText(/Graphics card: NVIDIA GeForce GTX 1650 Ti, 4 GB \(needs 16 GB\)/)).toBeInTheDocument();
    expect(screen.getByText(/Not recommended on this PC/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download and set up" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Download anyway…" }));
    fireEvent.click(screen.getByRole("button", { name: "Download and set up" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/video/setup" && c.method === "POST")).toBe(true));
  });

  it("makes a video and shows progress, the result and errors", async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    const videos = [
      { id: "v1", prompt: "a buffalo", model_prompt: null, picture: false, width: 1280, height: 704, seconds: 5, steps: 30, step: 12, seed: 7, status: "running", error_code: null, error_detail: null, duration_ms: null, created_at: "2026-10-19T10:00:00Z", has_file: false },
      { id: "v2", prompt: "a river", model_prompt: null, picture: true, width: 704, height: 1280, seconds: 2, steps: 20, step: 20, seed: 8, status: "done", error_code: null, error_detail: null, duration_ms: 90000, created_at: "2026-10-19T09:00:00Z", has_file: true },
      { id: "v3", prompt: "a dog", model_prompt: null, picture: false, width: 1280, height: 704, seconds: 5, steps: 30, step: 3, seed: 9, status: "failed", error_code: "VIDEO_FAILED", error_detail: "CUDA out of memory", duration_ms: 1000, created_at: "2026-10-19T08:00:00Z", has_file: false },
    ];
    show({ ...setupBase, libraries: true, model: true }, videos, calls);
    expect(await screen.findByText("Making… step 12 of 30")).toBeInTheDocument();
    expect(document.querySelector('video[src="/api/videos/v2/file"]')).not.toBeNull();
    expect(screen.getByRole("alert")).toHaveTextContent("CUDA out of memory");
    fireEvent.change(screen.getByRole("textbox", { name: "What should the video show?" }), { target: { value: "cows at sunset" } });
    fireEvent.click(screen.getByRole("button", { name: "Make video" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/videos" && c.method === "POST")).toBe(true));
    const sent = JSON.parse(calls.find((c) => c.url === "/api/videos" && c.method === "POST")!.body!);
    expect(sent).toEqual({ prompt: "cows at sunset", shape: "landscape", seconds: 5, quality: "standard" });
  });
});
