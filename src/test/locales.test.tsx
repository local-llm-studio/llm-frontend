// Renders the app in each UI language and checks that no raw translation key leaks into
// visible text or accessible attributes.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import i18n from "@/i18n";
import en from "@/locales/en.json";
import { useUi } from "@/stores/ui";
import { flatten } from "../../scripts/i18n-check.mjs";

const RAW_KEYS = new Set(Object.keys(flatten(en)).map((k) => k.replace(/_(one|other)$/, "")));

function settingsResponse(language: string) {
  return {
    values: {
      "ui.language": language,
      "ui.theme": "system",
      "providers.ollama.base_url": "http://localhost:11434",
      "providers.lmstudio.base_url": "http://localhost:1234",
      "storage.save_to_files": true,
      "chat.last_system_prompt": "",
      "chat.last_provider": "ollama",
      "chat.last_model": "",
      "voice.whisper_model": "small",
      "voice.idle_unload_minutes": 15,
      "voice.language": "auto",
      "voice.auto_send": false,
      "voice.read_aloud": false,
      "voice.mic_mode": "press",
      "backup.folder": "",
      "backup.schedule": "weekly",
      "backup.keep": 7,
      "backup.include_chat_logs": true,
      "backup.include_knowledge": false,
      "backup.include_attachments": true,
      "backup.last_scheduled": "",
    },
    data_dir: "C:\\data",
  };
}

function mockFetch(language: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const routes: Record<string, unknown> = {
        "/api/health": { ok: true, version: "0.1.0", port: 8765 },
        "/api/settings": settingsResponse(language),
        "/api/chats": [],
        "/api/data-location": {
          current: "C:/data",
          source: "default",
          pending: "E:/LocalLLMStudio",
          moved_from: null,
          drives: [{ drive: "E:\\", total_bytes: 2 ** 40, free_bytes: 2 ** 39 }],
        },
        "/api/voice/status": {
          whisper: { installed: false, size: "small", downloaded: false, loaded: false, device: null, fallback_reason: null, vram_used_mb: null },
          tts: { installed: false, downloaded: false, loaded: false, device: null },
          downloads: {
            whisper: { kind: "whisper", size: "small", state: "missing", total_bytes: null, done_bytes: 0, error_code: null },
            tts: { kind: "tts", size: null, state: "missing", total_bytes: null, done_bytes: 0, error_code: null },
          },
        },
        "/api/system": {
          cpu: { status: "ok", name: "Test CPU", cores: 8, threads: 16, usage_percent: 12 },
          ram: { status: "ok", total_bytes: 32 * 2 ** 30, used_bytes: 18 * 2 ** 30 },
          gpu: { status: "unavailable", reason: "NO_NVIDIA_GPU" },
          disks: [{ label: "data", path: "C:/data", status: "ok", drive: "C:", total_bytes: 2 ** 40, free_bytes: 2 ** 39 }],
          voice: { status: "unavailable", reason: "NOT_LOADED" },
        },
        "/api/backup": {
          folder: "C:/data/backups",
          backups: [
            {
              name: "local-llm-studio-backup-1-manual.zip",
              path: "C:/data/backups/local-llm-studio-backup-1-manual.zip",
              size_bytes: 2048,
              manifest: { format: "local-llm-studio-backup", app_version: "0.1.0", revision: "0006", created_at: "2026-10-08T03:00:00Z", reason: "scheduled", counts: { chats: 2 }, includes: [] },
            },
          ],
        },
        "/api/agent": {
          elevated: false,
          settings: {
            enabled: true,
            roots: ["E:\\AgentTest"],
            apps: [{ id: "a1", name: "Notepad", path: "C:\\Windows\\notepad.exe" }],
            policy: { T0: "ask", T1: "chat", T2: "ask" },
            max_steps: 8,
            run_command: false,
            web_fetch: false,
          },
          protected: ["C:\\Windows"],
          approval_seconds: 120,
          tools: [],
          extra: { installed: false, install_command: "pip install send2trash" },
        },
        "/api/providers": [
          {
            name: "ollama",
            base_url: "http://localhost:11434",
            reachable: false,
            capabilities: { can_list_loaded: true },
          },
        ],
      };
      const body = routes[url] ?? [];
      return new Response(JSON.stringify(body), { status: 200 });
    }),
  );
}

function leakedKeys(root: HTMLElement): string[] {
  const found: string[] = [];
  const texts = [root.textContent ?? ""];
  root.querySelectorAll("*").forEach((el) => {
    for (const attr of ["aria-label", "placeholder", "title"]) {
      const v = el.getAttribute(attr);
      if (v) texts.push(v);
    }
  });
  for (const key of RAW_KEYS) if (texts.some((t) => t.includes(key))) found.push(key);
  return found;
}

async function renderApp() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={qc}>
      <App />
    </QueryClientProvider>,
  );
  await screen.findByText((_, el) => el?.tagName === "FOOTER");
  return view;
}

describe.each(["en", "lo", "th"])("UI in %s", (lang) => {
  beforeEach(async () => {
    mockFetch(lang);
    await i18n.changeLanguage("en");
  });

  it.each(["chat", "settings"] as const)("shows no raw keys on the %s page", async (page) => {
    act(() => useUi.setState({ page }));
    const { container } = await renderApp();
    await vi.waitFor(() => expect(i18n.language).toBe(lang));
    if (page === "settings") await screen.findByRole("combobox", { name: i18n.t("settings.language") });
    expect(leakedKeys(container)).toEqual([]);
  });
});

describe("the chat list's width", () => {
  it("is dragged at its edge (here with the keys), kept, and reset by a double-click", async () => {
    mockFetch("en");
    await i18n.changeLanguage("en");
    localStorage.removeItem("chatListWidth");
    act(() => useUi.setState({ page: "chat" }));
    const { container } = await renderApp();
    const edge = await screen.findByRole("separator", { name: /Drag to resize the chat list/ });
    const root = container.firstElementChild as HTMLElement;
    expect(root.style.getPropertyValue("--list-w")).toBe("272px");
    fireEvent.keyDown(edge, { key: "ArrowRight" });
    expect(root.style.getPropertyValue("--list-w")).toBe("288px");
    expect(localStorage.getItem("chatListWidth")).toBe("288");
    for (let i = 0; i < 40; i++) fireEvent.keyDown(edge, { key: "ArrowRight" });
    expect(root.style.getPropertyValue("--list-w")).toBe("520px"); // the widest it goes
    fireEvent.doubleClick(edge);
    expect(root.style.getPropertyValue("--list-w")).toBe("272px");
  });
});

describe("draft translation badge", () => {
  it("marks Lao and Thai as drafts while their P1 keys are not reviewed", async () => {
    const { isDraftLanguage } = await import("@/lib/translationStatus");
    expect(isDraftLanguage("en")).toBe(false);
    expect(isDraftLanguage("lo")).toBe(true);
    expect(isDraftLanguage("th")).toBe(true);
  });
});
