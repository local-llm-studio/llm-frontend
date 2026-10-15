import { useTranslation } from "react-i18next";

const PARTS = [
  { key: "train", fill: "bg-series-1" },
  { key: "val", fill: "bg-series-2" },
  { key: "test", fill: "bg-mute" },
] as const;

/** How the last prepared data was split into train / val / test, as a bar with counts. */
export function SplitBar({ counts }: { counts: Record<string, number> }) {
  const { t } = useTranslation();
  const n = { train: counts.train ?? 0, val: counts.val ?? 0, test: counts.test ?? 0 };
  const total = n.train + n.val + n.test;
  if (total === 0) return null;
  return (
    <div className="grid gap-1" role="group" aria-label={t("myai.data.lastSplit", n)}>
      {/* gap-0.5 leaves a thin line of the panel between the parts */}
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {PARTS.filter((p) => n[p.key] > 0).map((p) => (
          <span key={p.key} className={p.fill} style={{ flexGrow: n[p.key], flexBasis: 0 }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-mute">
        {PARTS.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span aria-hidden className={`inline-block size-2 rounded-sm ${p.fill}`} />
            {t(`myai.data.split.${p.key}`, { n: n[p.key] })}
          </li>
        ))}
      </ul>
    </div>
  );
}
