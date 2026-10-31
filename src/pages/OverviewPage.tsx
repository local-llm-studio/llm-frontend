import { BarChart3, Bot, Columns3, Database, FlaskConical, Mic } from "lucide-react";
import { useTranslation } from "react-i18next";
import { GetReady } from "@/components/myai/GetReady";
import { SystemCard } from "@/components/settings/SystemCard";
import { type StudioPageName, useUi } from "@/stores/ui";

// the pages of Create & Train, with the rail's own icons
const AVAILABLE: { page: StudioPageName; icon: typeof Bot }[] = [
  { page: "myai", icon: Bot },
  { page: "data", icon: Database },
  { page: "voices", icon: Mic },
  { page: "compare", icon: Columns3 },
  { page: "evals", icon: FlaskConical },
  { page: "stats", icon: BarChart3 },
];

/** Landing page of Create & Train: what exists (a tile per page), getting this PC ready to train
 * (first-time users start here) beside this computer as the backend reads it (live). */
export function OverviewPage() {
  const { t } = useTranslation();
  const setPage = useUi((s) => s.setPage);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{t("overview.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-4 text-[12.5px]">
          <section aria-label={t("overview.available")} className="grid gap-2">
            <h3 className="text-[14px] font-semibold">{t("overview.available")}</h3>
            <ul className="grid gap-3 min-[700px]:grid-cols-2 min-[1100px]:grid-cols-3">
              {AVAILABLE.map(({ page: p, icon: Icon }) => (
                <li key={p}>
                  <button
                    type="button"
                    aria-label={`${t("overview.open")}: ${t(`nav.${p}`)}`}
                    className="flex h-full w-full items-start gap-3 rounded-xl border border-line bg-panel p-3.5 text-left shadow-card transition-colors hover:border-acc hover:bg-acc-soft"
                    onClick={() => setPage(p)}
                  >
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-acc-soft text-acc">
                      <Icon className="size-5" strokeWidth={1.8} />
                    </span>
                    <span className="grid min-w-0 gap-0.5">
                      <span className="font-semibold text-ink">{t(`nav.${p}`)}</span>
                      <span className="text-mute wrap-anywhere">{t(`overview.items.${p}`)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
          <p role="note" className="rounded-lg bg-panel-2 px-3.5 py-2.5 wrap-anywhere">
            {t("overview.notTraining")}
          </p>
          {/* getting ready on the left, this PC beside it on wide windows */}
          <div className="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]">
            <GetReady />
            <div className="min-[1100px]:sticky min-[1100px]:top-0">
              <SystemCard />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
