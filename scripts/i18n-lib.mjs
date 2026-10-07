// Shared i18n logic for the check, the translation review scripts and the app (draft badge).
// Pure functions only: no file access here, so the browser bundle can import it.

export const TARGETS = ["lo", "th"];
export const STATUSES = ["OK", "FIX", "UNSURE"];
export const PRIORITIES = ["P1", "P2", "P3"];
const PLURAL = /_(zero|one|two|few|many|other)$/;
export const LENGTH_FACTOR = 1.3;

// ---------------------------------------------------------------------------- keys

/** Flatten nested objects to "a.b.c" -> string. */
export function flatten(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

/** Group plural variants (key_one, key_other, ...) under one logical key. */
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

/** The text that represents a logical key: the plain value, or the "_other" plural form. */
export function textOf(entry) {
  return entry.plural ? entry.forms.other : entry.forms[""];
}

export function placeholders(text) {
  return [...String(text).matchAll(/\{\{\s*([\w.-]+)\s*\}\}/g)].map((m) => m[1]).sort();
}

/** Write a value into nested locale JSON for a logical key (plurals: the "_other" form). */
export function setText(obj, key, plural, value) {
  const parts = key.split(".");
  const last = parts.pop() + (plural ? "_other" : "");
  let node = obj;
  for (const p of parts) node = node[p] ??= {};
  node[last] = value;
}

/**
 * FNV-1a (32 bit) of the UTF-8 text, as 8 hex digits. Only used to notice that an English
 * text changed after its translation was reviewed; not a security hash.
 */
export function enHash(text) {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(String(text))) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// ---------------------------------------------------------------------------- checks

/** lo/th must have the same keys as en, the same plural shape and the same placeholders. */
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
    const enText = textOf(entry);
    const tText = textOf(t);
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

/** Every English key needs a context and a priority entry, and nothing extra. */
export function checkMeta(en, context, priority) {
  const errors = [];
  const keys = new Set(logicalKeys(flatten(en)).keys());
  for (const key of keys) {
    const c = context[key];
    if (!c) errors.push(`context.en.json: missing "${key}"`);
    else if (!c.where || !c.element || !(c.maxLength > 0)) errors.push(`context.en.json: "${key}" needs where, element, maxLength`);
    if (!priority[key]) errors.push(`priority.json: missing "${key}"`);
    else if (!PRIORITIES.includes(priority[key])) errors.push(`priority.json: "${key}" must be P1, P2 or P3`);
  }
  for (const key of Object.keys(context)) if (!keys.has(key)) errors.push(`context.en.json: "${key}" is not a key in en.json`);
  for (const key of Object.keys(priority)) if (!keys.has(key)) errors.push(`priority.json: "${key}" is not a key in en.json`);
  return errors;
}

/** Translations much longer than the space the UI has for them (warnings, not errors). */
export function lengthWarnings(other, context, lang, factor = LENGTH_FACTOR) {
  const warnings = [];
  for (const [key, entry] of logicalKeys(flatten(other))) {
    const text = textOf(entry);
    const max = context[key]?.maxLength;
    if (text && max && [...text].length > max * factor) {
      warnings.push(`${lang}: "${key}" is ${[...text].length} characters, hint is ${max}`);
    }
  }
  return warnings;
}

// ---------------------------------------------------------------------------- review state

/**
 * Review status of one key in one language:
 * "OK" | "FIX" | "UNSURE" as recorded, "changed" if the English text changed since, or
 * "unreviewed".
 */
export function reviewStatus(state, lang, key, englishText) {
  const s = state?.[lang]?.[key];
  if (!s) return "unreviewed";
  if (s.enHash !== enHash(englishText)) return "changed";
  return s.status;
}

export function isReviewed(state, lang, key, englishText) {
  const st = reviewStatus(state, lang, key, englishText);
  return st === "OK" || st === "FIX";
}

/** Languages that still have a P1 key not reviewed: the UI marks them "Draft translation". */
export function draftLanguages(en, priority, state, langs = TARGETS) {
  const keys = logicalKeys(flatten(en));
  return langs.filter((lang) =>
    [...keys].some(([key, entry]) => priority[key] === "P1" && !isReviewed(state, lang, key, textOf(entry))),
  );
}

/** Counts per priority: OK, FIX, UNSURE, unreviewed (unreviewed includes "changed"). */
export function summarize(en, priority, state, lang) {
  const rows = Object.fromEntries(PRIORITIES.map((p) => [p, { OK: 0, FIX: 0, UNSURE: 0, unreviewed: 0 }]));
  for (const [key, entry] of logicalKeys(flatten(en))) {
    const st = reviewStatus(state, lang, key, textOf(entry));
    const row = rows[priority[key] ?? "P3"];
    row[st === "changed" ? "unreviewed" : st] += 1;
  }
  return rows;
}

export function formatSummary(rows, lang) {
  const lines = [`${lang}:  priority    OK   FIX  UNSURE  unreviewed`];
  for (const [p, r] of Object.entries(rows)) {
    lines.push(`     ${p.padEnd(10)} ${String(r.OK).padStart(4)} ${String(r.FIX).padStart(5)} ${String(r.UNSURE).padStart(7)} ${String(r.unreviewed).padStart(11)}`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------- Markdown tables

export function escapeCell(text) {
  return String(text ?? "").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

export function unescapeCell(text) {
  return text.trim().replace(/<br>/g, "\n").replace(/\\\|/g, "|").replace(/\\\\/g, "\\");
}

function splitRow(line) {
  const cells = [];
  let cur = "";
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "\\" && i + 1 < body.length) {
      cur += ch + body[i + 1];
      i++;
    } else if (ch === "|") {
      cells.push(cur);
      cur = "";
    } else cur += ch;
  }
  cells.push(cur);
  return cells.map(unescapeCell);
}

export function renderTable(headers, rows) {
  const line = (cells) => `| ${cells.map(escapeCell).join(" | ")} |`;
  return [line(headers), `|${headers.map(() => "---").join("|")}|`, ...rows.map(line)].join("\n");
}

/** All tables in a Markdown text, as {headers, rows: [{cells: {header: value}, line}]}. */
export function parseTables(md) {
  const lines = md.split(/\r?\n/);
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].trim().startsWith("|") && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const headers = splitRow(lines[i]);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const values = splitRow(lines[i]);
        rows.push({ cells: Object.fromEntries(headers.map((h, n) => [h, values[n] ?? ""])), line: i + 1 });
        i++;
      }
      tables.push({ headers, rows });
    } else i++;
  }
  return tables;
}

