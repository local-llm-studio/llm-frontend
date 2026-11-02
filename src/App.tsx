import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useChatList, useChatPanel, useSettings } from "@/api/settings";
import { ApprovalDialog } from "@/components/agent/ApprovalDialog";
import { ChatSettingsPanel } from "@/components/chat/ChatSettingsPanel";
import { ChatDialogs } from "@/components/dialogs/ChatDialogs";
import { SetupWizard } from "@/components/dialogs/SetupWizard";
import { VoiceBubble } from "@/components/voice/VoiceBubble";
import { WakeListener } from "@/components/voice/WakeListener";
import { TrainingNotifier } from "@/components/myai/TrainingNotifier";
import { ChatList } from "@/components/shell/ChatList";
import { Header } from "@/components/shell/Header";
import { useHistoryNav, useModeShortcuts, useRememberMode } from "@/components/shell/modeHooks";
import { Rail } from "@/components/shell/Rail";
import { StatusBar } from "@/components/shell/StatusBar";
import { cn } from "@/lib/utils";
import { ChatPage } from "@/pages/ChatPage";
import { ComparePage } from "@/pages/ComparePage";
import { EvalPage } from "@/pages/EvalPage";
import { KnowledgePage } from "@/pages/KnowledgePage";
import { MemoryPage } from "@/pages/MemoryPage";
import { PinnedPage } from "@/pages/PinnedPage";
import { ModelsPage } from "@/pages/ModelsPage";
import { MyAIPage } from "@/pages/MyAIPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { LookPage } from "@/pages/LookPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { VideoPage } from "@/pages/VideoPage";
import { ReviewPage } from "@/pages/ReviewPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { BoardPage } from "@/pages/BoardPage";
import { StatsPage } from "@/pages/StatsPage";
import { DataPage } from "@/pages/DataPage";
import { CustomizePage } from "@/pages/CustomizePage";
import { TasksPage } from "@/pages/TasksPage";
import { VoicesPage } from "@/pages/VoicesPage";
import { activeChatId, type Page, useUi } from "@/stores/ui";
import { applyTheme } from "@/theme";

// Header (mode switcher, Settings) on top; then labelled icon rail | chat list | main area |
// per-chat panel; status bar below.
// The chat list and panel only show on the Chat page; below 900px they are hidden.
/** Narrow windows and phones: the chat list slides in over the page, from the header's
 * menu button; choosing a chat, the backdrop or Esc closes it. */
const COLUMNS: Record<string, string> = {
  // the chat list's width is dragged at its edge (--list-w, see ListResizer)
  "list-panel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_var(--list-w)_1fr_284px]",
  "list-nopanel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_var(--list-w)_1fr]",
  "nolist-panel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_1fr_284px]",
  "nolist-nopanel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_1fr]",
};

const LIST_WIDTH = { min: 220, max: 520, start: 272 };
const LIST_WIDTH_KEY = "chatListWidth"; // this browser's choice (a convenience, not a setting)

/** The chat list's width: dragged by the user, kept in this browser. */
function useListWidth() {
  const [width, setWidth] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(LIST_WIDTH_KEY));
      return saved >= LIST_WIDTH.min && saved <= LIST_WIDTH.max ? saved : LIST_WIDTH.start;
    } catch {
      return LIST_WIDTH.start;
    }
  });
  const set = (next: number) => {
    const w = Math.round(Math.min(LIST_WIDTH.max, Math.max(LIST_WIDTH.min, next)));
    setWidth(w);
    try {
      localStorage.setItem(LIST_WIDTH_KEY, String(w));
    } catch {
      // not kept: back to the start width next time
    }
  };
  return [width, set] as const;
}

/** The chat list's right edge: drag to resize (or Left/Right keys), double-click for the start width. */
function ListResizer({ width, onWidth }: { width: number; onWidth: (w: number) => void }) {
  const { t } = useTranslation();
  const start = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const x0 = e.clientX;
    const w0 = width;
    const move = (ev: PointerEvent) => onWidth(w0 + ev.clientX - x0);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
    };
    document.body.style.cursor = "col-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t("chatList.resize")}
      aria-valuenow={width}
      aria-valuemin={LIST_WIDTH.min}
      aria-valuemax={LIST_WIDTH.max}
      tabIndex={0}
      title={t("chatList.resize")}
      className="absolute top-0 -right-1 z-20 h-full w-2 cursor-col-resize hover:bg-acc/40 focus-visible:bg-acc/40"
      onPointerDown={start}
      onDoubleClick={() => onWidth(LIST_WIDTH.start)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          onWidth(width + (e.key === "ArrowRight" ? 16 : -16));
        }
      }}
    />
  );
}

