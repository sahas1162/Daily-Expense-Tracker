# Tooling and asset certificate

**Project:** Daylight Expense Tracker  
**Certificate date:** 2026-11-29  
**Scope:** Source tree and locked npm dependency graph in this repository.

I reviewed the project's declared dependencies, lockfile, and font references on the certificate date. The project uses the following direct software packages:

| Package | Purpose | License declared by package |
| --- | --- | --- |
| React / React DOM | UI runtime | MIT |
| Vite | Development server and production bundler | MIT |
| Express | Minimal health API | MIT |
| lucide-react | Icon components | ISC |

The transitive npm dependency graph is pinned by `package-lock.json`; regenerate a software bill of materials for each release with `npm sbom --sbom-format=cyclonedx` and retain it with the release artifacts. Package metadata and included license files are the source of license terms; this summary is not a substitute for those notices.

## Fonts and external services

- The interface uses system sans-serif fonts (Arial with the platform sans-serif fallback).
- No font files are bundled, fetched from a CDN, or required at runtime.
- No paid APIs, hosted analytics, or third-party runtime services are configured in the source tree.
- npm is used to install/build packages. Hosting, domain, database, monitoring, email, and backup providers are deployment choices and may have their own charges; this project does not certify those services as free.

## Attestation and limits

This is a repository-level inventory, not a legal opinion, vendor audit, security certification, or guarantee about a deployment environment. Review the complete lockfile and upstream license notices before redistribution. Reissue this certificate whenever dependencies, fonts, or external services change.
