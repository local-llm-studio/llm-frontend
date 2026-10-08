# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Frontend of **Local LLM Studio**: a private, local-only chat app for Ollama and LM Studio. The full
specification is `../PROMPT.md`; `../ui-mockup.html` is the visual reference. Rebuild its layout and
color tokens with React, Tailwind and shadcn/ui; do not copy its HTML or CSS. The backend is
`../llm-backend` (its own CLAUDE.md). In production the backend serves `dist/` at
http://127.0.0.1:8765.

## Commands

Package manager is **pnpm** (pinned in `packageManager`); do not use npm or add `package-lock.json`.
Node >= 22.13 (jsdom 30 needs >= 22.22.2, so jsdom stays on 29).

```bat
pnpm install
pnpm dev                 :: Vite on http://localhost:5173, proxies /api to 127.0.0.1:8765
pnpm build               :: tsc -b && vite build -> dist/ (served by the backend)
pnpm typecheck
pnpm lint                :: eslint + i18n:check
pnpm test                :: vitest run (jsdom)
pnpm vitest run src/test/MessageItem.test.tsx -t "switches between versions"
pnpm i18n:check
```

For `pnpm dev`, start the backend with `DEV_ORIGIN=http://localhost:5173`, or its Origin check
rejects the requests (`FORBIDDEN_ORIGIN`).

TypeScript stays on `~6.0` because typescript-eslint does not support TS 7 yet.

## Architecture

- **State.**
  - Saved data comes from the backend through TanStack Query hooks in `src/api/*.ts`
    (`chats.ts`, `settings.ts`, `io.ts`), using `api()` in `client.ts`.
  - UI-only state lives in Zustand: `stores/ui.ts` (page, selected chat, open chat dialog, message
    to focus after search).
  - `stores/stream.ts` holds the reply being streamed. Only one stream runs at a time. When it ends,
    the store invalidates the chat queries and clears itself.
- **Streaming.**
  - `api/stream.ts` reads SSE from a POST: `start` → `thinking`? → `delta`* → `done`|`error`.
  - `ChatPage.visibleMessages` merges the saved path with the live message. The new branch starts at
    the user message's parent, which covers a new message, regenerate and edit-and-resend.
  - Stop calls `POST /api/messages/{id}/stop` first, then aborts the request.
- **Review answers** (`pages/ReviewPage.tsx`, `api/review.ts`). 👍/👎 and "Correct the answer"
  sit under each finished reply (`MessageItem` gets `onRate`/`onCorrect`, so it stays hook-free for
  tests); `CorrectionEditor` is shared with the Review page. Tabs: queue of 👎 answers, corrections
  list, JSONL export. Review mutations invalidate `["chat"]` and `["review"]`.
- **Phase 4 pages** (`pages/ModelsPage.tsx`, `pages/ComparePage.tsx`): Models polls `/api/pulls`
  only while a download runs; Compare streams each target in turn with `postStream` and keeps the
  live answers in component state (not the chat stream store).
- **Knowledge** (`pages/KnowledgePage.tsx`, `api/knowledge.ts`): uploads send the `File` as the
  raw body (`uploadDocument`, not `api()`, which forces JSON headers); documents are polled while
  indexing. `MessageItem` shows `message.sources`; the panel switch reads `/api/knowledge/status`.
- **Stream store.** `done` releases the composer; the stream may stay open for a `title` event,
  which refreshes the chat list. `summarizing` arrives before `start` on long chats.
- **Errors.**
  - The backend sends only `{code, params}`.
  - Show them with `errorMessage` / `errorText` (`api/client.ts`), which translate `errors.<CODE>`
    and replace provider ids with their display names.
- **Message tree.** Each message carries `version {index, count, ids}`. Switching versions calls
  `/activate`, and the backend picks the newest branch.
- **Rendering model output.**
  - `components/chat/Markdown.tsx` uses react-markdown + remark-gfm. Never add rehype-raw.
  - Images render as links, so no remote request is made without a click.
  - highlight.js output (already escaped) is the only `dangerouslySetInnerHTML`.
  - Search snippets use `\u0002…\u0003` markers, split into `<mark>` as text (`SearchResults.tsx`).
- **Share preview.** It goes in `<iframe sandbox="" srcDoc>`. The file itself is built by the
  backend. Downloads go through `saveFile` in `api/io.ts`.
