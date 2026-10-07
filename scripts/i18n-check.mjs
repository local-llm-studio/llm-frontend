// Checks that lo.json and th.json have exactly the same keys as en.json, with the same
// {{placeholders}}. Plural forms (key_one, key_other, ...) count as one key; Lao and Thai
// only need the "_other" form. Exits with code 1 on any problem.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LOCALES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "locales");
const TARGETS = ["lo", "th"];
const PLURAL = /_(zero|one|two|few|many|other)$/;

function load(lang) {
  return JSON.parse(readFileSync(join(LOCALES_DIR, `${lang}.json`), "utf8"));
}

// Flatten nested objects to "a.b.c" -> string.
export function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

// Group plural variants under their base key. Value used for comparison is the "_other" form.
export function logicalKeys(flat) {
  const keys = new Map();
  for (const [key, value] of Object.entries(flat)) {
    const base = key.replace(PLURAL, "");
    const entry = keys.get(base) ?? { forms: {}, plural: base !== key };
    entry.forms[key === base ? "" : key.slice(base.length + 1)] = value;
    keys.set(base, entry);
  }
  return keys;
}

export function placeholders(text) {
  return [...text.matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)].map((m) => m[1]).sort();
}

export function check(en, other, lang) {
  const errors = [];
  const base = logicalKeys(flatten(en));
  const target = logicalKeys(flatten(other));
  for (const [key, entry] of base) {
    const t = target.get(key);
    if (!t) {
      errors.push(`${lang}: missing key "${key}"`);
      continue;
    }
    if (entry.plural !== t.plural) {
      errors.push(`${lang}: "${key}" plural mismatch with en`);
      continue;
    }
    const enText = entry.plural ? entry.forms.other : entry.forms[""];
    const tText = t.plural ? t.forms.other : t.forms[""];
    if (entry.plural && enText === undefined) errors.push(`en: plural "${key}" has no _other form`);
    if (t.plural && tText === undefined) errors.push(`${lang}: plural "${key}" has no _other form`);
    if (enText !== undefined && tText !== undefined) {
      const a = placeholders(enText).join(",");
      const b = placeholders(tText).join(",");
      if (a !== b) errors.push(`${lang}: "${key}" placeholders {${b}} differ from en {${a}}`);
    }
  }
  for (const key of target.keys()) {
    if (!base.has(key)) errors.push(`${lang}: extra key "${key}" not in en`);
  }
  return errors;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const en = load("en");
  const errors = TARGETS.flatMap((lang) => check(en, load(lang), lang));
  if (errors.length) {
    console.error(`i18n:check failed with ${errors.length} problem(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`i18n:check passed (${logicalKeys(flatten(en)).size} keys, locales: en, ${TARGETS.join(", ")})`);
}
