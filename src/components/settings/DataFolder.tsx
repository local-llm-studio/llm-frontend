import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { formatGB } from "@/lib/format";

interface Drive {
  drive: string;
  total_bytes: number;
  free_bytes: number;
}

interface DataLocation {
  current: string;
  source: "env" | "settings" | "default";
  pending: string | null;
  moved_from: string | null;
  drives: Drive[];
}

const FOLDER_NAME = "LocalLLMStudio";

function useDataLocation() {
  return useQuery({ queryKey: ["data-location"], queryFn: () => api<DataLocation>("/api/data-location") });
}

/** Data folder row: current path, a pending change (needs a restart), and the Change dialog. */
export function DataFolder() {
  const { t } = useTranslation();
  const loc = useDataLocation().data;
  const [open, setOpen] = useState(false);
  if (!loc) return null;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <code className="break-all">{loc.current}</code>
        <Button size="sm" onClick={() => setOpen(true)} disabled={loc.source === "env"}>
          {t("dataFolder.change")}
        </Button>
      </div>
      {loc.source === "env" && <small className="text-mute wrap-anywhere">{t("dataFolder.fromEnv")}</small>}
      {loc.pending && (
        <ErrorBanner tone="info">{t("dataFolder.restart", { path: loc.pending })}</ErrorBanner>
      )}
      {loc.moved_from && !loc.pending && (
        <small className="text-mute wrap-anywhere">{t("dataFolder.oldKept", { path: loc.moved_from })}</small>
      )}
      {open && <ChangeDialog loc={loc} onClose={() => setOpen(false)} />}
    </div>
  );
}

function ChangeDialog({ loc, onClose }: { loc: DataLocation; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  // Suggest the drive with the most free space (the backend lists drives that way).
  const others = loc.drives.filter((d) => !loc.current.toUpperCase().startsWith(d.drive.toUpperCase()));
  const first = others[0] ?? loc.drives[0];
  const [drive, setDrive] = useState(first?.drive ?? "");
  const [path, setPath] = useState(first ? `${first.drive}${FOLDER_NAME}` : "");
  const [move, setMove] = useState(true);
  const save = useMutation({
    mutationFn: () => api("/api/data-location", { method: "POST", body: JSON.stringify({ path, move }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["data-location"] });
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("dataFolder.title")}
        description={t("dataFolder.subtitle")}
        footer={
          <>
            <DialogClose asChild>
              <Button>{t("common.cancel")}</Button>
            </DialogClose>
            <Button variant="primary" onClick={() => save.mutate()} disabled={!path.trim() || save.isPending}>
              {t("dataFolder.save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 px-[18px] py-4">
          <label className="grid gap-1 text-[12.5px] text-mute">
            {t("dataFolder.drive")}
            <Select
              className="w-full"
              value={drive}
              onChange={(e) => {
                setDrive(e.target.value);
                setPath(`${e.target.value}${FOLDER_NAME}`);
              }}
            >
              {loc.drives.map((d) => (
                <option key={d.drive} value={d.drive}>
                  {t("dataFolder.driveOption", {
                    drive: d.drive,
                    free: formatGB(d.free_bytes, i18n.language),
                    total: formatGB(d.total_bytes, i18n.language),
                  })}
                </option>
              ))}
            </Select>
          </label>
          <label className="grid gap-1 text-[12.5px] text-mute">
            {t("dataFolder.folder")}
            <Input value={path} onChange={(e) => setPath(e.target.value)} />
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={move} onChange={(e) => setMove(e.target.checked)} />
            <span className="wrap-anywhere">
              {t("dataFolder.move")}
              <small className="block text-mute">{t("dataFolder.moveHint")}</small>
            </span>
          </label>
          {save.isError && <ErrorBanner>{errorMessage(t, save.error)}</ErrorBanner>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
