import { type QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";

/** "Cancel" beside a running download or install: the backend stops it and deletes what it had
 * only half done. `refresh`: the status queries to read again afterwards. */
export function CancelDownload({ url, refresh, body }: { url: string; refresh: QueryKey[]; body?: object }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => api(url, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) }),
    onSettled: () => refresh.forEach((queryKey) => void qc.invalidateQueries({ queryKey })),
  });
  return (
    <Button size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate()} title={t("common.cancelDownloadHint")}>
      <X aria-hidden className="size-3.5" />
      {t("common.cancelDownload")}
    </Button>
  );
}
