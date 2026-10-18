import { useTranslation } from "react-i18next";
import { errorText } from "@/api/client";
import { useOcr, useOcrSetup } from "@/api/ocr";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { CancelDownload } from "@/components/ui/CancelDownload";

/** Settings › System: reading scanned PDFs and photos of pages (Phase 14 item 114). Three parts,
 * each with a button: Tesseract (its own installer), the language files, and the PDF renderer. */
export function OcrCard() {
  const { t } = useTranslation();
  const status = useOcr().data;
  const { languages, install } = useOcrSetup();
  if (!status) return null;
  const busy = status.setup.state === "languages" || status.setup.state === "installer";
  const langsReady = status.languages.length === status.needed.length;
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("ocr.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("ocr.intro")}</p>
      {status.ready && status.pdf ? (
        <p className="text-ok" role="status">
          {t("ocr.ready")}
        </p>
      ) : null}
      <ul className="grid gap-2">
        <li className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1 wrap-anywhere">
            {status.tesseract ? t("ocr.tesseractFound", { path: status.tesseract }) : t("ocr.tesseractMissing")}
          </span>
          {!status.tesseract && (
            <Button size="sm" variant="primary" disabled={busy || install.isPending} onClick={() => install.mutate()}>
              {t("ocr.install", { mb: status.installer_mb })}
            </Button>
          )}
        </li>
        <li className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 flex-1">{langsReady ? t("ocr.languagesReady") : t("ocr.languagesMissing")}</span>
          {!langsReady && (
            <Button size="sm" variant="primary" disabled={busy || languages.isPending} onClick={() => languages.mutate()}>
              {t("ocr.downloadLanguages", { mb: status.languages_mb })}
            </Button>
          )}
        </li>
        {!status.pdf && (
          <li className="grid gap-1">
            <span>{t("ocr.pdfMissing")}</span>
            <ExtraInstall name="ocr" />
          </li>
        )}
      </ul>
      {busy && (
        <div>
          <CancelDownload url="/api/ocr/cancel" refresh={[["ocr"]]} />
        </div>
      )}
      {status.setup.state === "installer" && (
        <p role="status" className="text-mute">
          {t("ocr.installerOpening")}
        </p>
      )}
      {status.setup.state === "languages" && (
        <p role="status" className="text-mute">
          {t("ocr.downloading")}
        </p>
      )}
      {status.setup.state === "error" && status.setup.error && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorText(t, status.setup.error)}
        </p>
      )}
    </Card>
  );
}
