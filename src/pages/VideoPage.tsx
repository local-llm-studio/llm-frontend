// Video: a short video from text, or from a picture and text, made on this PC
// with Wan 2.2 TI2V-5B. Setup (libraries and the model, many GB) starts only on the button; videos
// run one at a time and are kept in DATA_DIR/videos until deleted.
import { Clapperboard, Download, ImagePlus, Square, Trash2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadAttachment } from "@/api/attachments";
import { errorMessage, errorText } from "@/api/client";
import { type MachineCheck, type MachineReason, type VideoInfo, type VideoRequest, useVideoActions, useVideoSetup, useVideos, videoFileUrl } from "@/api/video";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";
import { CancelDownload } from "@/components/ui/CancelDownload";
import { Pager, usePage } from "@/components/ui/Pager";

export function VideoPage() {
  const { t, i18n } = useTranslation();
  const setup = useVideoSetup().data;
  const videos = useVideos().data ?? [];
  const page = usePage(videos);
  const actions = useVideoActions();
  const [prompt, setPrompt] = useState("");
  const [shape, setShape] = useState<VideoRequest["shape"]>("landscape");
  const [seconds, setSeconds] = useState<VideoRequest["seconds"]>(5);
  const [quality, setQuality] = useState<VideoRequest["quality"]>("standard");
  const [picture, setPicture] = useState<{ id: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [anyway, setAnyway] = useState(false);
  const ready = !!setup?.libraries && !!setup.model;
  const settingUp = setup?.state === "libraries" || setup?.state === "model";
  const gb = (bytes: number) => formatNumber(bytes / 1e9, i18n.language, 1);

  const choosePicture = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const a = await uploadAttachment(file);
      if (a.kind !== "image") return setError(t("video.notAPicture"));
      setPicture({ id: a.id, name: file.name });
    } catch (e) {
      setError(errorMessage(t, e));
    }
  };

  const make = () => {
    if (!prompt.trim()) return;
    setError(null);
    actions.make.mutate(
      { prompt: prompt.trim(), shape, seconds, quality, ...(picture ? { attachment_id: picture.id } : {}) },
      { onSuccess: () => setPrompt(""), onError: (e) => setError(errorMessage(t, e)) },
    );
  };

  return (
    <div className="grid min-h-0 w-full content-start gap-3 overflow-y-auto p-4">
      <h1 className="flex items-center gap-2 text-lg font-semibold">
        <Clapperboard aria-hidden className="size-5" />
        {t("video.title")}
      </h1>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("video.intro")}</p>

      {setup && !ready && (
        <Card className="grid gap-2 text-[12.5px]">
          <CardTitle>{t("video.setupTitle")}</CardTitle>
          <p className="wrap-anywhere">
            {t("video.setupIntro", { model: setup.model_name, license: setup.license, gb: gb(setup.model_total), libs: setup.libraries_gb })}
          </p>
          {setup.machine && <MachineCheckView m={setup.machine} />}
          <div className="flex flex-wrap items-center gap-2">
            {setup.machine?.verdict === "no" && !anyway && !settingUp ? (
              // not recommended here: the download stays possible, one step further
              <Button size="sm" onClick={() => setAnyway(true)}>
                {t("video.downloadAnyway")}
              </Button>
            ) : (
              <Button variant="primary" disabled={settingUp || actions.setup.isPending} onClick={() => actions.setup.mutate()}>
                {t("video.setup")}
              </Button>
            )}
            {setup.state === "libraries" && <span role="status">{t("video.installingLibraries")}</span>}
            {setup.state === "model" && (
              <span role="status">{t("video.downloadingModel", { done: gb(setup.model_bytes), total: gb(setup.model_total) })}</span>
            )}
            {settingUp && <CancelDownload url="/api/video/setup/cancel" refresh={[["video-setup"]]} />}
          </div>
          {settingUp && setup.log.length > 0 && (
            <pre className="max-h-32 overflow-auto rounded-md border border-line bg-bg p-2 text-[11px] whitespace-pre-wrap wrap-anywhere">
              {setup.log.join("\n")}
            </pre>
          )}
          {setup.state === "error" && (
            <p role="alert" className="text-rec wrap-anywhere">
              {t("video.setupFailed", { step: setup.error ?? "" })}
            </p>
          )}
        </Card>
      )}

      {ready && (
        <Card className="grid gap-2 text-[12.5px]">
          <Textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t("video.promptPlaceholder")}
            aria-label={t("video.prompt")}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5">
              {t("video.shape")}
              <Select className="px-1.5 py-0.5" value={shape} onChange={(e) => setShape(e.target.value as VideoRequest["shape"])}>
                <option value="landscape">{t("video.landscape")}</option>
                <option value="portrait">{t("video.portrait")}</option>
              </Select>
            </label>
            <label className="flex items-center gap-1.5">
              {t("video.length")}
              <Select className="px-1.5 py-0.5" value={seconds} onChange={(e) => setSeconds(Number(e.target.value) as VideoRequest["seconds"])}>
                {[2, 3, 4, 5].map((s) => (
                  <option key={s} value={s}>
                    {t("video.seconds", { count: s })}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex items-center gap-1.5">
              {t("video.quality")}
              <Select className="px-1.5 py-0.5" value={quality} onChange={(e) => setQuality(e.target.value as VideoRequest["quality"])}>
                <option value="fast">{t("video.fast")}</option>
                <option value="standard">{t("video.standard")}</option>
                <option value="best">{t("video.best")}</option>
              </Select>
            </label>
            {picture ? (
              <span className="flex items-center gap-1 rounded-md border border-line px-2 py-0.5">
                {t("video.startPicture", { name: picture.name })}
                <button type="button" aria-label={t("video.removePicture")} onClick={() => setPicture(null)}>
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            ) : (
              <label className="flex cursor-pointer items-center gap-1 text-acc">
                <ImagePlus aria-hidden className="size-4" />
                {t("video.addPicture")}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void choosePicture(e.target.files?.[0])} />
              </label>
            )}
            <Button variant="primary" className="ms-auto" disabled={!prompt.trim() || actions.make.isPending} onClick={make}>
              {t("video.make")}
            </Button>
          </div>
          <p className="text-xs text-mute">{t("video.slowNote")}</p>
          {error && (
            <p role="alert" className="text-rec wrap-anywhere">
              {error}
            </p>
          )}
        </Card>
      )}

      <ul aria-label={t("video.list")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {page.items.map((v) => (
          <VideoItem key={v.id} v={v} onStop={() => actions.stop.mutate(v.id)} onDelete={() => actions.remove.mutate(v.id)} when={formatDateTime(v.created_at, i18n.language)} />
        ))}
      </ul>
      <Pager {...page.pager} />
    </div>
  );
}

