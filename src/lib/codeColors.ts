// Code coloured exactly like VS Code (and editors built on it): Shiki runs VS Code's own language
// grammars with its Dark+ theme. Everything is bundled (no download); the highlighter and each
// language load the first time some code needs them. Tokens are plain text with a colour, so
// nothing is put into the page as HTML.
// The grammars are the original ones (Shiki's "precompiled" copies left a Python docstring open,
// colouring the rest as text), run by Shiki's JavaScript regex engine: the Oniguruma one (VS Code's)
// is WebAssembly, which the app's Content-Security-Policy does not allow; both colour the same.
import type { HighlighterCore, ThemedToken } from "@shikijs/core";
import { useEffect, useState } from "react";

const THEME = "dark-plus";

// the languages offered (Shiki's names) and how each loads
const GRAMMARS = {
  python: () => import("@shikijs/langs/python"),
  javascript: () => import("@shikijs/langs/javascript"),
  typescript: () => import("@shikijs/langs/typescript"),
  jsx: () => import("@shikijs/langs/jsx"),
  tsx: () => import("@shikijs/langs/tsx"),
  html: () => import("@shikijs/langs/html"),
  css: () => import("@shikijs/langs/css"),
  json: () => import("@shikijs/langs/json"),
  shellscript: () => import("@shikijs/langs/shellscript"),
  powershell: () => import("@shikijs/langs/powershell"),
  sql: () => import("@shikijs/langs/sql"),
  java: () => import("@shikijs/langs/java"),
  c: () => import("@shikijs/langs/c"),
  cpp: () => import("@shikijs/langs/cpp"),
  csharp: () => import("@shikijs/langs/csharp"),
  go: () => import("@shikijs/langs/go"),
  rust: () => import("@shikijs/langs/rust"),
  php: () => import("@shikijs/langs/php"),
  yaml: () => import("@shikijs/langs/yaml"),
  xml: () => import("@shikijs/langs/xml"),
  markdown: () => import("@shikijs/langs/markdown"),
  ruby: () => import("@shikijs/langs/ruby"),
  kotlin: () => import("@shikijs/langs/kotlin"),
  swift: () => import("@shikijs/langs/swift"),
  dart: () => import("@shikijs/langs/dart"),
  scala: () => import("@shikijs/langs/scala"),
  lua: () => import("@shikijs/langs/lua"),
  r: () => import("@shikijs/langs/r"),
  dockerfile: () => import("@shikijs/langs/dockerfile"),
  toml: () => import("@shikijs/langs/toml"),
  ini: () => import("@shikijs/langs/ini"),
  diff: () => import("@shikijs/langs/diff"),
  makefile: () => import("@shikijs/langs/makefile"),
} as const;
export type CodeLanguage = keyof typeof GRAMMARS;
export const CODE_LANGUAGES = Object.keys(GRAMMARS) as CodeLanguage[];

// the names people (and models) write after ``` for the same languages
const ALIASES: Record<string, CodeLanguage> = {
  py: "python",
  js: "javascript",
  mjs: "javascript",
  ts: "typescript",
  sh: "shellscript",
  bash: "shellscript",
  shell: "shellscript",
  zsh: "shellscript",
  ps1: "powershell",
  ps: "powershell",
  "c++": "cpp",
  cs: "csharp",
  "c#": "csharp",
  golang: "go",
  rs: "rust",
  yml: "yaml",
  md: "markdown",
  svg: "xml",
  // VS Code's own names (what it puts on code copied from it)
  typescriptreact: "tsx",
  javascriptreact: "jsx",
  rb: "ruby",
  kt: "kotlin",
  docker: "dockerfile",
  make: "makefile",
  patch: "diff",
};

/** The language a ``` name stands for, or null (shown as plain text). */
export function codeLanguage(name: string | null | undefined): CodeLanguage | null {
  const n = (name ?? "").trim().toLowerCase();
  if (n in GRAMMARS) return n as CodeLanguage;
  return ALIASES[n] ?? null;
}

let starting: Promise<HighlighterCore> | null = null;
let highlighter: HighlighterCore | null = null; // once it has started
const loaded = new Set<CodeLanguage>();
const loading = new Map<CodeLanguage, Promise<void>>();

function load(lang: CodeLanguage): Promise<void> {
  starting ??= Promise.all([
    import("@shikijs/core"),
    import("@shikijs/engine-javascript"),
    import("@shikijs/themes/dark-plus"),
  ]).then(([core, engine, theme]) =>
    core.createHighlighterCore({ themes: [theme.default], langs: [], engine: engine.createJavaScriptRegexEngine() }),
  );
  if (!loading.has(lang)) {
    loading.set(
      lang,
      starting.then(async (h) => {
        await h.loadLanguage((await GRAMMARS[lang]()).default);
        highlighter = h;
        loaded.add(lang);
      }),
    );
  }
  return loading.get(lang)!;
}

/** The code as coloured lines of tokens; null for plain text and until its language has loaded
 * (then colouring is immediate, so typing never flickers). */
export function useCodeTokens(code: string, name: string | null | undefined): ThemedToken[][] | null {
  const lang = codeLanguage(name);
  const [, setReady] = useState(0);
  const has = !!lang && loaded.has(lang);
  useEffect(() => {
    if (!lang || has) return;
    let live = true;
    load(lang)
      .then(() => live && setReady((n) => n + 1))
      .catch(() => undefined); // left plain
    return () => {
      live = false;
    };
  }, [lang, has]);
  if (!lang || !has || !highlighter) return null;
  try {
    return highlighter.codeToTokensBase(code, { lang, theme: THEME });
  } catch {
    return null;
  }
}

/** The name to write after ``` for code copied from VS Code (its "mode"): one of ours, or its own
 * name as written (shown plain), or "" for plain text. */
export function languageName(mode: string): string {
  const lang = codeLanguage(mode);
  if (lang === "shellscript") return "bash";
  if (lang) return lang;
  return mode === "plaintext" ? "" : mode.replace(/[^\w+#.-]/g, "").slice(0, 30);
}
