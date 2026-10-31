// Every version of an answer side by side (answered again, by the same or another model): read
// them together, then show the one you want in the chat.
import { Columns2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import type { Message } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { formatNumber } from "@/lib/format";
import { IconButton } from "./IconButton";
import { Markdown } from "./Markdown";

export function CompareVersions({ m, busy, onSwitch }: { m: Message; busy: boolean; onSwitch: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  // fetched when opened (not kept: a new version may be written meanwhile)
  const [list, setList] = useState<Message[]>([]);
  const [error, setError] = useState<unknown>(null);
  if (!m.version || m.version.count < 2) return null;
  const show = () => {
    setOpen(true);
    setError(null);
    api<Message[]>(`/api/messages/${m.id}/versions`).then(setList, setError);
  };
  return (
    <>
      <IconButton label={t("compareVersions.open")} onClick={show}>
        <Columns2 aria-hidden />
      </IconButton>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent
            title={t("compareVersions.title", { count: m.version.count })}
            className="w-[min(1200px,96vw)]"
            footer={
              <DialogClose asChild>
                <Button>{t("common.close")}</Button>
              </DialogClose>
            }
          >
            {!!error && <p className="px-[18px] py-3 text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
            <div className="flex gap-3 overflow-x-auto px-[18px] py-3">
              {list.map((v, i) => (
                <section
                  key={v.id}
                  className="grid min-w-72 flex-1 content-start gap-2 rounded-md border border-line p-2.5"
                  aria-label={t("message.versionOf", { index: i + 1, count: list.length })}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
                    <span className="font-semibold text-ink">{t("message.versionOf", { index: i + 1, count: list.length })}</span>
                    {v.model && <span className="font-mono wrap-anywhere">{v.model}</span>}
                    {v.duration_ms != null && <span>{formatNumber(v.duration_ms / 1000, i18n.language, 1)} s</span>}
                    <span className="flex-1" />
                    {v.id === m.id ? (
                      <span className="text-ok">{t("compareVersions.shown")}</span>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          onSwitch(v.id);
                          setOpen(false);
                        }}
                      >
                        {t("compareVersions.show")}
                      </Button>
                    )}
                  </div>
                  <div className="text-[13px]">{v.content ? <Markdown text={v.content} /> : <span className="text-mute">—</span>}</div>
                </section>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
