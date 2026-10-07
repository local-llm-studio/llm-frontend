/// <reference types="node" />
// Translation review workflow (PROMPT.md item 16), on a small sample in a temporary folder.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runApply } from "../../scripts/i18n-review-apply.mjs";
import { runExport } from "../../scripts/i18n-review-export.mjs";
import { runCheck } from "../../scripts/i18n-check.mjs";
import { draftLanguages, type ReviewState } from "../../scripts/i18n-lib.mjs";

const EN = {
  nav: { chat: "Chat" },
  composer: { send: "Send" },
  chatList: { count_one: "{{count}} chat", count_other: "{{count}} chats" },
  settings: { title: "Settings" },
};
const LO = { nav: { chat: "ແຊັດ" }, composer: { send: "ສົ່ງ" }, chatList: { count_other: "{{count}} ແຊັດ" }, settings: { title: "ການຕັ້ງຄ່າ" } };
const TH = { nav: { chat: "แชต" }, composer: { send: "ส่ง" }, chatList: { count_other: "{{count}} แชต" }, settings: { title: "การตั้งค่า" } };
const KEYS = ["nav.chat", "composer.send", "chatList.count", "settings.title"];
const PRIORITY: Record<string, string> = { "nav.chat": "P1", "composer.send": "P1", "chatList.count": "P1", "settings.title": "P2" };

function project(): string {
  const root = mkdtempSync(join(tmpdir(), "i18n-review-"));
  const loc = join(root, "src", "locales");
  mkdirSync(loc, { recursive: true });
  const write = (name: string, data: unknown) => writeFileSync(join(loc, name), JSON.stringify(data, null, 2));
  write("en.json", EN);
  write("lo.json", LO);
  write("th.json", TH);
  write("context.en.json", Object.fromEntries(KEYS.map((k) => [k, { where: "Test", element: "button", maxLength: 6 }])));
  write("priority.json", PRIORITY);
  write("glossary.json", [{ term: "chat", en: "chat", lo: "ແຊັດ", th: "แชต", mode: "transliterate", note: "", review: {} }]);
  write("review-state.json", { lo: {}, th: {} });
  return root;
}

const read = (root: string, name: string) => JSON.parse(readFileSync(join(root, "src", "locales", name), "utf8"));
const reviewFile = (root: string, lang: string) => join(root, `TRANSLATION_REVIEW.${lang}.md`);

/** Set Status / Correct translation / Notes of the row for `key` in a review file. */
function mark(root: string, lang: string, key: string, status: string, correction = "", notes = "") {
  const path = reviewFile(root, lang);
  const lines = readFileSync(path, "utf8").split("\n");
  const i = lines.findIndex((l) => l.startsWith(`| P`) && l.split(" | ")[1] === key);
  expect(i, `row for ${key}`).toBeGreaterThan(0);
  const cells = lines[i].split(" | ");
  cells[5] = status;
  cells[6] = correction;
  cells[7] = `${notes} |`;
  lines[i] = cells.join(" | ");
  writeFileSync(path, lines.join("\n"));
}

const exportedKeys = (root: string, lang: string) =>
  readFileSync(reviewFile(root, lang), "utf8")
    .split("\n")
    .filter((l) => /^\| P\d \|/.test(l))
    .map((l) => l.split(" | ")[1]);

