# Production readiness

This repository currently ships a **device-local authentication prototype**, not a production-ready multi-user finance service. Email addresses, PBKDF2 password hashes, and optional MFA secrets are stored in a user-selected local JSON file; ledger entries remain in browser local storage. Browser-side account partitioning is not server-enforced tenant isolation. Do not collect real customer financial data with this build.

## Before publishing this static prototype

- [ ] Use a supported, patched Node.js LTS release and `npm ci` from the committed lockfile.
- [ ] Create the release with `npm run build`; assess a server-backed identity service before supporting multiple devices or real customer accounts. Local JSON account files are not encrypted and must be protected by the device owner.
- [ ] Configure the web host's security headers, TLS certificates, SPA fallback and cache behavior. An Apache starting point is in `.htaccess`; verify the required Apache modules are enabled and adjust CSP when origins/features change.
- [ ] Keep the local JSON account file and browser storage out of public/static directories and prepare protected backups.
- [ ] Confirm the production build works at its final URL/base path, and check browser console/network errors, keyboard use, mobile layouts and supported browsers.
- [ ] Generate and archive `npm sbom --sbom-format=cyclonedx`; review license notices and vulnerability advisories for the exact release.
- [ ] Publish support/contact, privacy, retention, backup/export and incident-response information appropriate to the data and jurisdiction.
- [ ] Keep deployment credentials out of source control. Restrict write access to the release pipeline and retain a rollback artifact.

## Required before a real multi-user launch

- [ ] Add email verification, password reset, MFA recovery, session management and a production identity review.
- [ ] Implement account-scoped authorization on every read/write route; enforce tenant isolation on the server, never in client-side filters.
- [ ] Replace local-only persistence with a durable database and receipt storage. Define encryption, key management, retention/deletion, regional residency and access policies.
- [ ] Validate and bound all request bodies, uploaded files, amounts, dates and identifiers on the server. Add CSRF protection where cookie sessions are used, rate limits, abuse controls and safe error responses.
- [ ] Add tested encrypted backups, restore drills, disaster recovery objectives, audit trails and data export/deletion flows.
- [ ] Add production logging with secret/financial-data redaction, monitoring, alerting, dependency/security update ownership and an incident response process.
- [ ] Complete security and privacy review, accessibility review, load testing, and release verification against the actual production infrastructure.

These items require backend and operational work outside the current prototype. A successful frontend build alone does not satisfy them.
