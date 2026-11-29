---
name: backup-safety
description: Review or change Daylight JSON backup import/export with careful validation, compatibility, and safe restore behavior.
---

# Backup safety workflow

Use this when changing backup creation, parsing, merging, or restore behavior.

1. Read `src/backup.js`, `src/store.js`, and the backup UI in `src/main.jsx` or `src/BackupImportDialog.jsx` as needed.
2. Trace the complete path: current state to exported JSON, parsed JSON to validated data, then validated data to storage. Treat every imported value as untrusted.
3. Preserve the `format` and `version` contract unless the change explicitly calls for a migration. If the shape changes, decide how older backups remain readable and document that behavior.
4. Validate types, bounds, unique identifiers, and references before writing anything. Restore should either complete safely or preserve the user's existing data.
5. Summarize the compatibility impact and the validation paths touched.

## Prompt to try

“Use the backup-safety skill to review whether a malformed receipt attachment could partially overwrite my saved data. Explain any issue and fix it.”