- **Layout.**
  - `App.tsx` is a grid: header (`shell/Header.tsx`: mode dropdown Chat / Create & Train, Agent
    badge, theme, Settings) | rail (pages of the current mode, grouped, each with a short label
    `nav.short.*`) | chat list | main | per-chat panel, with the status bar below (it changes with
    the mode). `stores/ui.ts` keeps `mode` (`"chat" | "studio"`), the last page per mode, the
    Settings tab and the Agent sub-view; `modeOf(page)` decides the mode from `STUDIO_PAGES`.
    `shell/modeHooks.ts`: Alt+1 / Alt+2, and saving mode and last pages to settings `ui.*` (only
    what changed). Settings is one page with tabs.
  - My AI: `pages/MyAIPage.tsx`, `components/myai/` (wizard and shared fields), `api/myai.ts`. In
    `ChatSettingsPanel`, provider "myai" is a frontend choice: the model list is the user's AIs,
    picking one PATCHes `ai_id`, and a `<fieldset disabled>` locks the AI's settings.
  - The list and panel show only on the Chat page and only at 900px or wider.
  - The grid uses `minmax(0,1fr)` so the status bar is never pushed off screen.
- **Theme.**
  - Tokens from the mockup are CSS variables in `index.css` (`:root` and `.dark`), mapped to
    Tailwind and shadcn names in `@theme inline`.
  - `theme.ts` toggles `.dark` (system, light or dark).
- **UI primitives.** `components/ui/*` are hand-written shadcn-style wrappers over `radix-ui`
  (Dialog, DropdownMenu) plus cva.

## i18n rules

- All UI text lives in `src/locales/{en,lo,th}.json`, in nested namespaces. This includes
  aria-labels, titles, placeholders and errors; never put text in components.
- English is the default and the fallback. Never detect the language from the OS or browser. The
  choice is stored in the backend setting `ui.language`.
- Plurals: English uses `_one`/`_other`; Lao and Thai use `_other` only.
- `scripts/i18n-check.mjs` fails on missing or extra keys or different `{{placeholders}}`. Every new
  string needs drafts in all three languages.
- Lao/Thai are AI drafts. Never call them reviewed.
- **Every new key also needs a `context.en.json` entry and a `priority.json` entry.** Run
  `pnpm i18n:meta`, then adjust the generated entries by hand. `i18n:check` fails without them.
- Translation review (Phase 3): `pnpm i18n:review-export`, then a person fills in
  `TRANSLATION_REVIEW.<lang>.md`, then `pnpm i18n:review-apply`.
  - Logic is in `scripts/i18n-lib.mjs`: pure functions that the app also imports, for
    `lib/translationStatus.ts`.
  - The "Draft translation" badge stays until every P1 key is reviewed for the current English
    (`review-state.json` stores a hash of it).
  - Never edit `review-state.json` by hand to remove the badge.
- Format dates and numbers with Intl (`lib/format.ts`).
- Thai and Lao have no spaces between words: use `wrap-anywhere` (`overflow-wrap:anywhere`) on user
  and model text. Layouts must tolerate longer translations.
- Fonts are bundled locally (`@fontsource` latin/latin-ext, thai, lao subsets only).
- `src/test/locales.test.tsx` renders the app in each language and fails if a raw key shows up.

## Rules from PROMPT.md that are easy to break

- Controls for later phases stay hidden until their phase is built, even though the mockup shows
  them. The rail lists only pages that exist.
  - Hidden now: Compare, Models, Knowledge, Dataset, Branch, Good/Bad, voice/mic, Read aloud,
    VRAM/RAM, and the System card.
- If a provider cannot do something (see `capabilities` from `/api/providers`), disable or hide the
  control and say why. Example: context length is disabled for LM Studio.
- Desktop-first, but keep the layout usable when narrow. Keyboard-friendly with visible focus.
  Respect reduced motion.
- Destructive dialogs open with focus on Cancel.
- Never fetch anything outside the app's own `/api`.
- Phase 6 (agent) screens are designed only after its threat model is approved.

## Git and workflow

- The repo root is `D:\local-llm-studio`. This folder is pushed to its own GitHub repo, and only
  when the user asks:
  `git subtree split --prefix=llm-frontend -b split/frontend && git push frontend split/frontend:main`
- Never add `Co-Authored-By: Claude` or any Claude attribution to commits or PRs.
- After UI work, compare the running app with `../ui-mockup.html`, list the differences, and tell
  the user what to check by hand in Lao and Thai.
