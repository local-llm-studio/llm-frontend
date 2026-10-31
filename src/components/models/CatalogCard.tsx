import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type CatalogModel, catalogKey, useCatalogDownload, useCatalogSearch, useRecommended, useRepoFiles } from "@/api/catalog";
import { errorMessage } from "@/api/client";
import { useSystem } from "@/api/system";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatGB, formatNumber } from "@/lib/format";
import { useUi } from "@/stores/ui";

const TAG_TONE: Record<string, "ok" | "warn" | "default"> = { th: "ok", sea: "ok", multilingual: "ok", large: "warn" };

/** What a model is for: the category chips above the list. Pictures and video are made by other
 * programs on this PC (not chat models), so those two point to where they are set up. */
const CATEGORIES = ["all", "languages", "code", "vision", "agent", "small", "embedding", "pictures", "video"] as const;
type Category = (typeof CATEGORIES)[number];

export function inCategory(m: CatalogModel, c: Category): boolean {
  if (c === "all") return true;
  if (c === "embedding") return m.kind === "embedding";
  if (m.kind === "embedding") return false;
  if (c === "languages") return m.tags.some((t) => t === "multilingual" || t === "th" || t === "sea");
  const tag = { code: "code", vision: "vision", agent: "tools", small: "small" }[c as string];
  return !!tag && m.tags.includes(tag);
}

