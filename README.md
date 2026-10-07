# Local LLM Studio: frontend

React + TypeScript + Vite, Tailwind CSS, shadcn/ui-style components, react-i18next,
Zustand and TanStack Query. The backend lives in `../llm-backend` (see its README for the full setup,
start scripts and troubleshooting).

Requires Node.js 22.13 or newer and pnpm (pinned in `packageManager`). Do not use npm.

```bat
pnpm install
pnpm build        :: production build in dist/, served by the backend
pnpm dev          :: dev server on http://localhost:5173 (backend needs DEV_ORIGIN=http://localhost:5173)
pnpm typecheck
pnpm lint         :: eslint + i18n:check
pnpm test        :: Vitest
pnpm i18n:check   :: lo/th must have the same keys and {{placeholders}} as en
```

UI strings live in `src/locales/{en,lo,th}.json`. Lao and Thai are AI-drafted and not yet reviewed.
