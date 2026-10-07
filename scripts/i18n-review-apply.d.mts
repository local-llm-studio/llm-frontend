export function runApply(
  root?: string,
  opts?: { langs?: string[]; dryRun?: boolean; now?: string },
): { ok: boolean; errors: string[]; results: { lang: string; changes: string[] }[]; summaries?: string[] };
