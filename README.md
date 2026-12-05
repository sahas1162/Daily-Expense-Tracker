# Personal Ledger

A responsive, local-first expense tracking prototype built with React and Node.js.

## Run locally

1. Install Node.js 20 or newer.
2. Open a terminal in this folder and run `npm install`.
3. Run `npm run dev` and open `http://127.0.0.1:5173`.
4. Choose or create a `personal-ledger-accounts.json` file, then create an account with an email address and a password of at least 12 characters.

## Release and deployment

Run `npm ci` and `npm run build` to create the web bundle. Accounts and ledger storage run in the browser, so the app does not need an auth server. The Apache header and SPA fallback starting configuration in `public/.htaccess` is copied into `dist/`; enable the Apache `mod_rewrite`, `mod_headers`, and `mod_expires` modules before relying on it. This project uses system fonts and does not fetch fonts from a paid or external font service.

See [PRODUCTION-READINESS.md](PRODUCTION-READINESS.md) for the launch checklist and limitations, and [TOOLING-CERTIFICATE.md](TOOLING-CERTIFICATE.md) for the reviewed tool, package, font, and external-service inventory.

## Included in the prototype

- Dashboard with monthly income, spending, and balance summaries
- Expense and income entry, including recurring expense flags
- Mark expense entries as paid by credit; credit-paid totals can have a daily, monthly, yearly, or custom target with the existing in-app and browser alerts
- Separate expense categories and income sources; add expected amounts to a source and its optional sub-fields
- In-app reminder when an income entry exactly matches the selected source or sub-field expected amount; browser notification when permission is enabled
- Category and activity filters, search, and CSV export
- Create, rename, and reorder expense categories; the saved order is reused in expense category pickers
- Export or restore a versioned JSON backup with entries, receipts, categories, income sources, budgets, targets, lending records, monthly savings targets, purses, currency, and locale
- Monthly category budgets and reports
- Daily, monthly, yearly, and custom date range spending targets with browser alerts and a saved in-app notification bell when exceeded
- Lending records with expected return dates, overdue reminders, and monthly lending totals compared with savings targets
- Named purses for planned future expenses; contributions count as expenses when added, and purchases paid from a purse reduce its balance without counting a second time
- Receipt file attachment stored with its expense in this browser
- Per-browser currency and locale preferences
- Email and password registration and sign-in, with account-scoped browser data
- Optional authenticator-app MFA using six-digit TOTP codes
- New accounts start with standard category and budget presets; existing anonymous browser data is moved to the first account registered in that browser

## Current data and security limits

Account emails, PBKDF2 password hashes, and optional MFA secrets are written to the chosen JSON file on the device. Supported browsers remember the file handle with browser permission; unsupported browsers require importing the file and saving a newly downloaded copy after account changes. Sign in again after a reload. Expense records still stay in browser local storage under a per-account key; the current step does not yet move ledger records into the JSON file. Neither account files nor ledger entries sync between devices. Browser local storage is not encrypted app storage and has limited capacity; the accounts JSON file is readable on the device and should be kept private.

This is still a local prototype, not a production identity service. It does not verify email addresses or provide password reset or MFA recovery codes. Keep the selected accounts file and exported ledger backups somewhere private. Browser-side account scoping is for organizing data on this device, not server-enforced tenant isolation. Cloud sync and the Android app remain future work.
