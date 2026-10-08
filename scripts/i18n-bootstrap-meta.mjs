// Adds context.en.json and priority.json entries for keys that do not have one yet, using the
// rules below; existing entries are never changed. Run after adding new UI strings, then
// adjust the generated entries by hand where the rules guess wrong:
//   pnpm i18n:meta
import { isMain, loadAll, writeJson } from "./i18n-files.mjs";
import { flatten, logicalKeys, textOf } from "./i18n-lib.mjs";

const WHERE = {
  app: "App name",
  common: "Buttons and labels used everywhere",
  languages: "Language names (Settings, voice language)",
  nav: "Left icon rail",
  header: "Top bar: mode switcher (Chat / AI Lab), Agent badge, theme, Settings",
  chatList: "Chat list (left column)",
  chatMenu: "Chat list, … menu of a chat",
  search: "Chat list, search results",
  io: "Chat list, Import and Export",
  chat: "Chat page, header and empty state",
  composer: "Chat page, message box",
  message: "Chat page, message and its buttons",
  voice: "Chat page voice controls / Settings > Voice",
  panel: "Chat settings panel (right column)",
  dialogs: "Dialogs: rename, tags, delete",
  share: "Share dialog",
  providers: "Provider names",
  status: "Status bar (bottom)",
  settings: "Settings page",
  system: "Settings > System card",
  dataFolder: "Settings > Data folder dialog",
  compare: "Compare page (one prompt, several models side by side)",
  knowledge: "Knowledge page (documents for answers), chat panel switch, sources under answers",
  catalog: "Models page: recommended models to download, Hugging Face search, file size choice",
  models: "Models page (download, delete, unload models)",
  review: "Review answers page / rating and correction under a chat answer",
  agent: "Agent mode: chat panel switch, confirmation dialog, tool cards under answers, Settings > Agent mode",
  activity: "Agent activity page (log of every tool call)",
  stats: "Usage stats page (per model and per day)",
  backup: "Settings > Backup card (backup, schedule, restore)",
  updates: "Settings > Updates card (off by default; check, download, verify, open installer)",
  desktop: "Settings > Desktop app card (only in the installed app)",
  setup: "First-run setup dialog (found model apps, GPU, optional parts)",
  pivot: "Chat panel: Lao pivot translation setting; toggle under translated messages",
  evals: "Evaluate models page (prompt sets, runs, results, ratings)",
  attach: "Chat page: attach files and images to a message (composer chips, thumbnails on messages)",
  memory: "Memory page, Remember this? card under an answer, Use memory switch in the chat panel",
  myai: "My AI page: Create AI wizard (purpose, model, name). purposes.*.prompt are editable starter system prompts",
  templates: "My AI page (was prompt library), template menu next to New chat, Save as template in the chat panel. starters.* are editable starter system prompts",
  errors: "Error banners and messages",
};

