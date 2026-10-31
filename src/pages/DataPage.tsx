import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type MyAI, useMyAIs } from "@/api/myai";
import { AddData } from "@/components/myai/AddData";
import { DataBackups } from "@/components/myai/DataBackups";
import { DataHealth } from "@/components/myai/DataHealth";
import { DatasetBrowser } from "@/components/myai/DatasetViewer";
import { GenerateData } from "@/components/myai/GenerateData";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

type DataTab = "overview" | "add" | "teacher" | "browse";
const DATA_TABS: DataTab[] = ["overview", "add", "teacher", "browse"];

/** The data page's parts as tabs; all stay mounted (a teacher writing drafts, a half-typed
 * question or an import keep their state while another tab is shown). */
function DataTabs({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<DataTab>("overview");
  const panel = (id: DataTab) => ({
    id: `data-tab-${id}`,
    role: "tabpanel",
    "aria-labelledby": `data-tab-btn-${id}`,
    className: cn("grid gap-4", tab !== id && "hidden"),
  });
  return (
    <div className="grid gap-4">
      <div role="tablist" aria-label={t("dataTabs.label")} className="flex flex-wrap gap-1 border-b border-line">
        {DATA_TABS.map((id) => (
          <button
            key={id}
            id={`data-tab-btn-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`data-tab-${id}`}
            className={cn("-mb-px border-b-2 px-3.5 py-2 text-[13.5px]", tab === id ? "border-acc font-semibold text-ink" : "border-transparent text-mute hover:text-ink")}
            onClick={() => setTab(id)}
          >
            {t(`dataTabs.${id}`)}
          </button>
        ))}
      </div>
      {/* the cards bring their own bottom margin: none inside the tabs' grid */}
      <div {...panel("overview")}>
        <div className="[&>*]:mb-0 grid gap-4">
          <DataHealth ai={ai} />
          <DataBackups ai={ai} />
        </div>
      </div>
      <div {...panel("add")}>
        <div className="[&>*]:mb-0 grid gap-4">
          <AddData ai={ai} />
        </div>
      </div>
      <div {...panel("teacher")}>
        <div className="[&>*]:mb-0 grid gap-4">
          <GenerateData ai={ai} />
        </div>
      </div>
      <div {...panel("browse")}>
        <DatasetBrowser ai={ai} />
      </div>
    </div>
  );
}

/** Training data (Create & Train): add your own (typed in or from a file), add data written by a
 * bigger model after reviewing it, and look through any AI's data (read only). */
export function DataPage() {
  const { t } = useTranslation();
  const { dataAiId, openData, setPage } = useUi();
  const ais = useMyAIs().data?.items ?? [];
  const ai = ais.find((a) => a.id === dataAiId) ?? ais[0] ?? null;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{t("nav.data")}</h2>
        {ais.length > 0 && (
          <label className="flex min-w-0 flex-wrap items-center gap-2">
            <span>{t("dataPage.ai")}</span>
            <Select value={ai?.id ?? ""} onChange={(e) => openData(e.target.value)} className="max-w-full">
              {ais.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </label>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5 text-[12.5px]">
        <div className="mx-auto max-w-[1100px]">
          {ai ? (
            // keyed: another AI starts with its own files, search and page
            <DataTabs key={ai.id} ai={ai} />
          ) : (
            <div className="grid justify-items-start gap-2">
              <p className="text-mute wrap-anywhere">{t("dataPage.noAIs")}</p>
              <Button size="sm" onClick={() => setPage("myai")}>
                {t("nav.myai")}
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
