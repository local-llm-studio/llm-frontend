import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { useSystem } from "@/api/system";
import { CopyButton } from "@/components/chat/CopyButton";
import { Card, CardTitle } from "@/components/ui/card";
import { specLines, specsText } from "@/lib/specs";

const formGrid = "grid grid-cols-1 items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[200px_1fr]";

/** CPU, memory, GPU and disks, read live from the backend; "Copy specs" copies them as text. */
export function SystemCard() {
  const { t, i18n } = useTranslation();
  const sys = useSystem();

  return (
    <Card className={formGrid}>
      <CardTitle className="col-span-full">{t("system.title")}</CardTitle>
      {sys.isError && <p className="col-span-full text-rec wrap-anywhere">{errorMessage(t, sys.error)}</p>}
      {!sys.data && !sys.isError && <p className="col-span-full text-mute">{t("common.loading")}</p>}
      {sys.data &&
        specLines(t, sys.data, i18n.language).map((l, i) => (
          <div key={i} className="contents">
            <span className="wrap-anywhere">{l.label}</span>
            <span className="wrap-anywhere">{l.value}</span>
          </div>
        ))}
      <span />
      <span className="text-[12.5px] text-mute wrap-anywhere">{t("system.hint")}</span>
      <span />
      <div>
        {sys.data && <CopyButton text={specsText(t, sys.data, i18n.language)} label={t("system.copySpecs")} className="px-2.5 py-1 text-sm" />}
      </div>
    </Card>
  );
}
