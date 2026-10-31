// Copies of an AI's data taken before a change to many rows at once (remove repeats, accept all
// drafts, add from Review answers, remove a file): put one back to undo that change. The data as
// it is then is copied first, so a restore can be undone too. The newest 5 are kept.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import type { MyAI } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";

interface DataBackup {
  name: string;
  reason: "dedupe" | "accept_all" | "from_review" | "remove_file" | "restore";
  at: string;
  files: number;
  rows: number;
}

/** Put a copy back (the data as it is now is copied first); refreshes everything about the data. */
export function useRestoreBackup(aiId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<{ backup: string | null }>(`/api/myai/${aiId}/dataset/backups/${encodeURIComponent(name)}/restore`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["myai", aiId] }),
  });
}

export function DataBackups({ ai }: { ai: MyAI }) {
  const { t, i18n } = useTranslation();
  const list = useQuery({ queryKey: ["myai", ai.id, "backups"], queryFn: () => api<DataBackup[]>(`/api/myai/${ai.id}/dataset/backups`) }).data;
  const restore = useRestoreBackup(ai.id);
  if (!Array.isArray(list) || list.length === 0) return null;
  return (
    <Card className="mb-4 grid gap-2 text-[12.5px]" aria-label={t("backups.title")}>
      <CardTitle>{t("backups.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("backups.intro")}</p>
      <ul className="grid gap-1">
        {list.map((b) => (
          <li key={b.name} className="flex flex-wrap items-center gap-2">
            <span className="wrap-anywhere">
              {t(`backups.reason.${b.reason}`)} · {formatDateTime(b.at, i18n.language)} · {t("backups.rows", { count: b.rows })}
            </span>
            <Button size="sm" disabled={restore.isPending} onClick={() => restore.mutate(b.name)}>
              {t("backups.restore")}
            </Button>
          </li>
        ))}
      </ul>
      {restore.isSuccess && (
        <p role="status" className="text-ok">
          {t("backups.restored")}
        </p>
      )}
      {restore.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, restore.error)}</p>}
    </Card>
  );
}