/** Phones and narrow windows: the chat's settings panel slides in from the right. */
function PanelDrawer() {
  const { t } = useTranslation();
  const { panelDrawer, setPanelDrawer } = useUi();
  useEffect(() => {
    if (!panelDrawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panelDrawer, setPanelDrawer]);
  if (!panelDrawer) return null;
  return (
    <div className="fixed inset-0 z-40 min-[900px]:hidden" role="dialog" aria-label={t("panel.label")}>
      <button type="button" aria-label={t("common.close")} className="absolute inset-0 bg-black/40" onClick={() => setPanelDrawer(false)} />
      <div className="absolute inset-y-0 right-0 grid w-[min(340px,92vw)] grid-rows-[minmax(0,1fr)] shadow-2xl">
        <ChatSettingsPanel />
        <button
          type="button"
          aria-label={t("common.close")}
          title={t("common.close")}
          className="absolute top-2 right-2 grid size-8 place-items-center rounded text-mute hover:bg-acc-soft"
          onClick={() => setPanelDrawer(false)}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

function MenuDrawer({ withList }: { withList: boolean }) {
  const { t } = useTranslation();
  const { listOpen, setListOpen } = useUi();
  useEffect(() => {
    if (!listOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setListOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [listOpen, setListOpen]);
  if (!listOpen) return null;
  return (
    <div className="fixed inset-0 z-40 min-[900px]:hidden" role="dialog" aria-label={t("header.menu")}>
      <button type="button" aria-label={t("common.close")} className="absolute inset-0 bg-black/40" onClick={() => setListOpen(false)} />
      <div className="absolute inset-y-0 left-0 flex max-w-[92vw] bg-panel shadow-2xl">
        <Rail onNavigate={() => setListOpen(false)} />
        {withList && (
          <div className="flex w-[min(272px,calc(92vw-76px))] min-w-0 flex-col">
            <ChatList />
          </div>
        )}
      </div>
    </div>
  );
}

export function App() {
  const { i18n } = useTranslation();
  const page = useUi((s) => s.page);
  const settings = useSettings().data?.values;
  const language = settings?.["ui.language"];
  const theme = settings?.["ui.theme"] ?? "system";

  useEffect(() => {
    if (language && language !== i18n.language) void i18n.changeLanguage(language);
  }, [language, i18n]);

  useEffect(() => applyTheme(theme), [theme]);
  useRememberMode();
  useModeShortcuts();
  useHistoryNav();

  const isChat = page === "chat";
  // a chat is on screen: the Chats page, or a chat open inside a project
  const chatShown = useUi((s) => activeChatId(s) !== null && (s.page === "chat" || s.page === "projects"));
  const withPanelPage = isChat || chatShown;
  const [lookKept, setLookKept] = useState(false);
  if (page === "look" && !lookKept) setLookKept(true);
  // the chat list is beside the chat only (Projects is a page of its own)
  const withListPage = isChat;
  const [panelOpen] = useChatPanel();
  const [listShown] = useChatList();
  const withList = withListPage && listShown;
  const [listWidth, setListWidth] = useListWidth();
  return (
    <div
      style={{ "--list-w": `${listWidth}px` } as React.CSSProperties}
      className={cn(
        // minmax(0,1fr) keeps the content row from growing past the window and hiding the status bar
        "grid h-dvh grid-rows-[40px_minmax(0,1fr)_30px] overflow-hidden",
        // narrow windows and phones: the page alone; the icons and the chat list open from the menu
        // wide windows: icons, the chat list (unless hidden), the page, the chat's settings panel
        COLUMNS[`${withList ? "list" : "nolist"}-${withPanelPage && panelOpen ? "panel" : "nopanel"}`],
      )}
    >
      <Header />
      <div className="hidden min-h-0 min-[900px]:contents">
        <Rail />
      </div>
      {withList && (
        <div className="relative hidden min-h-0 min-[900px]:grid">
          <ChatList />
          <ListResizer width={listWidth} onWidth={setListWidth} />
        </div>
      )}
      <main className="flex min-h-0 min-w-0 bg-bg">
        {isChat ? <ChatPage /> : page !== "look" && <OtherPage page={page} />}
        {/* kept once opened: its camera, screen share, talk and chat go on while other pages are open */}
        {lookKept && <LookPage active={page === "look"} />}
      </main>
      <MenuDrawer withList={withListPage} />
      {withPanelPage && <PanelDrawer />}
      {withPanelPage && panelOpen && (
        <div className="hidden min-h-0 min-[900px]:contents">
          <ChatSettingsPanel />
        </div>
      )}
      <StatusBar />
      <ChatDialogs />
      <ApprovalDialog />
      <SetupWizard />
      <WakeListener />
      <TrainingNotifier />
      <VoiceBubble />
    </div>
  );
}

function OtherPage({ page }: { page: Page }) {
  if (page === "compare") return <ComparePage />;
  if (page === "models") return <ModelsPage />;
  if (page === "knowledge") return <KnowledgePage />;
  if (page === "review") return <ReviewPage />;
  if (page === "stats") return <StatsPage />;
  if (page === "board") return <BoardPage />;
  if (page === "memory") return <MemoryPage />;
  if (page === "pinned") return <PinnedPage />;
  if (page === "evals") return <EvalPage />;
  if (page === "overview") return <OverviewPage />;
  if (page === "myai") return <MyAIPage />;
  if (page === "data") return <DataPage />;
  if (page === "voices") return <VoicesPage />;
  if (page === "tasks") return <TasksPage />;
  if (page === "customize") return <CustomizePage />;
  if (page === "projects") return <ProjectsPage />;
  if (page === "video") return <VideoPage />;
  return <SettingsPage />;
}

