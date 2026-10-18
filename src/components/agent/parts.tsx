import { useTranslation } from "react-i18next";
import type { Tier, ToolCallRecord, ToolCallStatus } from "@/api/agent";
import { Pill } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const TIER_CLASS: Record<Tier, string> = {
  T0: "border-ok text-ok",
  T1: "border-line text-ink",
  T2: "border-warn text-warn",
  T3: "border-rec text-rec",
};

/** Risk tier, colored from read-only (green) to destructive (red). */
export function TierPill({ tier, long = false }: { tier: Tier; long?: boolean }) {
  const { t } = useTranslation();
  return (
    <Pill className={TIER_CLASS[tier]} title={t(`agent.tierHint.${tier}`)}>
      {long ? `${tier} · ${t(`agent.tier.${tier}`)}` : tier}
    </Pill>
  );
}

const STATUS_TONE: Record<ToolCallStatus, string> = {
  pending: "border-warn text-warn",
  approved: "border-line text-ink",
  running: "border-warn text-warn",
  done: "border-ok text-ok",
  denied: "border-line text-mute",
  expired: "border-line text-mute",
  cancelled: "border-line text-mute",
  failed: "border-rec text-rec",
};

export function StatusPill({ status }: { status: ToolCallStatus }) {
  const { t } = useTranslation();
  return <Pill className={STATUS_TONE[status]}>{t(`agent.status.${status}`)}</Pill>;
}

export function toolName(t: (k: string, o?: Record<string, unknown>) => string, tool: string) {
  return t(`agent.tools.${tool}`, { defaultValue: tool });
}

function value(v: unknown): string {
  if (typeof v === "string") return v;
  return JSON.stringify(v, null, 2);
}

/** What the backend will do (or did): resolved paths, URL, command, diff. Labels for known keys. */
export function PreviewList({ preview, className }: { preview: Record<string, unknown> | null; className?: string }) {
  const { t } = useTranslation();
  // sha256 only lets the backend notice a change after approval; it means nothing to the user.
  const shown = Object.entries(preview ?? {}).filter(([k, v]) => k !== "sha256" && v !== null);
  if (!shown.length) return null;
  return (
    <dl className={cn("grid grid-cols-[max-content_1fr] gap-x-3 gap-y-1", className)}>
      {shown.map(([k, v]) =>
        k === "screenshot" && typeof v === "string" && v.startsWith("data:image/") ? (
          // Phase 14 (T-22): what the agent's browser shows, so the user sees what is clicked
          <div key={k} className="col-span-full">
            <dt className="text-mute">{t("agent.preview.screenshot")}</dt>
            <dd>
              <img src={v} alt={t("agent.preview.screenshot")} className="mt-1 max-h-72 w-full rounded-md border border-line object-contain" />
            </dd>
          </div>
        ) : k === "diff" ? (
          <div key={k} className="col-span-full">
            <dt className="text-mute">{t("agent.preview.diff")}</dt>
            <dd>
              <pre className="mt-1 max-h-60 overflow-auto rounded-md border border-line bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">
                {value(v)}
              </pre>
            </dd>
          </div>
        ) : (
          <div key={k} className="contents">
            <dt className="text-mute">{t(`agent.preview.${k}`, { defaultValue: k })}</dt>
            <dd className="min-w-0 font-mono text-xs whitespace-pre-wrap wrap-anywhere">
              {typeof v === "boolean" ? t(v ? "common.yes" : "common.no") : value(v)}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

export function ArgsBlock({ call }: { call: Pick<ToolCallRecord, "args"> }) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="text-mute">{t("agent.arguments")}</div>
      <pre className="mt-1 max-h-40 overflow-auto rounded-md border border-line bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">
        {JSON.stringify(call.args, null, 2)}
      </pre>
    </div>
  );
}
