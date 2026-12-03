# Phase 9: independent security audit and release gate

**Date:** 2026-11-26. **Auditor role:** independent reviewer. I did not write the Phase 8 hardening. I treated its report (`docs/security/audit.md`) as claims to check, not as evidence.
**Scope:** this repository and local production builds on `localhost` only. No staging or production environment exists. No external system was scanned.
**Stack verified:** Next.js 16.4.6 (latest on npm), React 19.3.0, three.js 0.187.0, @react-three/fiber 9.8.2, drei 10.7.9, GSAP 3.15.1. Runtime: Node 24.19.0, npm 12.1.0.

## 1. Release decision

| Gate | Decision | Reason |
| --- | --- | --- |
| Final product asset integration | **PASS** | Two defects would have hit this phase directly. Both are fixed and verified: a script-in-SVG gate bypass (P9-01) and photos returning 404 (P9-02). |
| Staging deployment | **CONDITIONAL PASS** | The code has no known critical, high or medium issues. Conditions: set `NEXT_PUBLIC_NOINDEX=true`, restrict access to previews, and serve over HTTPS. |
| Public production deployment | **FAIL** (for now) | This is not a code vulnerability. The release blockers are outside the repository: no hosting, TLS/HSTS, CDN/WAF, DDoS protection or monitoring yet. CI gates are not active, because this is not a git repository. Real brand and contact configuration is missing. Real-device and Firefox testing is still outstanding. See section 6. |

No critical or high-severity vulnerability remains open in the repository.

## 2. Findings from this audit

Severity is impact × likelihood for this static architecture. "Confirmed" means I reproduced it.

| ID | Severity | Finding | Evidence | Fix | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- |
| P9-01 | **Medium** | The SVG asset gate (`scripts/check-assets.mjs`) missed namespace-prefixed elements (`<h:script>`, `<s:script>`) and character-reference encoding (`javascript&#58;`). Every `.svg` was also served under the page CSP (`script-src 'unsafe-inline'`). A malicious or compromised artwork file could therefore pass CI and run script on the site origin when opened directly. From there it could open the site and rewrite the WhatsApp/Gmail destinations, because the pages are same-origin. | **Confirmed.** The gate reported 0 problems for a probe SVG. Opening `/zz-audit-xss.svg` on the production build ran its script on `localhost`. | (1) Every `.svg` response now gets `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; sandbox` (`src/lib/security-headers.ts` `svgHeaders`, `next.config.ts`). (2) The gate now matches prefixed element names, decodes numeric character references, and checks `javascript:` with tabs and line breaks removed. | Same probe after the fix: the document origin is `null` (sandboxed) and the script did not run. The gate now rejects all 4 bypass samples. New unit test; new e2e assertion on `/icon.svg`. | Fixed |
| P9-02 | Functional blocker (not security) | The docs said to put product photos in `public/products/` (`operations.md` §8, `docs/seo/README.md` §7), and the image optimizer allowed only `/products/**`. But `src/proxy.ts` matches `/products/:path+` and returns 404 for anything that isn't a product id. So every photo would have returned 404, both directly and through `/_next/image`. | **Confirmed.** Probe PNG in `public/products/`: direct 404, optimizer 404. | Photos now live in `public/media/`. `images.localPatterns` is now `/media/**`. The docs are updated. | Probe PNG in `public/media/`: direct 200, optimizer 200. q=100, SVG, files outside `/media` and remote URLs still return 400. `/products/unknown` still returns 404. | Fixed |
| P9-03 | Low | The asset gate skipped every file *named* `ga4-init.js` anywhere under `public/`, so a nested file with any contents bypassed all checks. | **Confirmed** by unit test. | The allowlist now matches the path relative to `public/`. Only the root copy is allowed. | Unit test | Fixed |
| P9-04 | Low | CI runs secretlint through `npx --yes secretlint@14.1.0`. Its dependency tree is resolved at run time with no lockfile, unlike everything else in CI. | Workflow review. Locally the command did load the preset and caught a planted GitHub-token canary. | Not changed. Recommendation: add `secretlint` and `@secretlint/secretlint-rule-preset-recommend` as pinned devDependencies and call them from `node_modules`. | — | Open (low) |
| P9-05 | Info | The critical React Server Components RCE advisory (GHSA-xqc2-xf4c-x3h3, published 2026-11-10) lists `react-server-dom-*` 19.3.0 as vulnerable. Phase 8 said "React 19.3.0 has no advisory", which is true only for the `react` package. Scanners can't see this one, because Next vendors its own copy. | I checked the code Next vendors in `next/dist/compiled/react-server-dom-{turbopack,webpack}`. It contains the 19.3.1 Flight fix (the new reply backing store, stream-chunk namespace and response symbol), despite its `19.3.0-canary-…-20261002` label. The matching Next advisory (GHSA-673q-mjm6-r5xr) was fixed in 16.4.1. | No change needed. Take `react`/`react-dom` 19.3.1 in the normal update cycle. | — | Not affected |
| P9-06 | Info | Documentation drift: the SEO README said the first gallery image uses `priority`, but the code uses `preload` (Next 16). | Code review | Docs corrected | — | Fixed |

