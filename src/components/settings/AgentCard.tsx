import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { type AgentSettings, type AgentStatus, useAgent, useInstallBrowser, useUpdateAgent } from "@/api/agent";
import { errorText } from "@/api/client";
import { errorMessage } from "@/api/client";
import { TierPill } from "@/components/agent/parts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CancelDownload } from "@/components/ui/CancelDownload";

const STEPS = [2, 4, 8, 12, 16, 20];
const POLICY_CHOICES = { T0: ["ask", "auto"], T1: ["ask", "chat"], T2: ["ask", "chat_folder"] } as const;

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <>
      <label htmlFor={htmlFor} className="wrap-anywhere">
        {label}
      </label>
      <div className="min-w-0">{children}</div>
    </>
  );
}

/** Settings → Agent: the master switch (kill switch), allowed folders, apps and per-tier policy.
 * Every change is checked by the backend; its error is shown under the card. */
export function AgentCard() {
  const { t } = useTranslation();
  const agent = useAgent();
  const update = useUpdateAgent();
  const installBrowser = useInstallBrowser();
  const [folder, setFolder] = useState("");
  const [appName, setAppName] = useState("");
  const [appPath, setAppPath] = useState("");
  const [spotifyId, setSpotifyId] = useState<string | null>(null);
  const [spotifySecret, setSpotifySecret] = useState("");
  const [guarded, setGuarded] = useState("");
  const data = agent.data;
  if (!data) return null;
  const s = data.settings;
  const save = (changes: Partial<AgentSettings>, onSuccess?: () => void) => update.mutate(changes, { onSuccess });

  return (
    <Card className="settings-form">
      <CardTitle className="col-span-full">{t("agent.settingsTitle")}</CardTitle>
      <p className="col-span-full text-[12.5px] text-mute wrap-anywhere">{t("agent.settingsIntro")}</p>
      {data.elevated && (
        <p role="alert" className="col-span-full rounded-md border border-rec px-2.5 py-1.5 text-[12.5px] text-rec">
          {t("errors.AGENT_ADMIN_REFUSED")}
        </p>
      )}

      <Row label={t("agent.master")} htmlFor="ag-on">
        <label className="flex items-center gap-1.5">
          <input
            id="ag-on"
            type="checkbox"
            checked={s.enabled}
            disabled={data.elevated && !s.enabled}
            onChange={(e) => save({ enabled: e.target.checked })}
          />
          <span className="wrap-anywhere">{t("agent.masterHint")}</span>
        </label>
      </Row>

      <h4 className="settings-group">{t("settingsGroups.reach")}</h4>
      <Row label={t("agent.roots")} htmlFor="ag-root">
        <div className="grid gap-1.5">
          {s.roots.length === 0 && <span className="text-[12.5px] text-mute">{t("agent.noRoots")}</span>}
          {s.roots.map((r) => (
            <div key={r} className="flex items-center gap-2">
              <code className="min-w-0 flex-1 text-xs wrap-anywhere">{r}</code>
              <Button size="sm" variant="danger" onClick={() => save({ roots: s.roots.filter((x) => x !== r) })}>
                {t("agent.remove")}
              </Button>
            </div>
          ))}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (folder.trim()) save({ roots: [...s.roots, folder.trim()] }, () => setFolder(""));
            }}
          >
            <Input
              id="ag-root"
              className="min-w-0 flex-1"
              placeholder={t("agent.rootPlaceholder")}
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
            />
            <Button type="submit" disabled={!folder.trim() || update.isPending}>
              {t("agent.add")}
            </Button>
          </form>
          <span className="text-[12.5px] text-mute">{t("agent.rootsHint")}</span>
        </div>
      </Row>

      <Row label={t("agent.apps")} htmlFor="ag-app-name">
        <div className="grid gap-1.5">
          {s.apps.length === 0 && <span className="text-[12.5px] text-mute">{t("agent.noApps")}</span>}
          {s.apps.map((a) => (
            <div key={a.id} className="flex items-center gap-2">
              <span className="font-semibold">{a.name}</span>
              <code className="min-w-0 flex-1 text-xs text-mute wrap-anywhere">{a.path}</code>
              <Button size="sm" variant="danger" onClick={() => save({ apps: s.apps.filter((x) => x.id !== a.id) })}>
                {t("agent.remove")}
              </Button>
            </div>
          ))}
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save({ apps: [...s.apps, { id: "", name: appName.trim(), path: appPath.trim() }] }, () => {
                setAppName("");
                setAppPath("");
              });
            }}
          >
            <Input
              id="ag-app-name"
              className="w-36"
              aria-label={t("agent.appName")}
              placeholder={t("agent.appName")}
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
            />
            <Input
              className="min-w-0 flex-1"
              aria-label={t("agent.appPath")}
              placeholder={t("agent.appPathPlaceholder")}
              value={appPath}
              onChange={(e) => setAppPath(e.target.value)}
            />
            <Button type="submit" disabled={!appName.trim() || !appPath.trim() || update.isPending}>
              {t("agent.add")}
            </Button>
          </form>
        </div>
      </Row>

      <h4 className="settings-group">{t("settingsGroups.tiers")}</h4>
      {(["T0", "T1", "T2"] as const).map((tier) => (
        <Row key={tier} label={t(`agent.tier.${tier}`)} htmlFor={`ag-${tier}`}>
          <div className="flex flex-wrap items-center gap-2">
            <TierPill tier={tier} />
            <Select
              id={`ag-${tier}`}
              value={s.policy[tier]}
              onChange={(e) => save({ policy: { ...s.policy, [tier]: e.target.value } })}
            >
              {POLICY_CHOICES[tier].map((p) => (
                <option key={p} value={p}>
                  {t(`agent.policy.${p}`)}
                </option>
              ))}
            </Select>
            <span className="text-[12.5px] text-mute wrap-anywhere">{t(`agent.tierHint.${tier}`)}</span>
          </div>
        </Row>
      ))}
      <Row label={t("agent.tier.T3")}>
        <div className="flex flex-wrap items-center gap-2">
          <TierPill tier="T3" />
          <span className="text-[12.5px] wrap-anywhere">{t("agent.policy.always")}</span>
        </div>
      </Row>

      <h4 className="settings-group">{t("settingsGroups.limits")}</h4>
      <Row label={t("agent.maxSteps")} htmlFor="ag-steps">
        <div className="flex flex-wrap items-center gap-2">
          <Select id="ag-steps" value={s.max_steps} onChange={(e) => save({ max_steps: Number(e.target.value) })}>
            {[...new Set([...STEPS, s.max_steps])].sort((a, b) => a - b).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
          <span className="text-[12.5px] text-mute wrap-anywhere">{t("agent.maxStepsHint")}</span>
        </div>
      </Row>

      <Row label={t("agent.taskLimits")} htmlFor="ag-task-steps">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <Select id="ag-task-steps" aria-label={t("agent.taskSteps")} value={s.max_task_steps} onChange={(e) => save({ max_task_steps: Number(e.target.value) })}>
            {[...new Set([25, 50, 100, 150, 200, s.max_task_steps])].sort((a, b) => a - b).map((n) => (
              <option key={n} value={n}>
                {t("agent.taskStepsValue", { count: n })}
              </option>
            ))}
          </Select>
          <Select aria-label={t("agent.taskMinutes")} value={s.max_task_minutes} onChange={(e) => save({ max_task_minutes: Number(e.target.value) })}>
            {[...new Set([15, 30, 60, 120, 240, 480, s.max_task_minutes])].sort((a, b) => a - b).map((n) => (
              <option key={n} value={n}>
                {t("agent.taskMinutesValue", { count: n })}
              </option>
            ))}
          </Select>
          <Select aria-label={t("agent.readyPercent")} value={s.ready_percent} onChange={(e) => save({ ready_percent: Number(e.target.value) })}>
            {[...new Set([60, 70, 80, 90, 100, s.ready_percent])].sort((a, b) => a - b).map((n) => (
              <option key={n} value={n}>
                {t("agent.readyPercentValue", { value: n })}
              </option>
            ))}
          </Select>
          <span className="text-mute wrap-anywhere">{t("agent.taskLimitsHint")}</span>
        </div>
      </Row>

      <h4 className="settings-group">{t("settingsGroups.tools")}</h4>
      <Row label={t("agent.runCommand")} htmlFor="ag-cmd">
        <label className="flex items-start gap-1.5">
          <input
            id="ag-cmd"
            type="checkbox"
            className="mt-0.5"
            checked={s.run_command}
            onChange={(e) => save({ run_command: e.target.checked })}
          />
          <span className="text-[12.5px] wrap-anywhere">
            <span className="block text-warn">{t("agent.runCommandWarning")}</span>
            <span className="block text-mute">{t("agent.runCommandHint")}</span>
          </span>
        </label>
      </Row>

      <Row label={t("agent.browser")} htmlFor="ag-browser">
        <BrowserSetting
          on={!!s.browser}
          status={agent.data?.browser}
          onChange={(browser) => save({ browser })}
          install={() => installBrowser.mutate()}
          installing={installBrowser.isPending}
        />
      </Row>

      <Row label={t("agent.spotify")} htmlFor="ag-spotify-id">
        <form
          className="grid gap-1.5 text-[12.5px]"
          onSubmit={(e) => {
            e.preventDefault();
            // the secret is sent only when typed: the backend never sends it back
            const changes: Partial<AgentSettings> = { spotify_client_id: (spotifyId ?? s.spotify_client_id).trim() };
            if (spotifySecret.trim()) changes.spotify_client_secret = spotifySecret.trim();
            save(changes, () => {
              setSpotifyId(null);
              setSpotifySecret("");
            });
          }}
        >
          <div className="flex flex-wrap gap-2">
            <Input
              id="ag-spotify-id"
              className="min-w-0 flex-1"
              aria-label={t("agent.spotifyId")}
              placeholder={t("agent.spotifyId")}
              autoComplete="off"
              value={spotifyId ?? s.spotify_client_id}
              onChange={(e) => setSpotifyId(e.target.value)}
            />
            <Input
              type="password"
              className="min-w-0 flex-1"
              aria-label={t("agent.spotifySecret")}
              placeholder={s.spotify_secret_set ? t("agent.spotifySecretSet") : t("agent.spotifySecret")}
              autoComplete="off"
              value={spotifySecret}
              onChange={(e) => setSpotifySecret(e.target.value)}
            />
            <Button type="submit" disabled={update.isPending || (spotifyId === null && !spotifySecret.trim())}>
              {t("common.save")}
            </Button>
            {(s.spotify_client_id || s.spotify_secret_set) && (
              <Button
                type="button"
                variant="danger"
                onClick={() => save({ spotify_client_id: "", spotify_client_secret: "" })}
              >
                {t("agent.remove")}
              </Button>
            )}
          </div>
          <span className="text-mute wrap-anywhere">{t("agent.spotifyHint")}</span>
        </form>
      </Row>

      {!data.extra.installed && (
        <Row label={t("agent.tools.delete")}>
          <div className="grid gap-1 text-[12.5px]">
            <span className="text-warn">{t("agent.extraMissing")}</span>
            <ExtraInstall name="agent" command={data.extra.install_command} />
          </div>
        </Row>
      )}

      <h4 className="settings-group">{t("settingsGroups.safety")}</h4>
      <Row label={t("agent.protected")} htmlFor="ag-protect">
        <div className="grid gap-1.5 text-[12.5px]">
          <details>
            <summary className="cursor-pointer text-mute">{t("agent.protectedHint", { count: data.protected.length })}</summary>
            <ul className="mt-1 grid gap-1">
              {(data.protected_items ?? data.protected.map((path) => ({ path, kind: "locked" as const, on: true }))).map((item) => (
                <li key={item.path} className="flex items-center gap-2">
                  <code className={cn("min-w-0 flex-1 text-xs wrap-anywhere", !item.on && "text-mute line-through")}>
                    {item.path}
                  </code>
                  {item.kind === "locked" && <span className="text-mute">{t("agent.protectedLocked")}</span>}
                  {item.kind === "builtin" && (
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={item.on}
                        aria-label={t("agent.protectedOn", { path: item.path })}
                        onChange={(e) =>
                          save({
                            protected_off: e.target.checked
                              ? (s.protected_off ?? []).filter((p) => p !== item.path)
                              : [...(s.protected_off ?? []), item.path],
                          })
                        }
                      />
                      {t("agent.protectedOnLabel")}
                    </label>
                  )}
                  {item.kind === "user" && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => save({ protected_extra: (s.protected_extra ?? []).filter((p) => p !== item.path) })}
                    >
                      {t("agent.remove")}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </details>
          {(s.protected_off ?? []).length > 0 && <span className="text-warn wrap-anywhere">{t("agent.protectedOffWarning")}</span>}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (guarded.trim()) save({ protected_extra: [...(s.protected_extra ?? []), guarded.trim()] }, () => setGuarded(""));
            }}
          >
            <Input
              id="ag-protect"
              className="min-w-0 flex-1"
              aria-label={t("agent.protectedAdd")}
              placeholder={t("agent.protectedPlaceholder")}
              value={guarded}
              onChange={(e) => setGuarded(e.target.value)}
            />
            <Button type="submit" disabled={!guarded.trim() || update.isPending}>
              {t("agent.add")}
            </Button>
          </form>
        </div>
      </Row>

      {update.isError && (
        <p role="alert" className="col-span-full text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </p>
      )}
    </Card>
  );
}

