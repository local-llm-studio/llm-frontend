import { useTranslation } from "react-i18next";
import { useMyAIs } from "@/api/myai";
import { DatasetBrowser } from "@/components/myai/DatasetViewer";
import { GenerateData } from "@/components/myai/GenerateData";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { useUi } from "@/stores/ui";

/** Training data (Create & Train): look through any AI's data (read only), and add data written by
 * a bigger model after reviewing it (Phase 15). */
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
            <>
              <GenerateData key={`gen-${ai.id}`} ai={ai} />
              <DatasetBrowser key={ai.id} ai={ai} />
            </>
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