describe("translation review", () => {
  it("round-trips OK, FIX and UNSURE, and exports only what is left", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    expect(exportedKeys(root, "lo")).toEqual(["chatList.count", "composer.send", "nav.chat", "settings.title"]); // P1 first

    mark(root, "lo", "nav.chat", "OK");
    mark(root, "lo", "composer.send", "FIX", "ສົ່ງເລີຍ");
    mark(root, "lo", "chatList.count", "FIX", "ມີ {{count}} ແຊັດ");
    mark(root, "lo", "settings.title", "UNSURE", "", "check the word");
    const out = runApply(root, { langs: ["lo"], now: "2026-10-08T10:00:00Z" });
    expect(out.ok).toBe(true);

    const lo = read(root, "lo.json");
    expect(lo.composer.send).toBe("ສົ່ງເລີຍ");
    expect(lo.chatList.count_other).toBe("ມີ {{count}} ແຊັດ");
    const state = read(root, "review-state.json");
    expect(state.lo["nav.chat"].status).toBe("OK");
    expect(state.lo["composer.send"].status).toBe("FIX");
    expect(state.lo["settings.title"]).toMatchObject({ status: "UNSURE", notes: "check the word" });

    runExport(root, ["lo"], "2026-10-08");
    expect(exportedKeys(root, "lo")).toEqual(["settings.title"]);
  });

  it("rejects the whole run when a FIX has no correction", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "nav.chat", "OK");
    mark(root, "lo", "composer.send", "FIX", "");
    const out = runApply(root, { langs: ["lo"] });
    expect(out.ok).toBe(false);
    expect(out.errors.join("\n")).toMatch(/composer\.send" is FIX but has no correction/);
    expect(read(root, "review-state.json").lo).toEqual({}); // nothing written, not even the OK row
  });

  it("rejects a correction that breaks a placeholder", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "chatList.count", "FIX", "{{n}} ແຊັດ");
    const out = runApply(root, { langs: ["lo"] });
    expect(out.ok).toBe(false);
    expect(out.errors.join("\n")).toMatch(/placeholders \{n\} but English has \{count\}/);
    expect(read(root, "lo.json").chatList.count_other).toBe("{{count}} ແຊັດ");
  });

  it("rejects unknown statuses", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "nav.chat", "ok");
    expect(runApply(root, { langs: ["lo"] }).errors.join("\n")).toMatch(/must be exactly OK, FIX, UNSURE or empty/);
  });

  it("brings a key back when its English text changed after review", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "nav.chat", "OK");
    expect(runApply(root, { langs: ["lo"] }).ok).toBe(true);
    writeFileSync(join(root, "src", "locales", "en.json"), JSON.stringify({ ...EN, nav: { chat: "Conversation" } }));
    runExport(root, ["lo"], "2026-10-09");
    const md = readFileSync(reviewFile(root, "lo"), "utf8");
    expect(exportedKeys(root, "lo")).toContain("nav.chat");
    expect(md).toMatch(/English changed since review \(was OK\)/);
  });

  it("carries UNSURE rows over with their notes", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "settings.title", "UNSURE", "", "ask a native speaker");
    runApply(root, { langs: ["lo"] });
    runExport(root, ["lo"], "2026-10-09");
    const row = readFileSync(reviewFile(root, "lo"), "utf8")
      .split("\n")
      .find((l) => l.includes("| settings.title |"));
    expect(row).toMatch(/\| UNSURE \|/);
    expect(row).toMatch(/ask a native speaker/);
  });

  it("applies glossary corrections", () => {
    const root = project();
    runExport(root, ["th"], "2026-10-08");
    const path = reviewFile(root, "th");
    writeFileSync(path, readFileSync(path, "utf8").replace("| chat | chat | แชต | transliterate |  |  |", "| chat | chat | แชต | transliterate | FIX | แชท |"));
    expect(runApply(root, { langs: ["th"] }).ok).toBe(true);
    expect(read(root, "glossary.json")[0]).toMatchObject({ th: "แชท", review: { th: "FIX" } });
  });

  it("dry run writes nothing", () => {
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    mark(root, "lo", "composer.send", "FIX", "ສົ່ງເລີຍ");
    const out = runApply(root, { langs: ["lo"], dryRun: true });
    expect(out.ok).toBe(true);
    expect(read(root, "lo.json").composer.send).toBe("ສົ່ງ");
  });

  it("the draft badge goes away only when every P1 key is reviewed", () => {
    const state: ReviewState = { lo: {}, th: {} };
    expect(draftLanguages(EN, PRIORITY, state)).toEqual(["lo", "th"]);
    const root = project();
    runExport(root, ["lo"], "2026-10-08");
    for (const k of ["nav.chat", "composer.send", "chatList.count"]) mark(root, "lo", k, "OK");
    runApply(root, { langs: ["lo"] });
    expect(draftLanguages(EN, PRIORITY, read(root, "review-state.json"))).toEqual(["th"]);
  });

  it("i18n:check requires context and priority, and warns about long translations", () => {
    const root = project();
    expect(runCheck(root).errors).toEqual([]);
    expect(runCheck(root).warnings.join("\n")).toMatch(/"settings.title" is 10 characters, hint is 6/); // ການຕັ້ງຄ່າ
    const pri = read(root, "priority.json");
    delete pri["nav.chat"];
    writeFileSync(join(root, "src", "locales", "priority.json"), JSON.stringify(pri));
    expect(runCheck(root).errors).toContain('priority.json: missing "nav.chat"');
  });
});