// ---------------------------------------------------------------------------- export / apply

export const STRING_HEADERS = ["Priority", "Key", "Context", "English", "Current translation", "Status", "Correct translation", "Notes"];
export const GLOSSARY_HEADERS = ["Term", "English", "Current translation", "Mode", "Status", "Correct translation", "Notes"];
const LANG_NAMES = { lo: "Lao", th: "Thai" };

/** The Markdown review file for one language. */
export function exportReview({ en, target, lang, context, priority, glossary, state, date }) {
  const targetKeys = logicalKeys(flatten(target));
  const rows = [];
  for (const [key, entry] of logicalKeys(flatten(en))) {
    const english = textOf(entry);
    const st = reviewStatus(state, lang, key, english);
    if (st === "OK" || st === "FIX") continue;
    const prev = state?.[lang]?.[key];
    const c = context[key] ?? {};
    let notes = prev?.notes ?? "";
    if (st === "changed") notes = [`English changed since review (was ${prev.status})`, notes].filter(Boolean).join("; ");
    rows.push({
      p: priority[key] ?? "P3",
      cells: [
        priority[key] ?? "P3",
        key,
        `${c.where ?? ""} · ${c.element ?? ""} · max ${c.maxLength ?? "?"}`,
        english,
        textOf(targetKeys.get(key) ?? { forms: {}, plural: false }) ?? "",
        st === "UNSURE" ? "UNSURE" : "",
        "",
        notes,
      ],
    });
  }
  rows.sort((a, b) => a.p.localeCompare(b.p) || a.cells[1].localeCompare(b.cells[1]));
  const gloss = glossary
    .filter((g) => !["OK", "FIX"].includes(g.review?.[lang]))
    .map((g) => [g.term, g.en, g[lang] ?? "", g.mode, g.review?.[lang] === "UNSURE" ? "UNSURE" : "", "", g.note ?? ""]);

  const name = LANG_NAMES[lang] ?? lang;
  return [
    `# ${name} translation review`,
    "",
    `Generated ${date}. The ${name} texts are AI-drafted; nothing here has been reviewed unless marked.`,
    "",
    "How to review: fill in the **Status** column of each row you checked, then run `pnpm i18n:review-apply`.",
    "",
    "- `OK`: the current translation is correct.",
    "- `FIX`: it needs a change; write the full new text in **Correct translation** (keep every `{{placeholder}}` exactly).",
    "- `UNSURE`: not sure; the row comes back in the next export. Say why in **Notes**.",
    "- empty: not reviewed yet.",
    "",
    "Do not change the Key, English or Term columns. Mode: `translate`, `transliterate` (write the English sound in local script) or `keep` (leave the English word).",
    "",
    "## Glossary",
    "",
    gloss.length ? renderTable(GLOSSARY_HEADERS, gloss) : "_All glossary terms are reviewed._",
    "",
    "## Strings",
    "",
    rows.length ? renderTable(STRING_HEADERS, rows.map((r) => r.cells)) : "_All strings are reviewed._",
    "",
  ].join("\n");
}

