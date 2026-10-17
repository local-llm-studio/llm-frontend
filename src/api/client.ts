// Thin fetch wrapper. The backend returns errors as {"error": {"code", "params"}};
// the UI turns the code into translated text (see errorMessage).
import type { TFunction } from "i18next";

export class ApiError extends Error {
  readonly code: string;
  readonly params: Record<string, unknown>;
  readonly status: number;

  constructor(code: string, params: Record<string, unknown> = {}, status = 0) {
    super(code);
    this.code = code;
    this.params = params;
    this.status = status;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError("NETWORK");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const err = body?.error;
    throw new ApiError(err?.code ?? "UNKNOWN", err?.params ?? { code: res.status }, res.status);
  }
  return (await res.json()) as T;
}

export function errorMessage(t: TFunction, err: unknown): string {
  if (err instanceof ApiError) return errorText(t, err.code, err.params);
  return t("errors.UNKNOWN", { code: "?" });
}

/** Translated text for an error code. Provider ids in params are shown by display name. */
export function errorText(t: TFunction, code: string, params: Record<string, unknown> = {}): string {
  const p: Record<string, unknown> = { ...params };
  if (typeof p.provider === "string") p.provider = t(`providers.${p.provider}`, { defaultValue: p.provider });
  // Why a path or app was refused (e.g. "outside_roots"), as a sentence.
  // (always set: a message that has {{reasonText}} must not show the placeholder when there is no reason)
  p.reasonText = typeof p.reason === "string" ? t(`errors.reasons.${p.reason}`, { ...p, defaultValue: "" }) : "";
  return t(`errors.${code}`, { ...p, defaultValue: t("errors.UNKNOWN", { code }) });
}
