// Blind human rating. One person rates two hidden answers at a time (A, B or a
// tie); the models are named only after the session is finished. The summary counts finished
// sessions: win rates, votes and how often two raters agreed.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type BlindState, exportBlind, useBlindActions, useBlindOverview, useBlindSession } from "@/api/evals";
import { saveFile } from "@/api/io";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";

const RATER_KEY = "blindRater";

function savedRater(): string {
  try {
    return localStorage.getItem(RATER_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Start a session, open an unfinished one, and the results of the finished ones. */
export function BlindRating({ runId, models, onOpen }: { runId: string; models: number; onOpen: (sid: string) => void }) {
  const { t, i18n } = useTranslation();
  const overview = useBlindOverview(models >= 2 ? runId : null);
  const actions = useBlindActions();
  const [rater, setRater] = useState(savedRater);
  if (models < 2 || !overview.data) return null;
  const { summary, sessions, pairs } = overview.data;
  const n = (v: number | null) => (v == null ? "—" : `${formatNumber(v, i18n.language, 1)}%`);
  const start = () => {
    try {
      localStorage.setItem(RATER_KEY, rater.trim());
    } catch {
      // private window: the name is typed again next time
    }
    actions.start.mutate({ runId, rater: rater.trim() }, { onSuccess: (s) => onOpen(s.id) });
  };
  return (
    <Card className="grid gap-2 text-[12.5px]" role="region" aria-label={t("blind.title")}>
      <CardTitle>{t("blind.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("blind.intro", { count: pairs })}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-48" aria-label={t("blind.rater")} placeholder={t("blind.rater")} maxLength={60} value={rater} onChange={(e) => setRater(e.target.value)} />
        <Button variant="primary" disabled={!rater.trim() || pairs === 0 || actions.start.isPending} onClick={start}>
          {t("blind.start")}
        </Button>
      </div>
      {actions.start.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.start.error)}</p>}
      {sessions.length > 0 && (
        <ul className="grid gap-1">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{s.rater}</span>
              <span className="text-mute">{formatDateTime(s.created_at, i18n.language)}</span>
              <span className="text-mute">{s.finished_at ? t("blind.finishedVotes", { count: s.votes }) : t("blind.openVotes", { votes: s.votes, total: pairs })}</span>
              {!s.finished_at && (
                <Button size="sm" onClick={() => onOpen(s.id)}>
                  {t("blind.continue")}
                </Button>
              )}
              <Button size="sm" variant="danger" onClick={() => actions.remove.mutate(s.id)}>
                {t("blind.delete")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {summary.votes > 0 && (
        <div className="grid gap-1">
          <div className="overflow-x-auto">
            <table className="w-full max-[899px]:min-w-[560px]">
              <thead className="text-mute">
                <tr>
                  <th className="px-2 py-1 text-left">{t("stats.model")}</th>
                  <th className="px-2 py-1 text-right">{t("blind.winRate")}</th>
                  <th className="px-2 py-1 text-right">{t("blind.wins")}</th>
                  <th className="px-2 py-1 text-right">{t("blind.ties")}</th>
                  <th className="px-2 py-1 text-right">{t("blind.losses")}</th>
                </tr>
              </thead>
              <tbody>
                {summary.models.map((m) => (
                  <tr key={m.model} className="border-t border-line">
                    <td className="px-2 py-1 wrap-anywhere">{m.model}</td>
                    <td className="px-2 py-1 text-right">{n(m.win_rate)}</td>
                    <td className="px-2 py-1 text-right">{m.wins}</td>
                    <td className="px-2 py-1 text-right">{m.ties}</td>
                    <td className="px-2 py-1 text-right">{m.losses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <span className="text-mute">
            {t("blind.totals", { votes: summary.votes, sessions: summary.sessions })}{" "}
            {summary.agreement ? t("blind.agreement", { percent: n(summary.agreement.percent), pairs: summary.agreement.pairs }) : t("blind.noAgreement")}
          </span>
          {summary.votes < summary.few_votes && <span className="text-warn wrap-anywhere">{t("blind.fewVotes", { count: summary.few_votes })}</span>}
          <div>
            <Button size="sm" onClick={() => void exportBlind(runId).then(saveFile)}>
              {t("blind.export")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

/** The rating itself: the question and two unnamed answers. Shown instead of the run's results. */
export function BlindSession({ sid, onClose }: { sid: string; onClose: () => void }) {
  const { t } = useTranslation();
  const state = useBlindSession(sid).data;
  const actions = useBlindActions();
  if (!state) return null;
  const busy = actions.vote.isPending || actions.finish.isPending;
  const vote = (choice: "a" | "b" | "tie") => state.next && actions.vote.mutate({ sid, key: state.next.key, choice });
  return (
    <Card className="grid gap-2 text-[12.5px]" role="region" aria-label={t("blind.title")}>
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle className="flex-1">{t("blind.sessionTitle", { rater: state.rater })}</CardTitle>
        <span className="text-mute" role="status">
          {t("blind.progress", { done: state.done, total: state.total })}
        </span>
      </div>
      {state.finished ? (
        <Reveal state={state} />
      ) : state.next ? (
        <>
          <p className="font-semibold whitespace-pre-wrap wrap-anywhere">{state.next.prompt}</p>
          <div className="grid gap-2 md:grid-cols-2">
            {(["a", "b"] as const).map((side) => (
              <div key={side} className="grid content-start gap-1 rounded-md border border-line p-2">
                <span className="font-semibold">{t(`blind.answer.${side}`)}</span>
                <p className="max-h-80 overflow-auto whitespace-pre-wrap wrap-anywhere">{state.next?.[side]}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("blind.which")}>
            <Button disabled={busy} onClick={() => vote("a")}>
              {t("blind.pick.a")}
            </Button>
            <Button disabled={busy} onClick={() => vote("tie")}>
              {t("blind.pick.tie")}
            </Button>
            <Button disabled={busy} onClick={() => vote("b")}>
              {t("blind.pick.b")}
            </Button>
          </div>
        </>
      ) : (
        <p>{t("blind.allDone")}</p>
      )}
      {(actions.vote.isError || actions.finish.isError) && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.vote.error ?? actions.finish.error)}</p>}
      <div className="flex flex-wrap gap-2">
        {!state.finished && (
          <Button variant="primary" disabled={busy || state.done === 0} onClick={() => actions.finish.mutate(sid)}>
            {t("blind.finish")}
          </Button>
        )}
        <Button variant="ghost" onClick={onClose}>
          {state.finished ? t("blind.close") : t("blind.later")}
        </Button>
      </div>
    </Card>
  );
}

function Reveal({ state }: { state: BlindState }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-1">
      <p>{t("blind.revealed")}</p>
      <ul className="grid gap-0.5 ps-3">
        {(state.votes ?? []).map((v, i) => (
          <li key={i} className="list-disc wrap-anywhere">
            {t(`blind.voteLine.${v.choice}`, { a: v.model_a, b: v.model_b })}
          </li>
        ))}
      </ul>
    </div>
  );
}
