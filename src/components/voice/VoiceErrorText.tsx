import { useTranslation } from "react-i18next";
import { ApiError, errorText } from "@/api/client";

/** Translated voice error, followed by the command to run when the backend sends one. */
export function VoiceErrorText({ error, hideCommand = false }: { error: unknown; hideCommand?: boolean }) {
  const { t } = useTranslation();
  const e = error instanceof ApiError ? error : new ApiError("UNKNOWN", { code: "?" });
  const params: Record<string, unknown> = { ...e.params };
  if (typeof params.language === "string") params.language = t(`voice.langs.${params.language}`);
  return (
    <>
      {errorText(t, e.code, params)}
      {!hideCommand && typeof e.params.command === "string" && (
        <>
          {" "}
          <code className="rounded bg-acc-soft px-1 break-all">{e.params.command}</code>
        </>
      )}
    </>
  );
}
