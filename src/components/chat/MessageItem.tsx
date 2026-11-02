import { Check, DatabaseZap, Download, Ellipsis, Info, Languages, GitBranch, Pencil, Pin, PinOff, RefreshCw, Send, Shuffle, StepForward, StickyNote, ThumbsDown, ThumbsUp, Volume2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage, errorText } from "@/api/client";
import type { Sources } from "@/api/knowledge";
import type { Message } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/input";
import { ToolCallCard } from "@/components/agent/ToolCallCard";
import { CHAT_SHORTCUTS } from "@/lib/chatShortcuts";
import { formatDateTime, formatMessageTime, formatNumber } from "@/lib/format";
import { useThrottled } from "@/lib/useThrottled";
import { cn } from "@/lib/utils";
import { MessageAttachments } from "./Attachments";
import { CopyButton } from "./CopyButton";
import { DownloadItems } from "./DownloadMenu";
import { CanvasButton } from "./CanvasPanel";
import { CompareVersions } from "./CompareVersions";
import { baseName } from "@/lib/exportAnswer";
import { MemoryProposals } from "./MemoryProposals";
import { ThinkingBlock } from "./ThinkingBlock";
import { type CorrectionDraft, CorrectionEditor } from "./CorrectionEditor";
import { ErrorBanner } from "./ErrorBanner";
import { IconButton, revealOnHover } from "./IconButton";
import { Markdown } from "./Markdown";
import { PictureAnswer } from "./Pictures";
import { PromptBreakdown } from "./PromptBreakdown";
import { CiteContext } from "@/lib/citations";

interface Props {
  message: Message;
  providerUrl?: string;
  busy: boolean; // a reply is streaming somewhere
  thinking?: boolean; // the model is reasoning before it answers
  onStop: () => void;
  onRegenerate: (messageId: string) => void;
  onEdit: (messageId: string, content: string) => void;
  onSwitchVersion: (messageId: string) => void;
  onChooseModel: () => void;
  onReadAloud?: (text: string) => void;
  /** Good / bad answer; null clears the rating. */
  onRate?: (messageId: string, rating: -1 | 1 | null) => void;
  /** Save the right answer for this reply (Review page data). */
  onCorrect?: (messageId: string, draft: CorrectionDraft) => Promise<unknown>;
  /** Copy the conversation up to this message into a new chat. */
  onBranch?: (messageId: string) => void;
  /** A project's chat: save the answer as a note of the project, or send it to a linked one */
  notes?: NoteTargets;
  /** Change a picture made here ("Describe edits"): its attachment id and the change */
  onEditImage?: (attachmentId: string, change: string) => void;
  /** The last message of the chat (Alt+R answers it again). */
  isLast?: boolean;
  /** Streaming reply: when its thinking started, for the live count of seconds. */
  thinkingSince?: number | null;
  /** Go on with this stopped answer; only given when its provider can (capability continue_reply). */
  onContinue?: (messageId: string) => void;
  /** A chat with a My AI: this question and answer (its correction when there is one) into the
   * AI's training data; the AI's name is on the button. Resolves when saved. */
  onAddToAI?: { name: string; add: (messageId: string) => Promise<unknown> };
  /** Pin this message to the strip at the top of the chat, or unpin it. */
  onPin?: (messageId: string, pinned: boolean) => void;
  /** Answer again with another installed model: a new version of this answer. */
  onAnswerWith?: { models: { provider: string; model: string }[]; answer: (messageId: string, provider: string, model: string) => void };
}