## 3. Earlier findings (Phase 8), checked again

| ID | Claim | Independent result |
| --- | --- | --- |
| F-01 CSP | Measured CSP enforced | **Verified** on the live build for pages, 404s and static chunks. Browser enforcement is covered by e2e (section 5). The rationale for `'unsafe-inline'` matches the Next 16 CSP guide: nonces force dynamic rendering, and PPR is incompatible with nonce-based CSP. |
| F-02 HSTS | Only for an https production origin | **Verified.** Unit test covers the logic; e2e checks the header on the https-configured build. The header is absent on a plain build, as designed. |
| F-03 COOP/CORP/Permissions-Policy | Present | **Verified** live. CORP is `cross-origin` on `/opengraph-image` and `/icon.svg`. |
| F-04 Proxy rewrite from `nextUrl` | No Host-derived rewrite | **Verified** in code. Forged `Host`/`X-Forwarded-Host` aren't reflected. The `x-middleware-subrequest` bypass still returns 404. |
| F-05 to F-09 Input handling | Allowlists, encoding, control-character stripping, link-length guard | **Verified** in code and by 29 unit tests, including hostile-payload e2e. |
| F-10 Footer links | No protocol-relative links | **Verified** in code. |
| F-11 Sample files removed; asset gate | Gate rejects scripted SVG | **Incomplete:** bypassable (P9-01, P9-03). Now fixed. |
| F-12 GA4 | Same-origin bootstrap, consent denied by default | **Verified** in code. Covered by e2e on the GA4 build. |
| F-13 Double-click guard | 1.5 s guard | **Verified** in code. |
| F-14 `x-nextjs-*` headers | Accepted | **Observed.** Info only; strip them at the CDN if wanted. |
| F-15 CI, CodeQL, Dependabot, SECURITY.md | Present | **Verified** that the files exist. All 5 pinned action SHAs match their release tags on GitHub. **Not active:** the folder is not a git repository. |
| F-16 `priority` → `preload` | Done | **Verified** in code. |
| Removed `/api/enquiry` | Returns 404 | **Verified** live. |

## 4. Coverage of the audit brief

| Area | Result |
| --- | --- |
| Dependency versions and advisories | `next` 16.4.6 is `latest`. Every Next.js advisory published in 2026 affects ≤ 16.4.4 only (checked against the GitHub Advisory Database). React RSC advisory: see P9-05. |
| HTTP security headers (live production build) | CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy (18 features), COOP and CORP are present on HTML, 404s and static chunks. No `X-Powered-By`. 404s are `no-store`. |
| CSP enforcement | Enforced, not report-only. SVGs now get their own sandboxed policy. |
| Input validation | Client-side allowlists and length limits, `encodeURIComponent` into single parameters, recipient from configuration only. |
| WhatsApp/Gmail links | `wa.me/<configured digits>?text=` only; Gmail `to` is the configured address; `mailto` takes only `subject` and `body`; every `target="_blank"` has `noopener noreferrer`. |
| External resources | None by default. GA4 hosts only when `NEXT_PUBLIC_GA4_ID` is valid. Image optimizer: local `/media/**`, q=75 only. |
| Secrets | No server secrets by design. secretlint 14.1.0 found 0 findings over source, docs, config, `.github`, `.claude` and `public`. A planted canary was detected. No `.env` files exist except `.env.example`. |
| Error handling | Generic 400/404/405 responses with no stack traces or paths (live probe and e2e). There is no custom `error.tsx`; the Next production default reveals nothing. |
| Public file exposure | `public/` contains only `ga4-init.js`. `/.env`, `package.json`, `next.config.ts`, `src/…`, `.next/BUILD_ID` and traversal variants all return 404. No source maps. |
| Abandoned endpoints | `/api/enquiry` 404. Forged Server Action calls get a generic 400. POST/PUT/DELETE/PATCH/OPTIONS/TRACE get 405. |
| CI/CD gates | Well designed (`contents: read`, `persist-credentials: false`, `npm ci --ignore-scripts`, signatures, audit, OSV, secret scan, CodeQL, dependency review). Inactive until pushed; see P9-04. |
| WebGL, SEO, mobile | Covered by the e2e run in section 5. |

## 5. Tests I ran (this session)

