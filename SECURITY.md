# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately to the business contact address configured for this site (`NEXT_PUBLIC_CONTACT_EMAIL`). Until that is set, report them to the repository owner.
Include the affected URL, the steps to reproduce, and the impact. Please don't run automated scans or denial-of-service tests against the production site.

We aim to acknowledge reports within 5 working days.
This is a target, not a contractual commitment. Adjust it once an owner is confirmed.

## Supported versions

Only the latest deployment of the `main` branch is supported. Fixes are deployed by redeploying `main`.

## Architecture in one paragraph

This is a static brand showcase built with Next.js 16 App Router: every page is prerendered, and one small proxy returns real 404s for unknown product URLs.
It has no database, no accounts, no API routes, no server actions, no file uploads and no server-side secrets.
Quote requests never reach a server we control. The visitor's browser builds a WhatsApp or Gmail link and the visitor sends the message themselves.

Main defences:
- A measured Content-Security-Policy and security headers (`src/lib/security-headers.ts`).
- Strict, allowlist-based input handling for quote links (`src/lib/quote.ts`).
- A gate on files added to `public/` (`scripts/check-assets.mjs`).
- Supply-chain checks in CI (`.github/workflows`).

## Running the security checks

```bash
npm run security        # npm audit (high+), registry signatures/provenance, lockfile + OSV.dev, asset gate
npm test                # includes tests/security.test.mjs (link integrity, input handling, CSP/headers, asset gate)
npx playwright test     # includes e2e/security.spec.ts (headers, CSP enforcement, privacy, host-header, methods)
npm run sbom            # CycloneDX SBOM of production dependencies
```

## Documents

- [docs/security/audit.md](docs/security/audit.md): attack surface, threat model, findings, OWASP Top 10:2025 and ASVS 5.0 coverage, CSP evidence and test results.
- [docs/security/operations.md](docs/security/operations.md): deployment hardening, hosting and account checklist, monitoring, incident response, asset ingestion and update procedures.
- [docs/security/phase9-release-gate.md](docs/security/phase9-release-gate.md): independent re-audit, findings fixed in Phase 9, and the release decision.
