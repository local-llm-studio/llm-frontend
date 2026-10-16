// Line-level difference between two versions of a canvas (longest common subsequence).

export type LinePart = { text: string; kind: "same" | "added" | "removed" };

/** Lines of `after` compared with `before`; null when the texts are too long to compare. */
export function lineDiff(before: string, after: string, limit = 3000): LinePart[] | null {
  const a = before.split("\n");
  const b = after.split("\n");
  if (a.length > limit || b.length > limit || a.length * b.length > 4_000_000) return null;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: LinePart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      out.push({ text: a[i], kind: "same" });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ text: a[i++], kind: "removed" });
    else out.push({ text: b[j++], kind: "added" });
  }
  while (i < a.length) out.push({ text: a[i++], kind: "removed" });
  while (j < b.length) out.push({ text: b[j++], kind: "added" });
  return out;
}
