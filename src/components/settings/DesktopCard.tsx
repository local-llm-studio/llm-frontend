import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

// Combinations that Windows or input methods already use (switching to a Lao or Thai keyboard,
// the window menu, the app's own Ctrl+Space). The shell also reports a combination it could not
// register; these are only the ones worth warning about before that.
const RISKY = ["Super+Space", "Ctrl+Space", "Alt+Space", "Ctrl+Shift+Space", "Alt+Shift+Space"];

/** Settings > Desktop: only inside the desktop app (tray, start with Windows, mic shortcut). */
export function DesktopCard() {
  const { t } = useTranslation();
  const v = useSettings().data?.values;
  const update = useUpdateSettings();
  const [shortcut, setShortcut] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  if (!window.desktop || !v) return null;

  const save = (changes: Partial<SettingsValues>) =>
    update.mutate(changes, {
      onSuccess: () =>
        void window.desktop?.applySettings().then((r) => setConflict(!!r.shortcut && !r.shortcutOk)),
    });
  const value = shortcut ?? v["desktop.mic_shortcut"];
  const clashes = RISKY.includes(value.trim());

  return (
    <Card className="grid grid-cols-1 items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[200px_1fr]">
      <CardTitle className="col-span-full">{t("desktop.title")}</CardTitle>
      <span>{t("desktop.closeToTray")}</span>
      <label className="flex items-center gap-1.5">
        <input type="checkbox" checked={v["desktop.close_to_tray"]} onChange={(e) => save({ "desktop.close_to_tray": e.target.checked })} />
        <span className="wrap-anywhere">{t("desktop.closeToTrayHint")}</span>
      </label>
      <span>{t("desktop.startWithWindows")}</span>
      <label className="flex items-center gap-1.5">
        <input
          type="checkbox"
          checked={v["desktop.start_with_windows"]}
          onChange={(e) => save({ "desktop.start_with_windows": e.target.checked })}
        />
        <span className="wrap-anywhere">{t("desktop.startWithWindowsHint")}</span>
      </label>
      <label htmlFor="dk-shortcut">{t("desktop.micShortcut")}</label>
      <div className="grid gap-1">
        <div className="flex flex-wrap gap-2">
          <Input
            id="dk-shortcut"
            className="max-w-[220px]"
            placeholder="Ctrl+Alt+M"
            value={value}
            onChange={(e) => setShortcut(e.target.value)}
          />
          <Button disabled={shortcut === null || update.isPending} onClick={() => save({ "desktop.mic_shortcut": (shortcut ?? "").trim() })}>
            {t("common.save")}
          </Button>
          <Button disabled={!v["desktop.mic_shortcut"]} onClick={() => (setShortcut(""), save({ "desktop.mic_shortcut": "" }))}>
            {t("desktop.shortcutOff")}
          </Button>
        </div>
        <span className="text-[12.5px] text-mute">{t("desktop.micShortcutHint")}</span>
        {(conflict || clashes) && <span role="alert" className="text-[12.5px] text-warn">{t("desktop.shortcutConflict")}</span>}
        {update.isError && <span role="alert" className="text-[12.5px] text-rec">{errorMessage(t, update.error)}</span>}
      </div>
    </Card>
  );
}
