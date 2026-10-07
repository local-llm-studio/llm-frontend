import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Phase 1 step 1: layout only. Chats, search, import and export are wired up in later steps,
// so their buttons are disabled for now.
export function ChatList() {
  const { t } = useTranslation();
  return (
    <aside aria-label={t("chatList.label")} className="flex min-h-0 flex-col border-r border-line bg-panel">
      <div className="grid gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          <Button variant="primary" className="flex-1" disabled>
            {t("chatList.newChat")}
          </Button>
          <Button disabled>{t("chatList.import")}</Button>
          <Button disabled>{t("chatList.export")}</Button>
        </div>
        <Input type="search" placeholder={t("chatList.search")} aria-label={t("chatList.search")} disabled />
      </div>
      <div className="min-h-0 overflow-auto px-3.5 py-2 text-mute wrap-anywhere">{t("chatList.empty")}</div>
    </aside>
  );
}
