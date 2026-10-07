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
  if (err instanceof ApiError) {
    const key = `errors.${err.code}`;
    return t(key, { ...err.params, defaultValue: t("errors.UNKNOWN", { code: err.code }) });
  }
  return t("errors.UNKNOWN", { code: "?" });
}
