// Character-level difference between two short texts (longest common subsequence). Lao and Thai
// have no spaces between words, so words cannot be compared; characters can.

export type DiffPart = { text: string; kind: "same" | "missing" | "extra" };

/** Parts of `heard` compared with `expected`: "missing" is in expected only, "extra" in heard
 * only. Texts longer than `limit` characters are not compared (returns null). */
export function charDiff(expected: string, heard: string, limit = 600): DiffPart[] | null {
  const a = [...expected];
  const b = [...heard];
  if (a.length > limit || b.length > limit) return null;
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const parts: DiffPart[] = [];
  const push = (text: string, kind: DiffPart["kind"]) => {
    const last = parts.at(-1);
    if (last && last.kind === kind) last.text += text;
    else parts.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(a[i], "same");
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push(a[i++], "missing");
    else push(b[j++], "extra");
  }
  while (i < n) push(a[i++], "missing");
  while (j < m) push(b[j++], "extra");
  return parts;
}