| Check | Result |
| --- | --- |
| `npm audit` (all / production only) | 0 vulnerabilities (493 packages) |
| `npm audit signatures` | 419 verified registry signatures, 98 verified attestations |
| `node scripts/supply-chain.mjs` | 493 lockfile entries, all from registry.npmjs.org with integrity; 0 install scripts; OSV.dev: 0 vulnerabilities in 488 versions |
| GitHub Advisory Database (next, react, react-dom, react-server-dom-*, three, gsap, drei) | No open advisory for the installed versions; P9-05 not affected |
| secretlint 14.1.0 (CI globs + `.claude`) | 0 findings; planted canary detected |
| `npm run lint` / `npx tsc --noEmit` | Pass / pass |
| `npm test` | **29/29 pass** (was 28; new tests for P9-01 and P9-03) |
| `npm run check:clearance` | Pass (0.8 mm closest approach) |
| `node scripts/check-assets.mjs` | 0 problems in `public/`; rejects all 4 bypass samples |
| `npm run build` | Success, before and after the fixes. All 8 content pages are static (○); `/products/[id]` is partial prerender (◐) for unknown ids; Proxy active. |
| Live probe of the production build (`next start`) | Results in sections 2 to 4 |
| Browser reproduction of P9-01 | Before the fix: the script ran on the site origin. After: origin `null`, the script did not run. |
| Playwright e2e, after the fixes (Chromium 159, WebKit, emulated Pixel 7 and iPhone 14, no-contact + GA4 build; two fresh production builds) | **112 passed, 0 failed, 24 skipped by design** in 2.3 min. This includes the security suite (headers, the new SVG sandbox assertion, CSP enforcement with 0 violations, injection blocking, link integrity, privacy), the SEO suite (titles, canonicals, sitemap, structured data, real 404s), WebGL story tests (context loss, resize, reverse scroll, reload), the no-WebGL and reduced-motion fallbacks, and mobile (no horizontal overflow, bottom-sheet quote dialog, touch). The one "failed" string in the log is the server's expected message for the forged Server Action test. |

Not run:
- **OWASP ZAP:** needs Docker or Java, and neither is installed.
- **Semgrep / CodeQL:** no local runtime. CodeQL runs in CI once the code is pushed.
- **Gitleaks / git history scan:** this folder is not a git repository.
- **Firefox:** Playwright's Firefox can't start on this machine, as Phase 8 also found. It runs in CI.
- **Physical phones:** mobile results come from emulation only.

## 6. Infrastructure requirements (outside the repository)

These block public production. Details are in `operations.md` §1–§6.
1. Create a git repository and push it to GitHub. Turn on branch protection with the required checks `verify`, `e2e` and `CodeQL`, plus secret scanning, push protection and Dependabot alerts. Until then, none of the CI gates run.
2. Hosting with HTTPS only, an HTTP→HTTPS redirect, and TLS 1.2 or later. Confirm that `Strict-Transport-Security` is present on the live domain.
3. A CDN with WAF, rate limiting (`/_next/image`, `/products/*`) and DDoS protection. Verified bots must stay allowed. Edge cache keys must not vary on arbitrary `Host` values. HTML is sent with `s-maxage=31536000`, so the CDN must purge on every deploy (managed Next.js hosts do this automatically).
4. Production configuration: `NEXT_PUBLIC_SITE_URL` (https), `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CONTACT_EMAIL`, and the real brand name in `src/config/site.ts`. Without `NEXT_PUBLIC_SITE_URL`, a production build silently falls back to `http://localhost:3000` canonicals and `noindex`.
5. Staging and previews: `NEXT_PUBLIC_NOINDEX=true` and access protection.
6. Accounts: MFA on the registrar, DNS, hosting, GitHub and Google accounts. Registrar lock, DNSSEC and CAA records.
7. Monitoring: uptime checks, host logs, and a CSP report endpoint (`CSP_REPORT_URI`).
8. Testing: Firefox in CI, plus at least one real iPhone and one real Android phone.

## 7. Remaining risks

1. `script-src 'unsafe-inline'`: a structural limit of statically rendered Next.js, and documented. It is mitigated because there are no untrusted HTML sinks and `connect-src`, `object-src`, `base-uri`, `form-action` and `frame-*` are all locked down.
2. Asset trust: the gate is pattern-based. The SVG sandbox header now removes the impact of anything it misses when a file is opened directly, and SVGs shown through `<img>` never run script. Inline SVG pasted into React components is not covered by either control and needs code review.
3. Supply chain: there is no defence against a malicious new release of an existing dependency published before any advisory exists. Lockfile, signature and OSV gates only help once CI is active.
4. GA4, once enabled, sends usage data to Google. Consent duties need the owner's legal review.
5. P9-04 (CI secretlint not pinned) is still open.