/** This PC against what video needs, line by line, and the recommendation. */
function MachineCheckView({ m }: { m: MachineCheck }) {
  const { t, i18n } = useTranslation();
  const n = (v: number | null) => (v === null ? "?" : formatNumber(v, i18n.language, v < 10 ? 1 : 0));
  const mark = (bad: boolean, tight: boolean) => (bad ? "no" : tight ? "maybe" : "ok");
  const has = (r: MachineReason) => m.reasons.includes(r);
  const rows: { key: string; level: "ok" | "maybe" | "no"; text: string }[] = [
    {
      key: "gpu",
      level: mark(has("no_gpu") || has("low_vram"), has("tight_vram")),
      text: m.gpu
        ? t("video.check.gpu", { name: m.gpu, have: n(m.vram_gb), need: m.need.vram_gb })
        : t("video.check.noGpu", { need: m.need.vram_gb }),
    },
    { key: "ram", level: mark(has("low_ram"), has("tight_ram")), text: t("video.check.ram", { have: n(m.ram_gb), need: m.need.ram_gb }) },
    { key: "disk", level: mark(has("low_disk"), false), text: t("video.check.disk", { have: n(m.disk_free_gb), need: m.need.disk_gb }) },
  ];
  const icon = { ok: "✓", maybe: "!", no: "✗" };
  const tone = { ok: "text-ok", maybe: "text-warn", no: "text-rec" };
  return (
    <section aria-label={t("video.check.title")} className="grid gap-1 rounded-lg border border-line p-2">
      <h4 className="font-semibold">{t("video.check.title")}</h4>
      <ul className="grid gap-0.5">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-2">
            <span aria-hidden className={`w-3 shrink-0 text-center font-bold ${tone[r.level]}`}>
              {icon[r.level]}
            </span>
            <span className="wrap-anywhere">{r.text}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={`font-semibold wrap-anywhere ${tone[m.verdict]}`}>
        {t(`video.check.verdict.${m.verdict}`)}
      </p>
    </section>
  );
}

function VideoItem({ v, onStop, onDelete, when }: { v: VideoInfo; onStop: () => void; onDelete: () => void; when: string }) {
  const { t } = useTranslation();
  const busy = v.status === "queued" || v.status === "running";
  return (
    <li className="grid content-start gap-1.5 rounded-xl border border-line p-2 text-[12.5px]">
      {v.status === "done" && v.has_file ? (
        <video src={videoFileUrl(v.id)} controls loop playsInline className="w-full rounded-lg bg-black" />
      ) : (
        <div className="grid aspect-video place-items-center rounded-lg bg-bg p-3 text-center">
          {v.status === "running" ? (
            <div className="grid w-full gap-1" role="status">
              <span>{t("video.running", { step: v.step, steps: v.steps })}</span>
              <progress max={v.steps} value={v.step} className="w-full" />
            </div>
          ) : v.status === "queued" ? (
            <span role="status">{t("video.queued")}</span>
          ) : v.status === "stopped" ? (
            <span>{t("video.stopped")}</span>
          ) : (
            <span role="alert" className="text-rec wrap-anywhere">
              {errorText(t, v.error_code ?? "VIDEO_FAILED", { reason: v.error_detail ?? "" })}
            </span>
          )}
        </div>
      )}
      <p className="line-clamp-2 wrap-anywhere">{v.prompt}</p>
      <p className="text-xs text-mute">
        {when} · {t("video.meta", { seconds: v.seconds, w: v.width, h: v.height, seed: v.seed })}
        {v.picture ? ` · ${t("video.fromPicture")}` : ""}
      </p>
      <div className="flex gap-1.5">
        {busy && (
          <Button size="sm" onClick={onStop}>
            <Square aria-hidden className="size-3.5" />
            {t("video.stop")}
          </Button>
        )}
        {v.status === "done" && v.has_file && (
          <a className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 hover:bg-acc-soft" href={videoFileUrl(v.id)} download>
            <Download aria-hidden className="size-3.5" />
            {t("video.download")}
          </a>
        )}
        <Button size="sm" variant="danger" className="ms-auto" onClick={onDelete} aria-label={t("video.delete")}>
          <Trash2 aria-hidden className="size-3.5" />
        </Button>
      </div>
    </li>
  );
}