/** T-22: the agent's own browser. Off by default; needs the `browser` extra
 * (Playwright) and its headless Chromium, both installed here with buttons. */
function BrowserSetting({
  on,
  status,
  onChange,
  install,
  installing,
}: {
  on: boolean;
  status: AgentStatus["browser"];
  onChange: (on: boolean) => void;
  install: () => void;
  installing: boolean;
}) {
  const { t } = useTranslation();
  const busy = installing || status?.state === "installing";
  return (
    <div className="grid gap-1.5 text-[12.5px]">
      <label className="flex items-start gap-1.5">
        <input id="ag-browser" type="checkbox" className="mt-0.5" checked={on} onChange={(e) => onChange(e.target.checked)} />
        <span className="wrap-anywhere">
          <span className="block">{t("agent.browserHint")}</span>
          <span className="block text-warn">{t("agent.browserWarning")}</span>
        </span>
      </label>
      {status && !status.playwright && <ExtraInstall name="browser" />}
      {status?.playwright && !status.chromium && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" disabled={busy} onClick={install}>
            {t("agent.browserInstall")}
          </Button>
          {busy && <span role="status">{t("agent.browserInstalling")}</span>}
          {status?.state === "installing" && <CancelDownload url="/api/agent/browser/cancel" refresh={[["agent"]]} />}
        </div>
      )}
      {status?.chromium && <span className="text-ok">{t("agent.browserReady")}</span>}
      {status?.state === "error" && status.error && (
        <p role="alert" className="text-rec">
          {errorText(t, status.error)}
        </p>
      )}
    </div>
  );
}
