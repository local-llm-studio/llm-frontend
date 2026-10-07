// pnpm i18n:review-apply [--dry-run] [--lang lo|th]
// Reads TRANSLATION_REVIEW.<lang>.md and applies it:
// - FIX rows write the correction into <lang>.json (glossary rows into glossary.json),
// - OK / FIX / UNSURE are recorded in review-state.json with the date and a hash of the English.
// The whole run is rejected (nothing written) if any row is invalid: a status other than
// OK/FIX/UNSURE/empty, a FIX without a correction, a correction that changes or drops a
// {{placeholder}}, an unknown or duplicated key.
import { existsSync, readFileSync } from "node:fs";
import { arg, isMain, loadAll, writeJson } from "./i18n-files.mjs";
import { TARGETS, applyReview, formatSummary, summarize } from "./i18n-lib.mjs";

export function runApply(root, { langs = TARGETS, dryRun = false, now = new Date().toISOString() } = {}) {
  const data = loadAll(root);
  const { p, en, priority } = data;
  let { glossary, state } = data;
  const results = [];
  const errors = [];
  const targets = {};

  for (const lang of langs) {
    if (!existsSync(p.review(lang))) continue;
    const md = readFileSync(p.review(lang), "utf8");
    const r = applyReview({ md, en, target: data.locales[lang], lang, glossary, state, now });
    errors.push(...r.errors.map((e) => `${lang}: ${e}`));
    glossary = r.glossary;
    state = r.state;
    targets[lang] = r.target;
    results.push({ lang, changes: r.changes });
  }
  if (errors.length) return { ok: false, errors, results };

  if (!dryRun) {
    for (const [lang, target] of Object.entries(targets)) writeJson(p.locale(lang), target);
    writeJson(p.glossary, glossary);
    writeJson(p.state, state);
  }
  const summaries = langs.map((lang) => formatSummary(summarize(en, priority, state, lang), lang));
  return { ok: true, errors: [], results, summaries };
}

if (isMain(import.meta.url)) {
  const lang = arg("lang");
  const dryRun = arg("dry-run") === true;
  if (lang && !TARGETS.includes(lang)) {
    console.error(`--lang must be one of ${TARGETS.join(", ")}`);
    process.exit(1);
  }
  const out = runApply(undefined, { langs: lang ? [lang] : TARGETS, dryRun });
  if (!out.ok) {
    console.error(`Nothing was applied. Fix these ${out.errors.length} problem(s) in the review file(s) first:`);
    for (const e of out.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  for (const r of out.results) {
    console.log(`${r.lang}: ${r.changes.length} correction(s)${dryRun ? " (dry run, nothing written)" : ""}`);
    for (const c of r.changes) console.log(`  ${c}`);
  }
  console.log(`\n${out.summaries.join("\n")}`);
}