/**
 * Apply a filled-in review file. Returns {errors, target, glossary, state, changes}; when there
 * are errors nothing should be written (the inputs are never modified).
 */
export function applyReview({ md, en, target, lang, glossary, state, now }) {
  const errors = [];
  const changes = [];
  const enKeys = logicalKeys(flatten(en));
  const newTarget = structuredClone(target);
  const newGlossary = structuredClone(glossary);
  const newState = structuredClone(state ?? {});
  newState[lang] ??= {};
  const seen = new Set();
  const tables = parseTables(md);
  const strings = tables.find((t) => t.headers.includes("Key") && t.headers.includes("Status"));
  const gloss = tables.find((t) => t.headers.includes("Term") && t.headers.includes("Status"));

  for (const { cells, line } of strings?.rows ?? []) {
    const key = cells.Key;
    const status = cells.Status.trim();
    if (!status) continue;
    if (!STATUSES.includes(status)) {
      errors.push(`line ${line}: status "${status}" must be exactly OK, FIX, UNSURE or empty`);
      continue;
    }
    const entry = enKeys.get(key);
    if (!entry) {
      errors.push(`line ${line}: unknown key "${key}"`);
      continue;
    }
    if (seen.has(key)) {
      errors.push(`line ${line}: "${key}" appears twice`);
      continue;
    }
    seen.add(key);
    const english = textOf(entry);
    const correction = cells["Correct translation"].trim();
    if (status === "FIX") {
      if (!correction) {
        errors.push(`line ${line}: "${key}" is FIX but has no correction`);
        continue;
      }
      const want = placeholders(english).join(",");
      const got = placeholders(correction).join(",");
      if (want !== got) {
        errors.push(`line ${line}: "${key}" correction has placeholders {${got}} but English has {${want}}`);
        continue;
      }
      setText(newTarget, key, entry.plural, correction);
      changes.push(`${key}: "${cells["Current translation"]}" -> "${correction}"`);
    }
    newState[lang][key] = { status, reviewedAt: now, enHash: enHash(english), ...(cells.Notes.trim() ? { notes: cells.Notes.trim() } : {}) };
  }

  for (const { cells, line } of gloss?.rows ?? []) {
    const status = cells.Status.trim();
    if (!status) continue;
    if (!STATUSES.includes(status)) {
      errors.push(`line ${line}: status "${status}" must be exactly OK, FIX, UNSURE or empty`);
      continue;
    }
    const g = newGlossary.find((x) => x.term === cells.Term);
    if (!g) {
      errors.push(`line ${line}: unknown glossary term "${cells.Term}"`);
      continue;
    }
    const correction = cells["Correct translation"].trim();
    if (status === "FIX") {
      if (!correction) {
        errors.push(`line ${line}: glossary "${cells.Term}" is FIX but has no correction`);
        continue;
      }
      g[lang] = correction;
      changes.push(`glossary ${cells.Term}: -> "${correction}"`);
    }
    g.review = { ...(g.review ?? {}), [lang]: status };
  }
  return { errors, target: newTarget, glossary: newGlossary, state: newState, changes };
}
