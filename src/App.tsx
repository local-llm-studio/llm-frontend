import { X } from "lucide-react";
import { useEffect } from "react";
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
import { type Page, useUi } from "@/stores/ui";
import { applyTheme } from "@/theme";

// Header (mode switcher, Settings) on top; then labelled icon rail | chat list | main area |
// per-chat panel; status bar below.
// The chat list and panel only show on the Chat page; below 900px they are hidden.
/** Narrow windows and phones: the chat list slides in over the page, from the header's
 * menu button; choosing a chat, the backdrop or Esc closes it. */
const COLUMNS: Record<string, string> = {
  "list-panel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_272px_1fr_284px]",
  "list-nopanel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_272px_1fr]",
  "nolist-panel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_1fr_284px]",
  "nolist-nopanel": "grid-cols-[1fr] min-[900px]:grid-cols-[76px_1fr]",
};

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
  // the chat list stays beside Projects too (its "Projects" row leads there)
  const withListPage = isChat || page === "projects";
  const [panelOpen] = useChatPanel();
  const [listShown] = useChatList();
  const withList = withListPage && listShown;
  return (
    <div
      className={cn(
        // minmax(0,1fr) keeps the content row from growing past the window and hiding the status bar
        "grid h-dvh grid-rows-[40px_minmax(0,1fr)_30px] overflow-hidden",
        // narrow windows and phones: the page alone; the icons and the chat list open from the menu
        // wide windows: icons, the chat list (unless hidden), the page, the chat's settings panel
        COLUMNS[`${withList ? "list" : "nolist"}-${isChat && panelOpen ? "panel" : "nopanel"}`],
      )}
    >
      <Header />
      <div className="hidden min-h-0 min-[900px]:contents">
        <Rail />
      </div>
      {withList && (
        <div className="hidden min-h-0 min-[900px]:contents">
          <ChatList />
        </div>
      )}
      <main className="flex min-h-0 min-w-0 bg-bg">{isChat ? <ChatPage /> : <OtherPage page={page} />}</main>
      <MenuDrawer withList={withListPage} />
      {isChat && <PanelDrawer />}
      {isChat && panelOpen && (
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
  if (page === "look") return <LookPage />;
  if (page === "video") return <VideoPage />;
  return <SettingsPage />;
}

