import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage, errorText } from "@/api/client";
import { type Pairing, useRemote, useRemoteActions } from "@/api/remote";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";

/** Settings › System: use the app from a phone on the same Wi-Fi (Phase 14 item 115, T-21). Off by
 * default; a phone pairs once by scanning a QR code; paired phones can be removed at once. */
export function PhoneCard() {
  const { t, i18n } = useTranslation();
  const status = useRemote().data;
  const { start, stop, pairing, remove } = useRemoteActions();
  const [qr, setQr] = useState<Pairing | null>(null);
  const [left, setLeft] = useState(0);

  // the code works for a few minutes only: count down, then hide it
  useEffect(() => {
    if (!qr) return;
    const until = Date.now() + qr.expires_in * 1000;
    const timer = setInterval(() => {
      const s = Math.max(0, Math.round((until - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setQr(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [qr]);

  if (!status) return null;
  const busy = start.isPending || stop.isPending;
  const failed = start.error ?? stop.error ?? pairing.error;
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("phone.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("phone.intro")}</p>
      {!status.extra_installed ? (
        <ExtraInstall name="remote" />
      ) : (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={status.running}
            disabled={busy}
            onChange={(e) => (e.target.checked ? start.mutate() : (setQr(null), stop.mutate()))}
          />
          {t("phone.enable")}
        </label>
      )}
      {status.running && status.url && (
        <div className="grid gap-2">
          <p role="status">{t("phone.on", { url: status.url })}</p>
          <ol className="list-decimal grid gap-1 ps-5 text-mute wrap-anywhere">
            <li>{t("phone.step1")}</li>
            <li>{t("phone.step2")}</li>
            <li>{t("phone.step3", { url: `${status.url}/remote-ca.crt` })}</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" disabled={pairing.isPending} onClick={() =>
                pairing.mutate(undefined, {
                  onSuccess: (p) => {
                    setLeft(p.expires_in);
                    setQr(p);
                  },
                })
              }>
              {t("phone.pair")}
            </Button>
          </div>
          {qr && (
            <figure className="grid justify-items-start gap-1">
              {/* the QR code comes from the app itself; shown as a picture, never as page markup */}
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.qr_svg)}`}
                alt={t("phone.qrAlt")}
                className="size-56 rounded-md bg-white p-1"
              />
              <figcaption className="text-mute">{t("phone.qrLeft", { seconds: left })}</figcaption>
            </figure>
          )}
          {status.ca_fingerprint && (
            <p className="text-xs text-mute wrap-anywhere">{t("phone.fingerprint", { fingerprint: status.ca_fingerprint })}</p>
          )}
          <p className="text-xs text-mute wrap-anywhere">{t("phone.firewall")}</p>
        </div>
      )}
      {status.devices.length > 0 && (
        <section className="grid gap-1">
          <h4 className="font-semibold">{t("phone.devices")}</h4>
          <ul className="grid gap-1">
            {status.devices.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2 py-1">
                <span className="font-semibold">{d.name}</span>
                <span className="text-mute">
                  {d.last_seen
                    ? t("phone.lastSeen", { when: formatDateTime(d.last_seen, i18n.language) })
                    : t("phone.paired", { when: formatDateTime(d.created_at, i18n.language) })}
                </span>
                <Button size="sm" variant="danger" className="ms-auto" disabled={remove.isPending} onClick={() => remove.mutate(d.id)}>
                  {t("phone.remove")}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {status.error && !status.running && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorText(t, status.error)}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, failed)}
        </p>
      )}
    </Card>
  );
}
