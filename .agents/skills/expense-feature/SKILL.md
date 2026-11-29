---
name: expense-feature
description: Plan and implement a focused feature in the Daylight expense tracker while preserving local-first behavior, existing UI conventions, and saved data compatibility.
---

# Expense feature workflow

Use this when adding or changing a user-facing expense tracker feature.

1. Read the relevant code in `src/main.jsx`, `src/store.js`, and `src/styles.css`. Follow existing state and component patterns before introducing new abstractions.
2. Identify whether the feature changes transaction, category, budget, target, income source, preference, or receipt data. If it changes persisted data, account for existing browser data and JSON backup import/export.
3. Implement the smallest coherent change. Keep data local to the browser and do not add external services or dependencies without a direct request.
4. Keep keyboard labels, empty states, and the app's currency/locale formatting consistent with nearby screens.
5. Review the final diff for accidental changes to sample data, storage keys, or unrelated screens. Report the files changed and any compatibility considerations.

## Useful entry points

- Main UI and state: `src/main.jsx`
- Local persistence and seed data: `src/store.js`
- Shared visual rules: `src/styles.css`
- Backup serialization and validation: `src/backup.js`
- Date-target calculations: `src/targets.js`

## Prompt to try

“Use the expense-feature skill to add a note field to income entries and make sure it survives backup and restore.”
