# Project guide for coding agents

## Project

Daylight is a local-first expense tracker prototype built with React, Vite, and a small Express health endpoint. The UI is in `src/`, the API shell is in `server/`, and browser persistence is managed by `src/store.js`.

## Working conventions

- Keep the app local-first. Do not add third-party analytics, remote fonts, or external data services unless the user asks for them.
- Keep expense and income data compatible with the existing local-storage adapter and versioned JSON backup format.
- Treat imported backup files as untrusted input. Preserve validation in `src/backup.js`; do not weaken validation to make imports pass.
- Never describe the prototype as providing accounts, encrypted storage, cloud sync, or tenant isolation. The API currently only provides a health endpoint.
- Match the existing compact React style and reuse existing components, CSS patterns, and Lucide icons where practical.
- Keep user-facing money formatting tied to the saved currency and locale preferences.
- For changes to persisted data, consider old browser data and backup compatibility before changing shapes or keys.
- Avoid editing generated output (`dist/`) or dependencies (`node_modules/`).

## Useful commands

- `npm run dev` starts the Vite development server.
- `npm run api` starts the prototype API at port 3001.
- `npm run build` creates the production bundle in `dist/`.

## Project skills

Optional task playbooks live under `.agents/skills/`. Read a skill when its workflow matches the task. Try asking an agent to use `expense-feature` or `backup-safety` by name.

## Example prompts

- “Use the expense-feature skill to add a merchant field to expenses, including backup support.”
- “Use the backup-safety skill to review how imports validate transaction dates.”
- “Add a small feature to the tracker and follow AGENTS.md.”