const P1_NAMESPACES = new Set(["app", "common", "nav", "header", "chatList", "chat", "composer", "message", "status", "errors", "providers", "attach"]);
const P3_NAMESPACES = new Set(["system", "dataFolder", "languages"]);
// Voice controls on the chat screen are P1; the Voice card in Settings is P2.
const P1_VOICE = /^voice\.(speak|stopRecording|transcribing|listening|hearing|startListening|stopListening|sendNow|pausedReply|pausedSpeaking|clickToStart|language|langs\..*|autoSend|readAloud|readAloudOne|escHint|micMode|modes\..*|micLevel|micLevelHint|sensitivity|sensitivities\..*|idleOff|idleMinutes|idleNever|bargeIn|bargeInHint|idleStopped)$/;
// Rating and correcting happen under each chat answer, so those strings are P1; the Review page is P2.
const P1_REVIEW = /^review\.(rating|good|bad|correct|editCorrection|corrected|used|usedHint|correctAnswer|kind|kinds\..*|note|notePlaceholder|editorHint|saveCorrection|useInChat|useInChatHint)$/;
// The confirmation dialog, tool cards and chat switch are part of chatting: P1. Agent settings: P2.
const P1_AGENT = /^agent\.(useInChat|useInChatHint|callsLabel|confirmTitle|confirmBody|willDo|arguments|result|deny|allow|expired|expiresIn|taintedWarning|voiceWarning|rememberTool|rememberFolder|fromVoice|afterUntrusted|decidedBy\..*|tier\..*|tierHint\..*|status\..*|preview\..*|tools\..*)$/;
// Errors that only show in rare situations.
const P3_ERRORS = /^errors\.(DATA_DIR_.*|IMPORT_TOO_LARGE|UNKNOWN_SETTING|INVALID_SETTING|INVALID_PARAM|INVALID_FORMAT|INVALID_TAG|CANNOT_REGENERATE|CANNOT_EDIT|DOCUMENT_NOT_FOUND|INDEX_FAILED|INDEX_INTERRUPTED|CANNOT_BRANCH|INVALID_MODEL_NAME|NOT_AN_ANSWER|CORRECTION_NOT_FOUND|INVALID_DATE_RANGE|APPROVAL_MISMATCH|APPROVAL_NOT_FOUND|APP_RESTARTED|reasons\.(stream|device|trailing|invalid|empty)|NOT_FOUND|AUDIO_TOO_LARGE|TTS_EMPTY|NOT_SUPPORTED|UNKNOWN_PROVIDER|FORBIDDEN_ORIGIN|DISK_SPACE_LOW|DOWNLOAD_FAILED|TTS_UROMAN_REQUIRED)$/;

export function priorityFor(key) {
  const ns = key.split(".")[0];
  if (P3_ERRORS.test(key)) return "P3";
  if (ns === "voice") return P1_VOICE.test(key) ? "P1" : "P2";
  if (ns === "review") return P1_REVIEW.test(key) ? "P1" : "P2";
  if (ns === "agent") return P1_AGENT.test(key) ? "P1" : "P2";
  // The proposal card under an answer and the chat switch are part of chatting.
  if (ns === "memory") return /^memory\.(rememberThis|proposalLabel|accept|reject|edit|fact|saveAnyway|secretWarning|secretReasons\..*|useInChat|useInChatHint)$/.test(key) ? "P1" : "P2";
  if (P1_NAMESPACES.has(ns)) return "P1";
  if (P3_NAMESPACES.has(ns)) return "P3";
  return "P2";
}

const DEFAULT_MAX = { button: 20, option: 40, label: 40, heading: 40, placeholder: 80, aria: 80, tooltip: 120, error: 240, banner: 240, message: 240 };

export function elementFor(key, english) {
  const last = key.split(".").pop();
  if (key.startsWith("errors.")) return "error";
  if (/hint|Hint/.test(last)) return "tooltip";
  if (/placeholder|Placeholder/.test(last) || key === "chatList.search") return "placeholder";
  if (/^(label|.*Label)$/.test(last) || key.startsWith("a11y.")) return "aria";
  if (/title|Title/.test(last)) return "heading";
  if (/\.(langs|modes|themes|sensitivities)\./.test(key) || key.startsWith("languages.")) return "option";
  if (english.length > 70) return "message";
  if (english.length <= 22) return "button";
  return "label";
}

export function contextFor(key, english) {
  const element = elementFor(key, english);
  // Lao and Thai often need more characters than English; never hint below 1.6x English.
  const maxLength = Math.max(DEFAULT_MAX[element], Math.ceil([...english].length * 1.6));
  return { where: WHERE[key.split(".")[0]] ?? "Other", element, maxLength };
}

export function addMissing(en, context, priority) {
  let added = 0;
  for (const [key, entry] of logicalKeys(flatten(en))) {
    if (!context[key]) {
      context[key] = contextFor(key, textOf(entry));
      added++;
    }
    priority[key] ??= priorityFor(key);
  }
  const sort = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  return { context: sort(context), priority: sort(priority), added };
}

if (isMain(import.meta.url)) {
  const { p, en, context, priority } = loadAll();
  const out = addMissing(en, context, priority);
  writeJson(p.context, out.context);
  writeJson(p.priority, out.priority);
  console.log(`Added context/priority for ${out.added} key(s). Review the new entries by hand.`);
}
