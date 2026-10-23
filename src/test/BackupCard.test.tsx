import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BackupCard } from "@/components/settings/BackupCard";
import i18n from "@/i18n";

const manifest = {
  format: "local-llm-studio-backup",
  app_version: "0.1.0",
  revision: "0006",
  created_at: "2026-10-08T03:00:00Z",
  reason: "manual",
  counts: { chats: 12, messages: 340 },
  includes: ["chat_logs"],
};

function stub(restoreResult: unknown = { restored: manifest, before: {}, replaced: [] }) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ?? null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/settings")
        return json({
          values: {
            "backup.folder": "",
            "backup.schedule": "off",
            "backup.keep": 7,
            "backup.include_chat_logs": true,
            "backup.include_knowledge": false,
            "backup.include_attachments": true,
          },
          data_dir: "C:/data",
        });
      if (url === "/api/backup") return json({ folder: "C:/data/backups", backups: [] });
      if (url === "/api/backup/upload") return json({ name: "incoming-restore.zip", manifest });
      if (url === "/api/backup/restore") return json(restoreResult);
      return json({});
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Backup card", () => {
  it("shows a preview of an uploaded backup and restores only after confirming", async () => {
    const calls = stub();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <BackupCard />
      </QueryClientProvider>,
    );
    const file = new File(["PK"], "backup.zip", { type: "application/zip" });
    fireEvent.change(await screen.findByLabelText("Restore from a file…"), { target: { files: [file] } });
    expect(await screen.findByText("12 chats")).toBeInTheDocument();
    expect(screen.getByText("340 messages")).toBeInTheDocument();
    expect(screen.getByText(/A backup of it is made first/)).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/api/backup/restore")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    const r = calls.find((c) => c.url === "/api/backup/restore")!;
    expect(JSON.parse(String(r.body))).toEqual({ name: "incoming-restore.zip" });
  });

  it("after moving to another PC it says where each AI went and which paths to fix", async () => {
    stub({
      restored: manifest,
      before: {},
      replaced: ["voices"],
      ais: [{ id: "a1", name: "Eco", from: "E:/Models/my-ai/eco-1", to: "D:/LM Studio/models/my-ai/eco-1", moved_aside: null }],
      missing_paths: [{ key: "backup.folder", path: "F:/Backups" }],
    });
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BackupCard />
      </QueryClientProvider>,
    );
    fireEvent.change(await screen.findByLabelText("Restore from a file…"), { target: { files: [new File(["PK"], "b.zip")] } });
    fireEvent.click(await screen.findByRole("button", { name: "Restore" }));
    expect(await screen.findByText("Eco is now in D:/LM Studio/models/my-ai/eco-1")).toBeInTheDocument();
    expect(screen.getByText("backup.folder: F:/Backups")).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload the app" }));
    expect(reload).toHaveBeenCalled();
  });
});
