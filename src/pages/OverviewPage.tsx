import { useTranslation } from "react-i18next";
import { GetReady } from "@/components/myai/GetReady";
import { SystemCard } from "@/components/settings/SystemCard";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { type StudioPageName, useUi } from "@/stores/ui";

const AVAILABLE: StudioPageName[] = ["myai", "data", "voices", "compare", "evals", "stats"];

/** Landing page of Create & Train: what exists, getting this PC ready to train (first-time
 * users start here), and this computer as the backend reads it (live; it differs per machine). */
export function OverviewPage() {
  const { t } = useTranslation();
  const setPage = useUi((s) => s.setPage);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{t("overview.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[900px] grid-cols-[minmax(0,1fr)] gap-3 text-[12.5px]">
          <Card className="grid gap-2">
            <CardTitle>{t("overview.available")}</CardTitle>
            <ul className="grid gap-2">
              {AVAILABLE.map((p) => (
                <li key={p} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-36 font-semibold">{t(`nav.${p}`)}</span>
                  <span className="min-w-0 flex-1 text-mute wrap-anywhere">{t(`overview.items.${p}`)}</span>
                  <Button size="sm" aria-label={`${t("overview.open")}: ${t(`nav.${p}`)}`} onClick={() => setPage(p)}>
                    {t("overview.open")}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
          <p role="note" className="wrap-anywhere">
            {t("overview.notTraining")}
          </p>
          <GetReady />
          <SystemCard />
        </div>
      </div>
    </section>
  );
}
