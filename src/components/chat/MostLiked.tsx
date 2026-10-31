// The installed model of this provider whose answers were rated 👍 most often in your chats (Stats):
// offered under the model choice when it is not the chat's model. Only with enough ratings.
import { useTranslation } from "react-i18next";
import { type Stats, useStats } from "@/api/stats";
import { Button } from "@/components/ui/button";

const MIN_RATED = 5; // fewer ratings than this say little

type ModelRow = Stats["models"][number];

/** The best-liked installed model of `provider`, by share of 👍 (then by how many were rated). */
export function mostLiked(rows: ModelRow[], provider: string, installed: string[], min = MIN_RATED) {
  const rated = rows
    .filter((r) => r.provider === provider && installed.includes(r.model))
    .map((r) => ({ model: r.model, good: r.good ?? 0, rated: (r.good ?? 0) + (r.bad ?? 0) }))
    .filter((r) => r.rated >= min);
  rated.sort((a, b) => b.good / b.rated - a.good / a.rated || b.rated - a.rated);
  const best = rated[0];
  return best ? { model: best.model, share: Math.round((best.good / best.rated) * 100), rated: best.rated } : null;
}

export function MostLiked({ provider, model, installed, onUse }: { provider: string; model: string | null; installed: string[]; onUse: (model: string) => void }) {
  const { t } = useTranslation();
  const rows = useStats({}).data?.models;
  const best = Array.isArray(rows) ? mostLiked(rows, provider, installed) : null;
  if (!best || best.model === model) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-mute" title={t("mostLiked.hint")}>
      <span className="wrap-anywhere">{t("mostLiked.text", { model: best.model, share: best.share, rated: best.rated })}</span>
      <Button size="sm" onClick={() => onUse(best.model)}>
        {t("mostLiked.use")}
      </Button>
    </span>
  );
}
