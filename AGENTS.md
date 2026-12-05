# Project guide for coding agents

## Project

Personal Ledger is a local-first expense tracker built with React and Vite. UI and local account storage are in `src/`; accounts and per-account expense data are stored together in the user-selected JSON file through `src/localAccountFile.js` and `src/store.js`.

## Working conventions

- Keep the app local-first. Do not add third-party analytics, remote fonts, or external data services unless the user asks for them.
- Keep expense and income data compatible with the existing local-storage adapter and versioned JSON backup format.
- Treat imported backup files as untrusted input. Preserve validation in `src/backup.js`; do not weaken validation to make imports pass.
- Account records, password hashes, and each account’s ledger data are stored in a user-selected local JSON file. A browser-local session persists until sign out. Supported browsers can save directly with permission; browsers without direct file access keep an IndexedDB working copy and require downloading updated JSON copies for transfer. Data does not sync between devices. Do not claim encrypted storage, email verification, password recovery, cloud sync, or server-enforced tenant isolation.
- Match the existing compact React style and reuse existing components, CSS patterns, and Lucide icons where practical.
- Keep user-facing money formatting tied to the saved currency and locale preferences.
- For changes to persisted data, consider old browser data and backup compatibility before changing shapes or keys.
- Avoid editing generated output (`dist/`) or dependencies (`node_modules/`).

## Useful commands

- `npm run dev` starts Vite at port 5173.
- `npm run build` creates the production bundle in `dist/`.

## Project skills

Optional task playbooks live under `.agents/skills/`. Read a skill when its workflow matches the task. Try asking an agent to use `expense-feature` or `backup-safety` by name.

## Example prompts

- “Use the expense-feature skill to add a merchant field to expenses, including backup support.”
- “Use the backup-safety skill to review how imports validate transaction dates.”
- “Add a small feature to the tracker and follow AGENTS.md.”
