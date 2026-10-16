// Parts shared by Customize › Skills and › Plugins (Phase 13): the Yours/Discover switch, the
// search box and the hidden file picker behind "Import".
import { Search } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type View = "yours" | "discover";

export function ViewSwitch({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const { t } = useTranslation();
  return (
    <div role="group" aria-label={t("customize.view")} className="flex rounded-md border border-line p-0.5">
      {(["yours", "discover"] as const).map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => onChange(v)}
          className={cn("rounded px-2.5 py-1 text-[12.5px]", view === v ? "bg-acc-soft font-semibold" : "text-mute hover:text-ink")}
        >
          {t(`customize.${v}`)}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative min-w-48 flex-1 sm:max-w-xs">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-mute" />
      <Input type="search" className="w-full pl-8" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function ImportButton({ label, accept, onFile }: { label: string; accept: string; onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button onClick={() => input.current?.click()}>{label}</Button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </>
  );
}

/** Words of the query all found in the text (any case). */
export const matches = (text: string, query: string) =>
  query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => text.toLowerCase().includes(w));

/** Files of an import that are left out (never stored or run). */
export function IgnoredFiles({ files }: { files: string[] }) {
  const { t } = useTranslation();
  if (!files.length) return null;
  return (
    <div className="rounded-md border border-line p-2 text-[12.5px]">
      <p className="text-warn wrap-anywhere">{t("skills.ignored", { count: files.length })}</p>
      <ul className="mt-1 max-h-24 list-disc overflow-auto pl-5 font-mono text-[11.5px] text-mute">
        {files.map((f) => (
          <li key={f} className="wrap-anywhere">
            {f}
          </li>
        ))}
      </ul>
    </div>
  );
}
