// i18n:check (part of lint). Fails when:
// - lo.json / th.json do not have exactly the keys of en.json, or their {{placeholders}} differ
//   (plural forms count as one key; Lao and Thai only need "_other"),
// - a key has no entry in context.en.json or priority.json, or those list unknown keys.
// Warns (does not fail) when a translation is much longer than its length hint, and prints how
// many keys are still unreviewed per language and priority.
import { isMain, loadAll } from "./i18n-files.mjs";
import {
  TARGETS,
  check,
  checkMeta,
  flatten,
  formatSummary,
  lengthWarnings,
  logicalKeys,
  placeholders,
  summarize,
} from "./i18n-lib.mjs";

export { check, flatten, logicalKeys, placeholders };

export function runCheck(root) {
  const { en, locales, context, priority, state } = loadAll(root);
  const errors = [...TARGETS.flatMap((lang) => check(en, locales[lang], lang)), ...checkMeta(en, context, priority)];
  const warnings = TARGETS.flatMap((lang) => lengthWarnings(locales[lang], context, lang));
  const summaries = TARGETS.map((lang) => formatSummary(summarize(en, priority, state, lang), lang));
  return { errors, warnings, summaries, keyCount: logicalKeys(flatten(en)).size };
}

if (isMain(import.meta.url)) {
  const { errors, warnings, summaries, keyCount } = runCheck();
  for (const w of warnings) console.warn(`  warning: ${w}`);
  if (errors.length) {
    console.error(`i18n:check failed with ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`i18n:check passed (${keyCount} keys, locales: en, ${TARGETS.join(", ")}; ${warnings.length} length warning(s))`);
  console.log(`Review status (translations are AI drafts until reviewed):\n${summaries.join("\n")}`);
}
