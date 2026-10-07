import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

// Phase 1 step 1: empty state and composer layout. Sending is enabled with the provider layer.
export function ChatPage() {
  const { t } = useTranslation();
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{t("chat.untitled")}</h2>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-auto px-[18px] py-5">
        <div className="m-auto max-w-sm text-center text-mute wrap-anywhere">
          <p className="mb-1 font-semibold text-ink">{t("chat.emptyTitle")}</p>
          <p>{t("chat.emptyBody")}</p>
        </div>
      </div>
      <div className="grid gap-2 border-t border-line bg-panel px-[18px] pt-2.5 pb-3">
        <div className="flex items-end gap-2">
          <Textarea className="h-[58px]" aria-label={t("composer.label")} placeholder={t("composer.placeholder")} disabled />
          <Button variant="primary" disabled>
            {t("composer.send")}
          </Button>
        </div>
      </div>
    </section>
  );
}
