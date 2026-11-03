// Code coloured exactly like VS Code (and editors built on it): Shiki runs VS Code's own language
// grammars with its Dark+ theme. Everything is bundled (no download); the highlighter and each
// language load the first time a note's code needs them. Tokens are plain text with a colour, so
// nothing is put into the page as HTML.
import type { HighlighterCore, ThemedToken } from "@shikijs/core";
import { useEffect, useState } from "react";

const THEME = "dark-plus";

// the languages offered (Shiki's names) and how each loads
const GRAMMARS = {
  python: () => import("@shikijs/langs-precompiled/python"),
  javascript: () => import("@shikijs/langs-precompiled/javascript"),
  typescript: () => import("@shikijs/langs-precompiled/typescript"),
  jsx: () => import("@shikijs/langs-precompiled/jsx"),
  tsx: () => import("@shikijs/langs-precompiled/tsx"),
  html: () => import("@shikijs/langs-precompiled/html"),
  css: () => import("@shikijs/langs-precompiled/css"),
  json: () => import("@shikijs/langs-precompiled/json"),
  shellscript: () => import("@shikijs/langs-precompiled/shellscript"),
  powershell: () => import("@shikijs/langs-precompiled/powershell"),
  sql: () => import("@shikijs/langs-precompiled/sql"),
  java: () => import("@shikijs/langs-precompiled/java"),
  c: () => import("@shikijs/langs-precompiled/c"),
  cpp: () => import("@shikijs/langs-precompiled/cpp"),
  csharp: () => import("@shikijs/langs-precompiled/csharp"),
  go: () => import("@shikijs/langs-precompiled/go"),
  rust: () => import("@shikijs/langs-precompiled/rust"),
  php: () => import("@shikijs/langs-precompiled/php"),
  yaml: () => import("@shikijs/langs-precompiled/yaml"),
  xml: () => import("@shikijs/langs-precompiled/xml"),
  markdown: () => import("@shikijs/langs-precompiled/markdown"),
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
