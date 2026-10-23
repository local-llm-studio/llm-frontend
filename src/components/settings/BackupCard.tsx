import { type ReactNode, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type BackupManifest,
  type RestoreResult,
  backupFileUrl,
  checkBackup,
  restoreBackup,
  uploadBackup,
  useBackups,
  useCreateBackup,
} from "@/api/backup";
import { errorMessage } from "@/api/client";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";

const PARTS = ["chat_logs", "knowledge", "attachments", "voices", "images", "myai"] as const;
const COUNTS = ["chats", "messages", "corrections", "documents", "tool_calls", "memories"];

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <>
      <label htmlFor={htmlFor} className="wrap-anywhere">
        {label}
      </label>
      <div className="min-w-0">{children}</div>
    </>
  );
}

/** Settings → Backup: one-click backup, schedule, list, and restore with a preview first. */
export function BackupCard() {
  const { t, i18n } = useTranslation();
  const v = useSettings().data?.values;
  const update = useUpdateSettings();
  const backups = useBackups();
  const create = useCreateBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ name: string; manifest: BackupManifest } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState<RestoreResult | null>(null);
  if (!v) return null;

  const save = (changes: Partial<SettingsValues>) => update.mutate(changes);
  const mb = (bytes: number) => formatNumber(bytes / 1024 ** 2, i18n.language, 1);
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="grid grid-cols-1 items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[200px_1fr]">
      <CardTitle className="col-span-full">{t("backup.title")}</CardTitle>
      <p className="col-span-full text-[12.5px] text-mute wrap-anywhere">{t("backup.intro")}</p>

      <Row label={t("backup.include")}>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {PARTS.map((p) => (
            <label key={p} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={v[`backup.include_${p}`]}
                onChange={(e) => save({ [`backup.include_${p}`]: e.target.checked })}
              />
              {t(`backup.parts.${p}`)}
            </label>
          ))}
          <label className="flex items-center gap-1.5" title={t("backup.modelsHint")}>
            <input
              type="checkbox"
              disabled={!v["backup.include_myai"]}
              checked={v["backup.include_myai"] && v["backup.include_myai_models"]}
              onChange={(e) => save({ "backup.include_myai_models": e.target.checked })}
            />
            {t("backup.parts.myai_models")}
          </label>
        </div>
        <span className="text-[12.5px] text-mute wrap-anywhere">{t("backup.moveHint")}</span>
      </Row>

      <Row label={t("backup.folder")} htmlFor="bk-folder">
        <div className="grid gap-1">
          <Input
            id="bk-folder"
            className="max-w-[420px]"
            placeholder={backups.data?.folder}
            value={folder ?? v["backup.folder"]}
            onChange={(e) => setFolder(e.target.value)}
            onBlur={() => folder !== null && folder !== v["backup.folder"] && save({ "backup.folder": folder.trim() })}
          />
          <span className="text-[12.5px] text-mute">{t("backup.folderHint")}</span>
        </div>
      </Row>

      <Row label={t("backup.schedule")} htmlFor="bk-schedule">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            id="bk-schedule"
            value={v["backup.schedule"]}
            onChange={(e) => save({ "backup.schedule": e.target.value as SettingsValues["backup.schedule"] })}
          >
            {(["off", "daily", "weekly"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`backup.schedules.${s}`)}
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-1.5">
            {t("backup.keep")}
            <Select
              value={v["backup.keep"]}
              onChange={(e) => save({ "backup.keep": Number(e.target.value) as SettingsValues["backup.keep"] })}
            >
              {[3, 7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </Row>

      <div className="col-span-full flex flex-wrap gap-2">
        <Button variant="primary" disabled={create.isPending || busy} onClick={() => create.mutate()}>
          {create.isPending ? t("backup.working") : t("backup.now")}
        </Button>
        <Button disabled={busy} onClick={() => fileInput.current?.click()}>
          {t("backup.restoreFile")}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".zip"
          className="hidden"
          aria-label={t("backup.restoreFile")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(async () => setPreview(await uploadBackup(file)));
          }}
        />
      </div>

      {create.data && (
        <p role="status" className="col-span-full text-[12.5px] text-ok wrap-anywhere">
          {t("backup.made", { path: create.data.path })}
        </p>
      )}
      {(create.isError || update.isError || error) && (
        <p role="alert" className="col-span-full text-[12.5px] text-rec wrap-anywhere">
          {error ?? errorMessage(t, create.error ?? update.error)}
        </p>
      )}

      {preview && (
        <div className="col-span-full grid gap-2 rounded-md border border-warn p-3 text-[12.5px]" role="region" aria-label={t("backup.preview")}>
          <div className="font-semibold">{t("backup.preview")}</div>
          <div>
            {t("backup.madeOn", {
              date: formatDateTime(preview.manifest.created_at, i18n.language),
              version: preview.manifest.app_version,
            })}
          </div>
          <div className="flex flex-wrap gap-x-4">
            {COUNTS.filter((c) => preview.manifest.counts[c] !== undefined).map((c) => (
              <span key={c}>{t(`backup.counts.${c}`, { count: preview.manifest.counts[c] })}</span>
            ))}
          </div>
          {!!preview.manifest.myai?.length && (
            <div className="wrap-anywhere">{t("backup.aisIn", { names: preview.manifest.myai.map((a) => a.name).join(", ") })}</div>
          )}
          <p className="text-warn">{t("backup.restoreWarning")}</p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const result = await restoreBackup(preview.name);
                  setPreview(null);
                  // with nothing to read, at once: everything on screen came from the old data
                  if (!result.ais?.length && !result.missing_paths?.length) window.location.reload();
                  else setRestored(result);
                })
              }
            >
              {busy ? t("backup.working") : t("backup.restoreNow")}
            </Button>
            <Button disabled={busy} onClick={() => setPreview(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}

      {restored && (
        <div className="col-span-full grid gap-1.5 rounded-md border border-ok p-3 text-[12.5px]" role="status">
          <div className="font-semibold">{t("backup.restoredTitle")}</div>
          {(restored.ais ?? []).map((a) => (
            <div key={a.id} className="wrap-anywhere">
              {t("backup.aiWent", { name: a.name, path: a.to })}
              {a.moved_aside && <span className="text-mute"> {t("backup.aiAside", { path: a.moved_aside })}</span>}
            </div>
          ))}
          {(restored.missing_paths ?? []).length > 0 && (
            <div className="grid gap-0.5 text-warn">
              <span>{t("backup.missingPaths")}</span>
              {restored.missing_paths!.map((m) => (
                <span key={m.key} className="font-mono wrap-anywhere">
                  {m.key}: {m.path}
                </span>
              ))}
            </div>
          )}
          <div>
            <Button variant="primary" onClick={() => window.location.reload()}>
              {t("backup.reload")}
            </Button>
          </div>
        </div>
      )}

      {!!backups.data?.backups.length && (
        <div className="col-span-full">
          <div className="mb-1 text-[12.5px] text-mute">{t("backup.recent")}</div>
          <ul className="grid gap-1 text-[12.5px]">
            {backups.data.backups.slice(0, 10).map((b) => (
              <li key={b.name} className="flex flex-wrap items-center gap-2 border-t border-line pt-1">
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {formatDateTime(b.manifest.created_at, i18n.language)}
                  <span className="ml-1.5 text-mute">
                    · {t(`backup.reasons.${b.manifest.reason ?? "manual"}`, { defaultValue: b.manifest.reason })} ·{" "}
                    {t("backup.mb", { value: mb(b.size_bytes) })}
                  </span>
                </span>
                <a className="text-acc underline" href={backupFileUrl(b.name)} download={b.name}>
                  {t("backup.download")}
                </a>
                <Button size="sm" disabled={busy} onClick={() => void run(async () => setPreview(await checkBackup(b.name)))}>
                  {t("backup.restore")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
