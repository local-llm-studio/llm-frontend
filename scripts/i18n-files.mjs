// File access for the i18n scripts (Node only). Paths can be redirected for tests.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const FRONTEND_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");

export function paths(root = FRONTEND_DIR) {
  const locales = join(root, "src", "locales");
  return {
    root,
    locale: (lang) => join(locales, `${lang}.json`),
    context: join(locales, "context.en.json"),
    priority: join(locales, "priority.json"),
    glossary: join(locales, "glossary.json"),
    state: join(locales, "review-state.json"),
    review: (lang) => join(root, `TRANSLATION_REVIEW.${lang}.md`),
  };
}

export function readJson(path, fallback) {
  if (fallback !== undefined && !existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJson(path, data) {
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
}

/** Everything the review scripts need. */
export function loadAll(root) {
  const p = paths(root);
  return {
    p,
    en: readJson(p.locale("en")),
    locales: { lo: readJson(p.locale("lo")), th: readJson(p.locale("th")) },
    context: readJson(p.context, {}),
    priority: readJson(p.priority, {}),
    glossary: readJson(p.glossary, []),
    state: readJson(p.state, { lo: {}, th: {} }),
  };
}

/** Value of `--name value` or true for `--flag` in process.argv. */
export function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const next = process.argv[i + 1];
  return next && !next.startsWith("--") ? next : true;
}

export const isMain = (url) => process.argv[1] && fileURLToPath(url) === process.argv[1];
