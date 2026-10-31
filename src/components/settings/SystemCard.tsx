import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { useSystem } from "@/api/system";
import { CopyButton } from "@/components/chat/CopyButton";
import { Card, CardTitle } from "@/components/ui/card";
import { specLines, specsText } from "@/lib/specs";

/** CPU, memory, GPU and disks, read live from the backend; "Copy specs" copies them as text. */
export function SystemCard() {
  const { t, i18n } = useTranslation();
  const sys = useSystem();

  return (
    <Card className="@container grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle className="mb-0 flex-1">{t("system.title")}</CardTitle>
        {sys.data && <CopyButton text={specsText(t, sys.data, i18n.language)} label={t("system.copySpecs")} className="px-2.5 py-1 text-sm" />}
      </div>
      {sys.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, sys.error)}</p>}
      {!sys.data && !sys.isError && <p className="text-mute">{t("common.loading")}</p>}
      {/* one tile per part of the PC; a bar shows how full it is (amber past 90%) */}
      <ul className="grid gap-2 @[560px]:grid-cols-2">
        {sys.data &&
          specLines(t, sys.data, i18n.language).map((l, i) => (
            <li key={i} className="grid content-start gap-1 rounded-lg bg-panel-2 px-3 py-2.5">
              <span className="text-xs text-mute">{l.label}</span>
              <span className="wrap-anywhere">{l.value}</span>
              {l.share != null && (
                <span aria-hidden className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-line">
                  <span
                    className={l.share > 0.9 ? "block h-full rounded-full bg-warn" : "block h-full rounded-full bg-acc"}
                    style={{ width: `${Math.round(Math.min(1, Math.max(0, l.share)) * 100)}%` }}
                  />
                </span>
              )}
            </li>
          ))}
      </ul>
      <span className="text-[12.5px] text-mute wrap-anywhere">{t("system.hint")}</span>
    </Card>
  );
}
