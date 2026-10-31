import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type Voice,
  useAddConsentFile,
  useDeleteVoice,
  useRemoveConsentFile,
  useUpdateVoice,
  useVoices,
  voiceDeletePreview,
} from "@/api/voices";
import { CopyButton } from "@/components/chat/CopyButton";
import { FileButton } from "@/components/ui/FileButton";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { AvatarPicker } from "@/components/ui/Avatar";
import { CreateVoiceForm } from "@/components/voicestudio/CreateVoiceForm";
import { VoiceRecorder } from "@/components/voicestudio/VoiceRecorder";
import { formatDateTime, formatGB, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Voices (Create & Train): voices that belong to a named person, with their
 * consent; recording happens inside a voice. Nothing here leaves this PC. */
export function VoicesPage() {
  const { t } = useTranslation();
  const voices = useVoices();
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const items = voices.data?.items ?? [];
  const open = items.find((v) => v.id === openId) ?? null;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{open ? open.name : t("nav.voices")}</h2>
        <div className="ml-auto flex gap-2">
          {open ? (
            <Button onClick={() => setOpenId(null)}>
              <ArrowLeft aria-hidden className="size-4" />
              {t("voices.back")}
            </Button>
          ) : (
            !creating && (
              // the same size as the other pages' create buttons, with a + so it is easy to find
              <Button variant="primary" onClick={() => setCreating(true)}>
                <Plus aria-hidden className="size-4" />
                {t("voices.new")}
              </Button>
            )
          )}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5 text-[12.5px]">
        <div className="mx-auto grid max-w-[900px] grid-cols-[minmax(0,1fr)] gap-3">
          {open ? (
            <VoiceDetail voice={open} />
          ) : (
            <>
              {creating && (
                <CreateVoiceForm
                  onDone={(v) => {
                    setCreating(false);
                    if (v) setOpenId(v.id);
                  }}
                />
              )}
              <p className="text-mute wrap-anywhere">{t("voices.intro")}</p>
              {voices.error && <p className="text-rec wrap-anywhere">{errorMessage(t, voices.error)}</p>}
              {voices.data && items.length === 0 && !creating && <p className="text-mute">{t("voices.empty")}</p>}
              {items.map((v) => (
                <VoiceCard key={v.id} voice={v} onOpen={() => setOpenId(v.id)} />
              ))}
              {voices.data && (
                <p className="text-mute wrap-anywhere">
                  {t("voices.root")} <code>{voices.data.root}</code>
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Summary({ voice }: { voice: Voice }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Pill tone={voice.status === "ready" ? "ok" : "default"}>{t(`voices.status.${voice.status}`)}</Pill>
      <Pill tone={voice.consent_ok ? "ok" : "warn"} className="whitespace-normal wrap-anywhere">
        {voice.consent_ok ? t(`voices.consent.ok.${voice.consent.kind ?? "own"}`) : t("voices.consent.missing")}
      </Pill>
      {voice.languages.map((l) => (
        <Pill key={l}>{t(`voices.lang.${l}`)}</Pill>
      ))}
      <span className="text-mute wrap-anywhere">
        {t("voices.counts", {
          accepted: voice.takes.accepted,
          unreviewed: voice.takes.unreviewed,
          rejected: voice.takes.rejected,
          minutes: formatNumber(voice.accepted_ms / 60000, i18n.language, 1),
        })}
      </span>
    </div>
  );
}

function VoiceCard({ voice, onOpen }: { voice: Voice; onOpen: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateVoice();
  const [deleting, setDeleting] = useState(false);
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-start gap-3">
        <VoiceAvatar voice={voice} />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <CardTitle className="mb-0 text-base wrap-anywhere">{voice.name}</CardTitle>
          <span className="text-mute wrap-anywhere">{t("voices.speaker", { name: voice.speaker_name })}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={onOpen}>
            {t("voices.open")}
          </Button>
          <Button onClick={() => update.mutate({ id: voice.id, status: voice.status === "archived" ? "draft" : "archived" })}>
            {voice.status === "archived" ? t("voices.unarchive") : t("voices.archive")}
          </Button>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            {t("voices.delete")}
          </Button>
        </div>
      </div>
      <Summary voice={voice} />
      <div className="flex min-w-0 items-center gap-1.5 rounded-lg bg-panel-2 px-3 py-1.5 text-mute">
        <code className="min-w-0 flex-1 truncate font-mono text-[12px]" title={voice.folder}>
          {voice.folder}
        </code>
        <CopyButton text={voice.folder} label={t("voices.copyPath")} />
      </div>
      {update.error && <p className="text-rec wrap-anywhere">{errorMessage(t, update.error)}</p>}
      {deleting && <DeleteVoice voice={voice} onDone={() => setDeleting(false)} />}
    </Card>
  );
}

/** A voice's emoji (or first letter) in a soft square, like an AI's card; a click changes it. */
function VoiceAvatar({ voice }: { voice: Voice }) {
  const update = useUpdateVoice();
  return <AvatarPicker name={voice.name} icon={voice.icon} onPick={(icon) => update.mutate({ id: voice.id, icon })} />;
}

function DeleteVoice({ voice, onDone }: { voice: Voice; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const del = useDeleteVoice();
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof voiceDeletePreview>> | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    void voiceDeletePreview(voice.id).then(setPreview, setError);
  }, [voice.id]);
  const title = t("voices.deleteTitle", { name: voice.name });
  return (
    <div role="alertdialog" aria-label={title} className="grid gap-2 rounded-md border border-rec p-2.5">
      <span className="font-semibold wrap-anywhere">{title}</span>
      {preview && (
        <>
          <span className="wrap-anywhere">
            {t("voices.deleteFiles", { count: preview.files.length, size: formatGB(preview.bytes, i18n.language, 2) })}
          </span>
          <ul className="max-h-40 overflow-auto rounded-md border border-line p-2 font-mono text-xs" aria-label={t("voices.deleteList")}>
            {preview.files.map((f) => (
              <li key={f.path} className="wrap-anywhere">
                {f.path} · {formatNumber(f.bytes / 1024, i18n.language, 1)} KB
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-mute wrap-anywhere">{t("voices.deleteErasure")}</p>
      {(error || del.error) && <p className="text-rec wrap-anywhere">{errorMessage(t, error ?? del.error)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="danger" disabled={!preview || del.isPending} onClick={() => del.mutate(voice.id, { onSuccess: onDone })}>
          {t("voices.deleteYes")}
        </Button>
        <Button size="sm" onClick={onDone}>
          {t("voices.cancel")}
        </Button>
      </div>
    </div>
  );
}

type VoiceTab = "record" | "takes" | "models" | "consent";

function VoiceDetail({ voice }: { voice: Voice }) {
  const { t, i18n } = useTranslation();
  const addFile = useAddConsentFile();
  const removeFile = useRemoveConsentFile();
  const [removing, setRemoving] = useState<string | null>(null);
  const c = voice.consent;
  // the consent rests on this file alone: removing it leaves the voice without consent
  const lastProof = c.kind === "other" && !c.note && (c.files ?? []).length === 1;
  const attach = (file: File) => {
    // the stored name is safe and unique; the original name may hold any characters
    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    const safe = new File([file], `consent-${Date.now()}.${ext}`, { type: file.type });
    addFile.mutate({ id: voice.id, file: safe });
  };
  const [tab, setTab] = useState<VoiceTab>(voice.consent_ok ? "record" : "consent");
  const tile = "grid content-start gap-0.5 rounded-xl border border-line bg-panel px-3.5 py-3 text-left shadow-card hover:border-acc";
  const big = "text-[20px] leading-tight font-semibold tabular-nums";
  const tabs: VoiceTab[] = voice.consent_ok ? ["record", "takes", "models", "consent"] : ["consent"];
  return (
    <>
      <Card className="flex flex-wrap items-start gap-3">
        <VoiceAvatar voice={voice} />
        <div className="grid min-w-0 flex-1 gap-1.5">
          <span className="text-mute wrap-anywhere">{t("voices.speaker", { name: voice.speaker_name })}</span>
          <Summary voice={voice} />
        </div>
      </Card>
      {/* the voice at a glance; a tile opens its tab */}
      <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4" aria-label={t("voiceTabs.glance")}>
        <button type="button" className={tile} onClick={() => setTab("takes")} disabled={!voice.consent_ok}>
          <span className="text-xs text-mute">{t("voiceTabs.accepted")}</span>
          <span className={cn(big, "text-ok")}>{voice.takes.accepted}</span>
          <span className="text-xs text-mute">{t("voiceTabs.minutes", { minutes: formatNumber(voice.accepted_ms / 60000, i18n.language, 1) })}</span>
        </button>
        <button type="button" className={tile} onClick={() => setTab("takes")} disabled={!voice.consent_ok}>
          <span className="text-xs text-mute">{t("voiceTabs.unreviewed")}</span>
          <span className={cn(big, voice.takes.unreviewed > 0 && "text-warn")}>{voice.takes.unreviewed}</span>
        </button>
        <button type="button" className={tile} onClick={() => setTab("takes")} disabled={!voice.consent_ok}>
          <span className="text-xs text-mute">{t("voiceTabs.rejected")}</span>
          <span className={big}>{voice.takes.rejected}</span>
        </button>
        <button type="button" className={tile} onClick={() => setTab("consent")}>
          <span className="text-xs text-mute">{t("voices.consent.title")}</span>
          <span className={cn(big, "text-[16px]", voice.consent_ok ? "text-ok" : "text-warn")}>
            {voice.consent_ok ? t("voiceTabs.consentOk") : t("voiceTabs.consentMissing")}
          </span>
        </button>
      </div>
      <div role="tablist" aria-label={t("voiceTabs.label")} className="flex gap-1 border-b border-line">
        {tabs.map((id) => (
          <button
            key={id}
            id={`voice-tab-btn-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`voice-tab-${id}`}
            className={cn("-mb-px border-b-2 px-3.5 py-2 text-[13.5px]", tab === id ? "border-acc font-semibold text-ink" : "border-transparent text-mute hover:text-ink")}
            onClick={() => setTab(id)}
          >
            {t(`voiceTabs.${id}`)}
          </button>
        ))}
      </div>
      <div id="voice-tab-consent" role="tabpanel" aria-labelledby="voice-tab-btn-consent" className={cn("grid gap-3", tab !== "consent" && "hidden")}>
        <Card className="grid gap-2">
          <CardTitle>{t("voices.consent.title")}</CardTitle>
          {c.kind === "own" && c.confirmed_at && (
            <p className="wrap-anywhere">{t("voices.consent.ownAt", { name: c.speaker_name, when: formatDateTime(c.confirmed_at, i18n.language) })}</p>
          )}
          {c.kind === "other" && (
            <>
              <p className="wrap-anywhere">{t("voices.consent.otherOn", { name: c.speaker_name, date: c.date })}</p>
              {c.note && <p className="whitespace-pre-wrap wrap-anywhere text-mute">{c.note}</p>}
              {(c.files ?? []).length > 0 && (
                <ul className="grid gap-1 text-xs">
                  {(c.files ?? []).map((f) => (
                    <li key={f} className="flex flex-wrap items-center gap-2">
                      <span className="font-mono wrap-anywhere">consent/{f}</span>
                      {removing === f ? (
                        <>
                          <span className={lastProof ? "text-warn" : "text-mute"}>
                            {lastProof ? t("voices.consent.removeLast") : t("voices.consent.removeAsk")}
                          </span>
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={removeFile.isPending}
                            onClick={() => removeFile.mutate({ id: voice.id, name: f }, { onSuccess: () => setRemoving(null) })}
                          >
                            {t("voices.consent.removeYes")}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                            {t("common.cancel")}
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="danger" aria-label={t("voices.consent.remove", { file: f })} onClick={() => setRemoving(f)}>
                          {t("voices.consent.removeShort")}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <FileButton label={t("voices.consent.attach")} accept=".pdf,.png,.jpg,.jpeg,.txt" disabled={addFile.isPending} onFile={attach} />
            </>
          )}
          {!voice.consent_ok && <p className="text-warn wrap-anywhere">{t("voices.consent.needed")}</p>}
          {addFile.error && <p className="text-rec wrap-anywhere">{errorMessage(t, addFile.error)}</p>}
        </Card>
      </div>
      <VoiceRecorder voice={voice} tab={tab} />
    </>
  );
}