/** ⋯ › Answer again with: the installed models other than this answer's. */
function AnswerWith({ m, busy, target }: { m: Message; busy: boolean; target: NonNullable<Props["onAnswerWith"]> }) {
  const { t } = useTranslation();
  const others = target.models.filter((x) => !(x.provider === m.provider && x.model === m.model));
  if (!others.length) return null;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={busy}>
        <Shuffle aria-hidden className="size-4 text-mute" />
        {t("answerWith.menu")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-80 overflow-y-auto">
        {others.map((x) => (
          <DropdownMenuItem key={`${x.provider}/${x.model}`} className="flex items-center gap-2" onSelect={() => target.answer(m.id, x.provider, x.model)}>
            <span className="font-mono wrap-anywhere">{x.model}</span>
            <span className="ms-auto text-xs text-mute">{t(`providers.${x.provider}`)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function PinButton({ m, onPin }: { m: Message; onPin: NonNullable<Props["onPin"]> }) {
  const { t } = useTranslation();
  return (
    <IconButton label={t(m.pinned ? "pin.unpin" : "pin.pin")} pressed={!!m.pinned} onClick={() => onPin(m.id, !m.pinned)}>
      {m.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
    </IconButton>
  );
}

/** The question and this answer (its correction when there is one) into the chat's My AI data:
 * a chat that is used becomes training data, one checked answer at a time. */
function AddToAI({ m, target }: { m: Message; target: NonNullable<Props["onAddToAI"]> }) {
  const { t } = useTranslation();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  return (
    <IconButton
      label={state === "saved" ? t("toAI.saved", { name: target.name }) : t(m.correction ? "toAI.addCorrected" : "toAI.add", { name: target.name })}
      pressed={state === "saved"}
      disabled={state === "saving" || state === "saved"}
      onClick={() => {
        setState("saving");
        target.add(m.id).then(
          () => setState("saved"),
          () => setState("failed"),
        );
      }}
    >
      {state === "saved" ? <Check aria-hidden /> : <DatabaseZap aria-hidden className={state === "failed" ? "text-rec" : undefined} />}
    </IconButton>
  );
}

/** 👍 / 👎 and "Correct the answer" under a finished reply. */
function ReviewActions({ m, onRate }: { m: Message; onRate?: Props["onRate"] }) {
  const { t } = useTranslation();
  const rate = (value: -1 | 1) => onRate?.(m.id, m.rating === value ? null : value);
  return (
    <>
      {onRate && (
        <span className="flex items-center" role="group" aria-label={t("review.rating")}>
          <IconButton label={t("review.good")} pressed={m.rating === 1} onClick={() => rate(1)}>
            <ThumbsUp aria-hidden fill={m.rating === 1 ? "currentColor" : "none"} />
          </IconButton>
          <IconButton label={t("review.bad")} pressed={m.rating === -1} onClick={() => rate(-1)}>
            <ThumbsDown aria-hidden fill={m.rating === -1 ? "currentColor" : "none"} />
          </IconButton>
        </span>
      )}
    </>
  );
}

const streaming = (m: Message) => m.status === "streaming";

/** Lao pivot translation: switch between the Lao text and what the model actually saw or wrote. */
function PivotToggle({ lang, shown, onToggle }: { lang: string; shown: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const name = t(`languages.${lang}`);
  return (
    <button type="button" className="mt-1 block text-xs text-acc underline" aria-pressed={shown} onClick={onToggle}>
      {shown ? t("pivot.showLao") : t("pivot.showPivot", { lang: name })}
    </button>
  );
}

/** ‹ 2/3 › switcher between versions of a message (regenerated replies or edited questions). */
function VersionSwitcher({ m, busy, onSwitch }: { m: Message; busy: boolean; onSwitch: (id: string) => void }) {
  const { t } = useTranslation();
  const v = m.version;
  if (!v || v.count < 2) return null;
  const go = (delta: number) => onSwitch(v.ids[v.index - 1 + delta]);
  return (
    <span className="flex items-center gap-1 px-1 text-xs text-mute" role="group" aria-label={t("message.versions")}>
      <button
        type="button"
        className="px-1 disabled:opacity-45"
        aria-label={t("message.prevVersion")}
        disabled={busy || v.index <= 1}
        onClick={() => go(-1)}
      >
        ‹
      </button>
      <span>{t("message.versionOf", { index: v.index, count: v.count })}</span>
      <button
        type="button"
        className="px-1 disabled:opacity-45"
        aria-label={t("message.nextVersion")}
        disabled={busy || v.index >= v.count}
        onClick={() => go(1)}
      >
        ›
      </button>
    </span>
  );
}

function BranchButton({ m, busy, onBranch }: { m: Message; busy: boolean; onBranch?: Props["onBranch"] }) {
  const { t } = useTranslation();
  if (!onBranch) return null;
  return (
    <IconButton label={t("message.branch")} disabled={busy} onClick={() => onBranch(m.id)}>
      <GitBranch aria-hidden />
    </IconButton>
  );
}

function UserMessage({
  m,
  busy,
  onEdit,
  onSwitchVersion,
  onBranch,
  onPin,
}: Pick<Props, "busy" | "onEdit" | "onSwitchVersion" | "onBranch" | "onPin"> & { m: Message }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(m.content);
  const [showPivot, setShowPivot] = useState(false);
  const submit = () => {
    const text = draft.trim();
    if (!text || busy) return;
    setEditing(false);
    onEdit(m.id, text);
  };

  if (editing) {
    return (
      <div className="grid w-full max-w-[760px] gap-2 self-end">
        <Textarea
          autoFocus
          className="min-h-[80px] resize-y"
          aria-label={t("message.editLabel")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape") setEditing(false);
          }}
        />
        <div className="flex justify-end gap-2">
          <Button onClick={() => setEditing(false)}>{t("common.cancel")}</Button>
          <Button variant="primary" onClick={submit} disabled={busy || !draft.trim()}>
            {t("message.saveAndSend")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group grid max-w-[760px] justify-items-end gap-1 self-end">
      <div className="rounded-2xl bg-me px-3.5 py-2">
        {!!m.attachments?.length && <MessageAttachments items={m.attachments} />}
        <div className="whitespace-pre-wrap wrap-anywhere">{showPivot && m.pivot?.pivot ? m.pivot.pivot : m.content}</div>
        {m.pivot?.pivot && <PivotToggle lang={m.pivot.lang} shown={showPivot} onToggle={() => setShowPivot((v) => !v)} />}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-0.5">
        <VersionSwitcher m={m} busy={busy} onSwitch={onSwitchVersion} />
        <div className={cn("flex items-center gap-0.5", revealOnHover)}>
          <CopyButton text={m.content} iconOnly />
          <BranchButton m={m} busy={busy} onBranch={onBranch} />
          {onPin && <PinButton m={m} onPin={onPin} />}
          <IconButton
            label={t("message.editAndResend")}
            disabled={busy}
            onClick={() => {
              setDraft(m.content);
              setEditing(true);
            }}
          >
            <Pencil aria-hidden />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

/** Where an answer of a project's chat can go as a note: its project first, then the linked ones. */
export type NoteTargets = {
  own: { id: string; name: string };
  linked: { id: string; name: string; icon?: string }[];
  save: (messageId: string, projectId: string) => Promise<unknown>;
};

/** "Save as a note" (this project) and "Send to …" (a linked project), in the answer's ⋯ menu. */
function NoteItems({ m, notes }: { m: Message; notes: NoteTargets }) {
  const { t } = useTranslation();
  const [done, setDone] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const go = (projectId: string, name: string) => {
    setFailed(null);
    notes.save(m.id, projectId).then(
      () => setDone(name),
      (e: unknown) => setFailed(errorMessage(t, e)),
    );
  };
  return (
    <>
      <DropdownMenuItem className="flex items-center gap-2" onSelect={() => go(notes.own.id, notes.own.name)}>
        <StickyNote aria-hidden className="size-4 text-mute" />
        {t("projectNotes.saveAnswer")}
      </DropdownMenuItem>
      {notes.linked.length > 0 && (
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Send aria-hidden className="size-4 text-mute" />
            {t("projectNotes.sendTo")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {notes.linked.map((p) => (
              <DropdownMenuItem key={p.id} onSelect={() => go(p.id, p.name)}>
                {p.icon ? `${p.icon} ${p.name}` : p.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      )}
      {(done || failed) && (
        <p role="status" className={cn("px-2.5 py-1 text-xs wrap-anywhere", failed ? "text-rec" : "text-ok")}>
          {failed ?? t("projectNotes.savedTo", { name: done })}
        </p>
      )}
    </>
  );
}

export function MessageItem(props: Props) {
  const { message: m, providerUrl, busy, thinking, onStop, onRegenerate, onSwitchVersion, onChooseModel, onReadAloud } = props;
  const { t, i18n } = useTranslation();
  const [correcting, setCorrecting] = useState(false);
  // this message in another language, by the translator on this PC (shown under it, not saved)
  const [translated, setTranslated] = useState<{ to: string; text: string | null; error: unknown } | null>(null);
  const translate = (to: "lo" | "th" | "en") => {
    setTranslated({ to, text: null, error: null });
    api<{ text: string }>(`/api/messages/${m.id}/translate`, { method: "POST", body: JSON.stringify({ to }) }).then(
      (r) => setTranslated({ to, text: r.text, error: null }),
      (error) => setTranslated({ to, text: null, error }),
    );
  };
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showPivot, setShowPivot] = useState(false);
  const [showParts, setShowParts] = useState(false);
  const [showStats, setShowStats] = useState(false); // speed, tokens, provider: shown on demand
  // a picture answer: made by the picture model (no chat provider), with the picture attached
  const picture = !m.provider && m.status !== "error" && !!m.attachments?.some((x) => x.kind === "image");
  const body = useRef<HTMLDivElement>(null); // the drawn answer, for Download
  // While streaming, Markdown is drawn from a copy taken at most every 200 ms (not every token).
  // A <remember> suggestion is moved out of the answer when it is saved; hide it meanwhile.
  const liveText = useThrottled(
    m.status === "streaming" ? m.content.replace(/<remember>[\s\S]*?(<\/remember>|$)/gi, "") : "",
    200,
  );
  if (m.role === "user") return <UserMessage m={m} {...props} />;
  const shown = showPivot && m.pivot?.original ? m.pivot.original : m.content;
  // [n] in the answer opens the sources list at source n
  const sourceNs = new Set((m.sources?.items ?? []).map((s) => s.n));
  const cites = sourceNs.size ? { has: (n: number) => sourceNs.has(n), open: (n: number) => openSource(m.id, n) } : null;

  const { onCorrect } = props;
  const saveCorrection = async (draft: CorrectionDraft) => {
    if (!onCorrect) return;
    setSaving(true);
    setSaveError(null);
    try {
      await onCorrect(m.id, draft);
      setCorrecting(false);
    } catch (e) {
      setSaveError(errorMessage(t, e));
    } finally {
      setSaving(false);
    }
  };
  const isStreaming = streaming(m);
  const reviewable = !isStreaming && !!m.content && m.status !== "error";
  const params = { ...(m.error_params ?? {}), provider: m.provider ?? "", model: m.model ?? "", url: providerUrl ?? "" };
  const retry = (
    <Button size="sm" onClick={() => onRegenerate(m.id)} disabled={busy}>
      {t("common.retry")}
    </Button>
  );

  return (
    <div
      className="group w-full"
      aria-live={isStreaming ? "polite" : undefined}
      aria-busy={isStreaming || undefined}
    >
      {m.model && <div className="mb-1 font-mono text-xs text-mute wrap-anywhere">{m.model}</div>}
      {!!m.reasoning && <ThinkingBlock text={m.reasoning} ms={m.reasoning_ms} live={isStreaming && !m.content} since={props.thinkingSince} />}
      {!!m.tool_calls?.length && (
        <div className="mb-2 grid gap-1.5" aria-label={t("agent.callsLabel")}>
          {m.tool_calls.map((c) => (
            <ToolCallCard key={c.id} call={c} />
          ))}
        </div>
      )}
      {picture ? (
        // a picture made on this PC, shown large
        <PictureAnswer m={m} onEdit={props.onEditImage} />
      ) : (
        !!m.attachments?.length && <MessageAttachments items={m.attachments} />
      )}
      {m.content && !picture && (
        <CiteContext.Provider value={cites}>
          <div ref={body}>{isStreaming ? <Markdown text={liveText} /> : <Markdown text={shown} />}</div>
        </CiteContext.Provider>
      )}
      {translated && (
        <div className="grid gap-1 rounded-md border border-line bg-bg p-2" role="region" aria-label={t("translateOne.title", { lang: t(`quickTest.lang.${translated.to}`) })}>
          <span className="flex items-center gap-2 text-xs text-mute">
            {t("translateOne.title", { lang: t(`quickTest.lang.${translated.to}`) })}
            <button type="button" className="ms-auto hover:text-ink" aria-label={t("common.close")} onClick={() => setTranslated(null)}>
              ✕
            </button>
          </span>
          {translated.error ? (
            <span className="text-rec wrap-anywhere">{errorMessage(t, translated.error)}</span>
          ) : translated.text === null ? (
            <span className="text-mute">{t("translateOne.running")}</span>
          ) : (
            <Markdown text={translated.text} />
          )}
        </div>
      )}
      {!isStreaming && m.pivot?.original && (
        <PivotToggle lang={m.pivot.lang} shown={showPivot} onToggle={() => setShowPivot((v) => !v)} />
      )}
      {isStreaming && (
        <span aria-hidden className="text-acc motion-safe:animate-pulse">
          ▮
        </span>
      )}

      {m.status === "error" && m.error_code && (
        <ErrorBanner
          actions={
            m.error_code === "MODEL_NOT_FOUND" ? (
              <Button size="sm" onClick={onChooseModel}>
                {t("message.chooseModel")}
              </Button>
            ) : (
              retry
            )
          }
        >
          {errorText(t, m.error_code, params)}
          {typeof m.error_params?.chat_model === "string" && (
            // the picture model needs the graphics memory the chat model still holds
            <span className="mt-1 block">{t("images.unloadHint", { model: m.error_params.chat_model })}</span>
          )}
        </ErrorBanner>
      )}
      {m.status === "interrupted" && (
        <ErrorBanner tone="info" actions={retry}>
          {t("message.interrupted")}
        </ErrorBanner>
      )}

      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-mute">
        {/* the skill the model followed for this answer */}
        {m.skills?.map((name) => (
          <Pill key={name} title={t("skills.usedHint")}>
            {t("skills.used", { name })}
          </Pill>
        ))}
        {isStreaming ? (
          <>
            <Pill tone="warn">{t(thinking && !m.content ? "message.thinking" : "message.streaming")}</Pill>
            <Button size="sm" onClick={onStop}>
              {t("message.stop")}
            </Button>
          </>
        ) : (
          <>
            {/* always shown: where you are among versions, and what happened to this answer */}
            <VersionSwitcher m={m} busy={busy} onSwitch={onSwitchVersion} />
            <CompareVersions m={m} busy={busy} onSwitch={onSwitchVersion} />
            {m.status === "stopped" &&
              (m.error_code === "REPLY_REPEATING" ? (
                // the app stopped a reply that kept repeating the same text
                <Pill tone="warn" title={t("message.repeatingHint")}>
                  {t("message.repeating")}
                </Pill>
              ) : (
                <Pill>{t("message.stopped")}</Pill>
              ))}
            {!!m.corrections_used && (
              <Pill title={t("review.usedHint")}>{t("review.used", { count: m.corrections_used })}</Pill>
            )}
            {m.correction && <Pill tone="ok">{t("review.corrected")}</Pill>}
            {m.prompt_parts?.trimmed && (
              <Pill tone="warn" title={t("promptParts.trimmed")}>
                {t("promptParts.trimmedPill")}
              </Pill>
            )}
            {/* on hover or keyboard focus */}
            <div className={cn("flex flex-wrap items-center gap-0.5", revealOnHover)}>
              {props.onContinue && !!m.content && (m.status === "stopped" || m.status === "interrupted") && m.error_code !== "REPLY_REPEATING" && (
                <IconButton label={t("message.continue")} disabled={busy} onClick={() => props.onContinue?.(m.id)}>
                  <StepForward aria-hidden />
                </IconButton>
              )}
              {(m.status === "complete" || m.status === "stopped") && (
                // a new sibling version; ‹ n/m › switches between them
                <IconButton
                  label={t("message.regenerate")}
                  shortcut={props.isLast ? CHAT_SHORTCUTS.answerAgain.label : undefined}
                  disabled={busy}
                  onClick={() => onRegenerate(m.id)}
                >
                  <RefreshCw aria-hidden />
                </IconButton>
              )}
              {m.content && <CopyButton text={m.content} label={t("message.copyMarkdown")} iconOnly />}
              {m.content && onReadAloud && (
                <IconButton label={t("voice.readAloudOne")} onClick={() => onReadAloud(m.content)}>
                  <Volume2 aria-hidden />
                </IconButton>
              )}
              {reviewable && <ReviewActions m={m} onRate={props.onRate} />}
              {reviewable && props.onAddToAI && <AddToAI m={m} target={props.onAddToAI} />}
              {reviewable && props.onPin && <PinButton m={m} onPin={props.onPin} />}
              {/* less used: in ⋯ (download, canvas, branch, correct) */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton label={t("message.more")}>
                    <Ellipsis aria-hidden />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-56">
                  {m.content && (
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger>
                        <Download aria-hidden className="size-4 text-mute" />
                        {t("download.menu")}
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent>
                        <DownloadItems text={shown} body={body} />
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  )}
                  {m.content && <CanvasButton variant="item" text={shown} language="md" title={baseName(shown)} />}
                  {props.onAnswerWith && !!m.provider && (m.status === "complete" || m.status === "stopped") && (
                    <AnswerWith m={m} busy={busy} target={props.onAnswerWith} />
                  )}
                  {reviewable && props.notes && !!m.content && <NoteItems m={m} notes={props.notes} />}
                  {m.status !== "error" && props.onBranch && (
                    <DropdownMenuItem className="flex items-center gap-2" disabled={busy} onSelect={() => props.onBranch?.(m.id)}>
                      <GitBranch aria-hidden className="size-4 text-mute" />
                      {t("message.branch")}
                    </DropdownMenuItem>
                  )}
                  {reviewable &&
                    (["lo", "th", "en"] as const).map((to) => (
                      <DropdownMenuItem key={to} className="flex items-center gap-2" onSelect={() => translate(to)}>
                        <Languages aria-hidden className="size-4 text-mute" />
                        {t("translateOne.to", { lang: t(`quickTest.lang.${to}`) })}
                      </DropdownMenuItem>
                    ))}
                  {reviewable && onCorrect && !correcting && (
                    <DropdownMenuItem className="flex items-center gap-2" onSelect={() => setCorrecting(true)}>
                      <Pencil aria-hidden className="size-4 text-mute" />
                      {t(m.correction ? "review.editCorrection" : "review.correct")}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="ml-1.5 flex flex-wrap gap-x-2">
                {m.created_at && (
                  <time dateTime={m.created_at} title={formatDateTime(m.created_at, i18n.language)}>
                    {formatMessageTime(m.created_at, i18n.language)}
                  </time>
                )}
                {m.duration_ms != null && (
                  <span>{t("message.seconds", { value: formatNumber(m.duration_ms / 1000, i18n.language) })}</span>
                )}
                {/* the other numbers only on demand: the row stays short (its tooltip has them all) */}
                <button
                  type="button"
                  className="inline-flex items-center hover:text-ink"
                  aria-expanded={showStats}
                  aria-label={t("message.stats")}
                  title={[
                    m.provider ? t(`providers.${m.provider}`) : null,
                    m.tokens_per_sec != null ? t("message.tokensPerSec", { value: formatNumber(m.tokens_per_sec, i18n.language) }) : null,
                    m.first_token_ms != null ? t("message.firstToken", { value: formatNumber(m.first_token_ms / 1000, i18n.language) }) : null,
                    m.prompt_tokens != null ? t("message.promptTokens", { value: formatNumber(m.prompt_tokens, i18n.language, 0) }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  onClick={() => setShowStats((v) => !v)}
                >
                  <Info aria-hidden className="size-3.5" />
                </button>
                {showStats && m.provider && <span>{t(`providers.${m.provider}`)}</span>}
                {showStats && m.tokens_per_sec != null && (
                  <span>{t("message.tokensPerSec", { value: formatNumber(m.tokens_per_sec, i18n.language) })}</span>
                )}
                {/* where the wait went: loading the model and reading a long prompt show up here */}
                {showStats && m.first_token_ms != null && (
                  <span title={t("message.firstTokenHint")}>
                    {t("message.firstToken", { value: formatNumber(m.first_token_ms / 1000, i18n.language) })}
                  </span>
                )}
                {showStats && m.load_ms != null && m.load_ms >= 500 && (
                  <span title={t("message.loadHint")}>{t("message.load", { value: formatNumber(m.load_ms / 1000, i18n.language) })}</span>
                )}
                {showStats &&
                  m.prompt_tokens != null &&
                  (m.prompt_parts ? (
                    // a click shows what the prompt was made of
                    <button
                      type="button"
                      aria-expanded={showParts}
                      title={t("message.promptTokensHint")}
                      onClick={() => setShowParts((v) => !v)}
                      className="underline decoration-dotted underline-offset-2 hover:text-ink"
                    >
                      {t("message.promptTokens", { value: formatNumber(m.prompt_tokens, i18n.language, 0) })}
                    </button>
                  ) : (
                    <span title={t("message.promptTokensHint")}>
                      {t("message.promptTokens", { value: formatNumber(m.prompt_tokens, i18n.language, 0) })}
                    </span>
                  ))}
              </span>
            </div>
          </>
        )}
      </div>
      {showParts && m.prompt_parts && <PromptBreakdown info={m.prompt_parts} promptTokens={m.prompt_tokens} />}
      {m.sources && <SourcesList sources={m.sources} messageId={m.id} />}
      {!isStreaming && !!m.memory_proposals?.length && (
        <MemoryProposals messageId={m.id} chatId={m.chat_id} proposals={m.memory_proposals} />
      )}
      {correcting && (
        <CorrectionEditor
          initial={{
            corrected_answer: m.correction?.corrected_answer ?? m.content,
            kind: m.correction?.kind ?? "wrong_answer",
            note: m.correction?.note ?? "",
          }}
          saving={saving}
          error={saveError}
          onSave={(d) => void saveCorrection(d)}
          onCancel={() => {
            setCorrecting(false);
            setSaveError(null);
          }}
        />
      )}
    </div>
  );
}

/** The document excerpts the model was given for this answer. */
/** Open the sources list and bring source n into view, briefly marked. */
function openSource(messageId: string, n: number) {
  const item = document.getElementById(`src-${messageId}-${n}`);
  if (!item) return;
  const details = item.closest("details");
  if (details) details.open = true;
  item.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  item.focus({ preventScroll: true });
  item.classList.add("ring-2", "ring-acc");
  setTimeout(() => item.classList.remove("ring-2", "ring-acc"), 1500);
}

function SourcesList({ sources, messageId }: { sources: Sources; messageId: string }) {
  const { t } = useTranslation();
  // nothing used from documents or the web: nothing to show (a failed web search still says so)
  if (!sources.items.length && !sources.web_error) return null;
  return (
    <details className="mt-2 text-[12.5px]">
      <summary className="cursor-pointer text-mute">
        {sources.items.length ? t("knowledge.sources", { count: sources.items.length }) : t("knowledge.noSources")}
      </summary>
      {sources.error && <p className="mt-1 text-warn wrap-anywhere">{errorText(t, sources.error)}</p>}
      {sources.whole && <p className="mt-1 text-mute wrap-anywhere">{t("knowledge.readWhole")}</p>}
      {sources.web_query && <p className="mt-1 text-mute wrap-anywhere">{t("web.searchedFor", { query: sources.web_query })}</p>}
      {sources.web_error && <p className="mt-1 text-warn wrap-anywhere">{errorText(t, sources.web_error)}</p>}
      <ol className="mt-1.5 grid gap-1.5">
        {sources.items.map((s) => (
          <li
            key={`${s.document_id}-${s.part}`}
            id={`src-${messageId}-${s.n}`}
            tabIndex={-1}
            className="rounded-md border border-line px-2.5 py-1.5 outline-none"
          >
            {s.kind === "web" && s.url ? (
              <div className="text-xs">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-acc underline">
                  [{s.n}] {s.name}
                </a>
                <span className="block text-mute wrap-anywhere">{s.url}</span>
              </div>
            ) : (
            <div className="text-xs text-mute">
              <span className="font-semibold text-ink">
                [{s.n}] {s.name}
              </span>{" "}
              · {s.part === 0 ? t("knowledge.wholeFile") : t("knowledge.part", { n: s.part })}
            </div>
            )}
            <div className="max-h-32 overflow-auto whitespace-pre-wrap wrap-anywhere">{s.text}</div>
          </li>
        ))}
      </ol>
    </details>
  );
}