/** Models you can download with one click (a checked list), or found by searching Hugging Face. */
export function CatalogCard({ provider }: { provider: ProviderName }) {
  const { t, i18n } = useTranslation();
  const recommended = useRecommended(provider);
  const download = useCatalogDownload();
  const system = useSystem().data;
  const gpu = system?.gpu;
  const disk = system?.disks.find((d) => d.label === provider);
  const free = disk?.status === "ok" ? disk.free_bytes : null;
  const vram = gpu?.status === "ok" ? gpu.vram_total_bytes : null;
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const shown = (recommended.data?.models ?? []).filter((m) => inCategory(m, category));
  const gb = (b: number) => formatGB(b, i18n.language);
  const get = (repo: string, quantization?: string) => download.mutate({ provider, repo, quantization });
  const getEntry = (m: CatalogModel) =>
    m.model ? download.mutate({ provider, model: m.model }) : get(m.repo ?? "", m.quant);

  return (
    <Card className="grid gap-3 text-[12.5px]">
      <CardTitle>{t("catalog.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("catalog.intro")}</p>
      {download.isError && <p role="alert" className="text-rec wrap-anywhere">{errorMessage(t, download.error)}</p>}
      {download.isSuccess && <p role="status" className="text-ok">{t("catalog.started")}</p>}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("catalog.categoriesLabel")}>
        {CATEGORIES.map((c) => (
          <Button key={c} size="sm" variant={category === c ? "primary" : "default"} aria-pressed={category === c} onClick={() => setCategory(c)}>
            {t(`catalog.categories.${c}`)}
          </Button>
        ))}
      </div>
      {category === "pictures" || category === "video" ? (
        <div className="grid justify-items-start gap-1.5 rounded-md border border-line p-2.5">
          <span className="wrap-anywhere">{t(`catalog.elsewhere.${category}`)}</span>
          <Button
            size="sm"
            variant="primary"
            onClick={() =>
              category === "video" ? useUi.getState().setPage("video") : useUi.getState().openSettings("system")
            }
          >
            {t(`catalog.elsewhereOpen.${category}`)}
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2" aria-label={t("catalog.recommended")}>
          {shown.map((m) => (
            <RecommendedRow key={catalogKey(m)} m={m} vram={vram} free={free} gb={gb} busy={download.isPending} onDownload={() => getEntry(m)} />
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap gap-2 border-t border-line pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(draft.trim());
        }}
      >
        <Input
          className="max-w-md flex-1"
          aria-label={t("catalog.search")}
          placeholder={t("catalog.searchPlaceholder")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit" disabled={draft.trim().length < 2}>
          {t("catalog.searchButton")}
        </Button>
      </form>
      <p className="text-mute">
        {t("catalog.searchHint")}
        {provider === "ollama" && ` ${t("catalog.ollamaHfNote")}`}
      </p>
      {query && <SearchResults query={query} free={free} gb={gb} onDownload={get} busy={download.isPending} />}
    </Card>
  );
}

function RecommendedRow({
  m,
  vram,
  free,
  gb,
  busy,
  onDownload,
}: {
  m: CatalogModel;
  vram: number | null;
  free: number | null;
  gb: (b: number) => string;
  busy: boolean;
  onDownload: () => void;
}) {
  const { t } = useTranslation();
  const tooBigForGpu = vram != null && m.size > vram * 0.9;
  const noSpace = free != null && m.size > free;
  return (
    <li className="grid content-start gap-1.5 rounded-xl border border-line bg-panel-2 p-3.5 transition-colors hover:border-acc">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[13px] font-semibold">{m.name}</span>
        <span className="text-mute">{t("models.gb", { value: gb(m.size) })}</span>
        <span className="flex-1" />
        {m.installed ? (
          <Pill tone="ok">{t("catalog.installed")}</Pill>
        ) : (
          <Button size="sm" variant="primary" disabled={busy || noSpace} onClick={onDownload}>
            {t("models.downloadButton")}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        {m.kind === "embedding" && <Pill>{t("catalog.tags.embedding")}</Pill>}
        {m.tags.map((tag) => (
          <Pill key={tag} tone={TAG_TONE[tag] ?? "default"}>
            {t(`catalog.tags.${tag}`)}
          </Pill>
        ))}
      </div>
      <span className="text-mute wrap-anywhere">
        {catalogKey(m)} · {m.license ? t("catalog.license", { license: m.license }) : t("catalog.licenseSeeCard")}
      </span>
      {tooBigForGpu && <span className="text-warn">{t("catalog.tooBigForGpu")}</span>}
      {noSpace && <span className="text-rec">{t("catalog.noSpace")}</span>}
    </li>
  );
}

function SearchResults({
  query,
  free,
  gb,
  busy,
  onDownload,
}: {
  query: string;
  free: number | null;
  gb: (b: number) => string;
  busy: boolean;
  onDownload: (repo: string, quantization?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const results = useCatalogSearch(query);
  const [open, setOpen] = useState<string | null>(null);
  if (results.isLoading) return <p className="text-mute">{t("common.loading")}</p>;
  if (results.isError) return <p className="text-rec">{errorMessage(t, results.error)}</p>;
  if (!results.data?.length) return <p className="text-mute">{t("catalog.noResults")}</p>;
  return (
    <ul className="grid gap-1.5" aria-label={t("catalog.results")}>
      {results.data.map((r) => (
        <li key={r.repo} className="grid gap-1 rounded-xl border border-line bg-panel-2 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 font-semibold wrap-anywhere">{r.repo}</span>
            {r.kind === "embedding" && <Pill>{t("catalog.tags.embedding")}</Pill>}
            <span className="text-mute">
              {t("catalog.downloads", { count: r.downloads ?? 0, value: formatNumber(r.downloads ?? 0, i18n.language, 0) })}
              {r.license && ` · ${r.license}`}
            </span>
            <span className="flex-1" />
            <Button size="sm" onClick={() => setOpen(open === r.repo ? null : r.repo)}>
              {t(open === r.repo ? "catalog.hideFiles" : "catalog.chooseFile")}
            </Button>
          </div>
          {open === r.repo && <FilePicker repo={r.repo} free={free} gb={gb} busy={busy} onDownload={onDownload} />}
        </li>
      ))}
    </ul>
  );
}

function FilePicker({
  repo,
  free,
  gb,
  busy,
  onDownload,
}: {
  repo: string;
  free: number | null;
  gb: (b: number) => string;
  busy: boolean;
  onDownload: (repo: string, quantization?: string) => void;
}) {
  const { t } = useTranslation();
  const files = useRepoFiles(repo);
  const [quant, setQuant] = useState<string | null>(null);
  if (files.isLoading) return <p className="text-mute">{t("common.loading")}</p>;
  if (files.isError) return <p className="text-rec">{errorMessage(t, files.error)}</p>;
  const data = files.data;
  if (!data?.files.length) return <p className="text-mute">{t("catalog.noFiles")}</p>;
  const chosen = quant ?? data.default ?? data.files[0].quantization;
  const size = data.files.find((f) => f.quantization === chosen)?.size ?? 0;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label={t("catalog.file")} value={chosen} onChange={(e) => setQuant(e.target.value)}>
        {data.files.map((f) => (
          <option key={f.quantization} value={f.quantization}>
            {f.quantization} · {t("models.gb", { value: gb(f.size) })}
          </option>
        ))}
      </Select>
      <Button size="sm" variant="primary" disabled={busy || (free != null && size > free)} onClick={() => onDownload(repo, chosen)}>
        {t("models.downloadButton")}
      </Button>
      {data.vision && <Pill>{t("catalog.tags.vision")}</Pill>}
      <span className="text-mute">{data.license ? t("catalog.license", { license: data.license }) : t("catalog.licenseSeeCard")}</span>
      <span className="basis-full text-mute">{t("catalog.quantHint")}</span>
    </div>
  );
}
