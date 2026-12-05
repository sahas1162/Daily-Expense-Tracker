# Personal Ledger

A responsive, local-first expense tracking prototype built with React and Node.js.

## Run locally

1. Install Node.js 20 or newer.
2. Open a terminal in this folder and run `npm install`.
3. Run `npm run dev` and open the local URL printed by Vite (usually `http://localhost:5173`).
4. In a second terminal, run `npm run api` to start the first-party API shell at `http://localhost:3001/api/health`.

For this UI prototype, the website works without the API process. The API currently only exposes a health endpoint and marks where account-scoped sync endpoints will live.

## Release and deployment

Run `npm ci` and `npm run build`, then deploy the contents of `dist/` as the site document root over HTTPS. The Apache header and SPA fallback starting configuration in `public/.htaccess` is copied into `dist/`; enable the Apache `mod_rewrite`, `mod_headers`, and `mod_expires` modules before relying on it. Other hosts need equivalent HTTPS, response headers, SPA fallback, and caching configuration. This project uses system fonts and does not fetch fonts from a paid or external font service.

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
- Sample data that is shown on first use

## Current data and security limits

Entries, budgets, preferences, and receipt attachments are stored in the current browser profile using local storage. They stay on that browser and do not sync to another browser or device. Browser local storage is not encrypted app storage and has limited capacity. This prototype does not yet implement account creation, MFA, cloud storage, or the future Android app.

The `src/store.js` adapter is the boundary for replacing browser persistence with authenticated first-party sync. Before using real accounts, implement server-side authentication, MFA and recovery, account-scoped authorization on every data route, durable database and receipt storage, and sync conflict handling. Do not treat client-side filtering as tenant isolation.
