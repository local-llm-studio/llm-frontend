// A project's folder on this PC (threat model T-20), chosen like in Claude Desktop: with Windows'
// own folder picker, in the desktop app only. A browser cannot give a page a folder's real path,
// so there it can only be shown or removed.
import { FolderOpen, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function FolderPicker({ value, onChange, disabled }: { value: string; onChange: (path: string) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const pick = window.desktop?.pickFolder;
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {value ? (
          <span className="min-w-0 flex-1 rounded-md border border-line bg-panel px-2 py-1 font-mono wrap-anywhere" title={value}>
            {value}
          </span>
        ) : (
          <span className="text-mute">{t("folderPicker.none")}</span>
        )}
        {pick && (
          <Button type="button" disabled={disabled} onClick={() => void pick().then((path) => path && onChange(path))}>
            <FolderOpen aria-hidden className="size-4" />
            {value ? t("folderPicker.change") : t("folderPicker.choose")}
          </Button>
        )}
        {value && (
          <Button type="button" variant="ghost" disabled={disabled} aria-label={t("folderPicker.remove")} title={t("folderPicker.remove")} onClick={() => onChange("")}>
            <X aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      {!pick && <span className="text-mute wrap-anywhere">{t("folderPicker.desktopOnly")}</span>}
    </div>
  );
}
