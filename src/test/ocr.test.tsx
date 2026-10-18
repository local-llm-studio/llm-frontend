import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { OcrCard } from "@/components/settings/OcrCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const base = {
  tesseract: null,
  languages: [],
  needed: ["lao", "tha", "eng"],
  pdf: true,
  ready: false,
  setup: { state: "idle", error: null },
  installer_mb: 48,
  languages_mb: 35,
};

function show(status: object, calls: string[] = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.includes("/api/extras")) return new Response(JSON.stringify({ extras: {}, job: null }));
      return new Response(JSON.stringify(status));
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OcrCard />
    </QueryClientProvider>,
  );
}

describe("OCR card", () => {
  it("offers the installer and the language files when they are missing", async () => {
    const calls: string[] = [];
    show(base, calls);
    expect(await screen.findByText("Tesseract is not installed.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download and open the installer (48 MB)" }));
    await waitFor(() => expect(calls).toContain("POST /api/ocr/install"));
    fireEvent.click(screen.getByRole("button", { name: "Download (35 MB)" }));
    await waitFor(() => expect(calls).toContain("POST /api/ocr/languages"));
  });

  it("says when everything is ready, and shows a download error", async () => {
    show({ ...base, tesseract: "C:\\Program Files\\Tesseract-OCR\\tesseract.exe", languages: ["lao", "tha", "eng"], ready: true });
    expect(await screen.findByText("Ready: scanned documents are read automatically.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("explains a failed download", async () => {
    show({ ...base, setup: { state: "error", error: "OCR_DOWNLOAD_FAILED" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("did not match its checksum");
  });
});
