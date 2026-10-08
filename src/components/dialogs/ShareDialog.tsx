import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { useChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { saveFile, type ShareOptions, shareChat } from "@/api/io";
import { CopyButton } from "@/components/chat/CopyButton";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogContent } from "@/components/ui/dialog";
import { useDebounced } from "@/lib/useDebounced";

const DEFAULTS: ShareOptions = {
  format: "html",
  scope: "all",
  message_ids: [],
  include_system: false,
  include_versions: false,
  show_meta: true,
  redact: true,
  include_images: false,
  strip_image_metadata: true,
};

function Option({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex items-start gap-2">
      {children}
      <span className="wrap-anywhere">
        {label}
        {hint && <small className="block text-mute">{hint}</small>}
      </span>
    </label>
  );
}

/** Share a chat as a file (HTML or Markdown) with a live preview. No link is created. */
export function ShareDialog({ chatId }: { chatId: string }) {
  const { t } = useTranslation();
  const chat = useChat(chatId).data;
  const [opts, setOpts] = useState<ShareOptions>(DEFAULTS);
  const set = (patch: Partial<ShareOptions>) => setOpts((o) => ({ ...o, ...patch }));
  const debounced = useDebounced(opts, 200);
  // The UI reacts at once; only the preview request waits for typing/clicking to settle.
  const nothingSelected = opts.scope === "selected" && opts.message_ids.length === 0;
  const debouncedEmpty = debounced.scope === "selected" && debounced.message_ids.length === 0;

  const preview = useQuery({
    queryKey: ["share", chatId, debounced],
    queryFn: () => shareChat(chatId, debounced),
    enabled: !debouncedEmpty,
    placeholderData: (prev) => prev,
  });
  const messages = (chat?.messages ?? []).filter((m) => m.role === "user" || m.role === "assistant");
  const toggle = (id: string) =>
    set({
      message_ids: opts.message_ids.includes(id) ? opts.message_ids.filter((x) => x !== id) : [...opts.message_ids, id],
    });
  const markdown = () => shareChat(chatId, { ...opts, format: "md" }).then((f) => f.content);

  return (
    <DialogContent
      title={t("share.title")}
      description={t("share.subtitle")}
      className="w-[min(880px,94vw)]"
      footer={
        <>
          <DialogClose asChild>
            <Button>{t("common.cancel")}</Button>
          </DialogClose>
          <CopyButton text={markdown} label={t("share.copyMarkdown")} className="px-2.5 py-1 text-sm" />
          <Button
            variant="primary"
            disabled={!preview.data || nothingSelected}
            onClick={() => preview.data && saveFile(preview.data)}
          >
            {t("share.save")}
          </Button>
        </>
      }
    >
      <div className="grid md:grid-cols-[320px_1fr]">
        <div className="grid content-start gap-4 px-[18px] py-4">
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-semibold text-mute">{t("share.format")}</legend>
            <Option label={t("share.html")} hint={t("share.htmlHint")}>
              <input type="radio" name="fmt" className="mt-1" checked={opts.format === "html"} onChange={() => set({ format: "html" })} />
            </Option>
            <Option label={t("share.md")}>
              <input type="radio" name="fmt" className="mt-1" checked={opts.format === "md"} onChange={() => set({ format: "md" })} />
            </Option>
          </fieldset>

          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-[13px] font-semibold text-mute">{t("share.include")}</legend>
            <Option label={t("share.whole")}>
              <input type="radio" name="scope" className="mt-1" checked={opts.scope === "all"} onChange={() => set({ scope: "all" })} />
            </Option>
            <Option label={t("share.selected", { count: opts.message_ids.length })}>
              <input
                type="radio"
                name="scope"
                className="mt-1"
                checked={opts.scope === "selected"}
                onChange={() => set({ scope: "selected" })}
              />
            </Option>
            {opts.scope === "selected" && (
              <ul className="ml-6 grid max-h-44 gap-1 overflow-auto rounded-md border border-line p-2" aria-label={t("share.pick")}>
                {messages.map((m) => (
                  <li key={m.id}>
                    <label className="flex items-start gap-2 text-[12.5px]">
                      <input type="checkbox" className="mt-0.5" checked={opts.message_ids.includes(m.id)} onChange={() => toggle(m.id)} />
                      <span className="line-clamp-2 wrap-anywhere">
                        <b>{m.role === "user" ? t("search.role.user") : (m.model ?? t("search.role.assistant"))}: </b>
                        {m.content}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <Option label={t("share.system")}>
              <input type="checkbox" className="mt-1" checked={opts.include_system} onChange={(e) => set({ include_system: e.target.checked })} />
            </Option>
            <Option label={t("share.versions")}>
              <input type="checkbox" className="mt-1" checked={opts.include_versions} onChange={(e) => set({ include_versions: e.target.checked })} />
            </Option>
            <Option label={t("share.meta")}>
              <input type="checkbox" className="mt-1" checked={opts.show_meta} onChange={(e) => set({ show_meta: e.target.checked })} />
            </Option>
            <Option label={t("share.redact")}>
              <input type="checkbox" className="mt-1" checked={opts.redact} onChange={(e) => set({ redact: e.target.checked })} />
            </Option>
            <Option label={t("share.images")} hint={t("share.imagesHint")}>
              <input type="checkbox" className="mt-1" checked={opts.include_images} onChange={(e) => set({ include_images: e.target.checked })} />
            </Option>
            {opts.include_images && (
              <Option label={t("share.stripMetadata")} hint={t("share.stripMetadataHint")}>
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={opts.strip_image_metadata}
                  onChange={(e) => set({ strip_image_metadata: e.target.checked })}
                />
              </Option>
            )}
          </fieldset>

          <ErrorBanner tone="info">{t("share.redactWarning")}</ErrorBanner>
        </div>

        <div className="flex min-h-[320px] flex-col gap-2 border-t border-line bg-bg px-[18px] py-4 md:border-t-0 md:border-l">
          <h3 className="text-[13px] font-semibold text-mute">{t("share.preview")}</h3>
          {nothingSelected && <p className="text-mute">{t("share.pickHint")}</p>}
          {preview.isError && <ErrorBanner>{errorMessage(t, preview.error)}</ErrorBanner>}
          {!nothingSelected &&
            preview.data &&
            (opts.format === "html" && preview.data.mime === "text/html" ? (
              // sandbox="" runs no scripts and isolates the page, even though it has none
              <iframe
                title={t("share.preview")}
                sandbox=""
                srcDoc={preview.data.content}
                className="min-h-[300px] w-full flex-1 rounded-lg border border-line bg-panel"
              />
            ) : (
              <pre className="min-h-[300px] flex-1 overflow-auto rounded-lg border border-line bg-panel p-3 text-[12.5px] whitespace-pre-wrap wrap-anywhere">
                {preview.data.content}
              </pre>
            ))}
        </div>
      </div>
    </DialogContent>
  );
}
