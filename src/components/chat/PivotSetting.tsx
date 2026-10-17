import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { useUpdateChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { useDownloadTranslator, useTranslateStatus } from "@/api/translate";
import type { ChatDetail } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatGB } from "@/lib/format";

/** Chat panel: Lao questions go to the model in English or Thai, and answers come back in Lao. */
export function PivotSetting({ chat }: { chat: ChatDetail }) {
  const { t, i18n } = useTranslation();
  const update = useUpdateChat(chat.id);
  const status = useTranslateStatus();
  const download = useDownloadTranslator();
  const [consent, setConsent] = useState(false);
  const s = status.data;
  const dl = s?.download;
  const ready = !!s?.installed && !!s.downloaded;

  return (
    <div className="grid gap-1 text-[12.5px]">
      <label className="grid gap-[3px] text-mute">
        {t("pivot.label")}
        <Select
          className="w-full"
          value={chat.pivot_lang}
          disabled={!ready && !chat.pivot_lang}
          onChange={(e) => update.mutate({ pivot_lang: e.target.value as ChatDetail["pivot_lang"] })}
        >
          <option value="">{t("pivot.off")}</option>
          <option value="en">{t("pivot.via", { lang: t("languages.en") })}</option>
          <option value="th">{t("pivot.via", { lang: t("languages.th") })}</option>
        </Select>
      </label>
      {chat.pivot_lang && <span className="text-warn">{t("pivot.warning")}</span>}
      {s && !s.installed && (
        <div className="grid gap-1">
          <span className="text-mute wrap-anywhere">{t("pivot.notInstalledShort")}</span>
          <ExtraInstall name="translate" command={s.install_command} />
        </div>
      )}
      {s?.installed && !s.downloaded && dl?.state !== "running" && (
        <div className="grid gap-1">
          <span className="text-mute">
            {t("pivot.needsModel", { size: formatGB(s.size_bytes, i18n.language), license: s.license })}
          </span>
          {consent ? (
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="primary" disabled={download.isPending} onClick={() => download.mutate()}>
                {t("pivot.downloadYes")}
              </Button>
              <Button size="sm" onClick={() => setConsent(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          ) : (
            <Button size="sm" className="justify-self-start" onClick={() => setConsent(true)}>
              {t("pivot.download")}
            </Button>
          )}
          {dl?.state === "error" && <span className="text-rec">{t("pivot.downloadFailed")}</span>}
          {download.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, download.error)}</span>}
        </div>
      )}
      {dl?.state === "running" && (
        <span className="text-mute">
          {t("pivot.downloading", {
            done: formatGB(dl.done_bytes, i18n.language),
            total: formatGB(dl.total_bytes ?? s?.size_bytes ?? 0, i18n.language),
          })}
        </span>
      )}
    </div>
  );
}
