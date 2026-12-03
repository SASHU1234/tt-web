# Security audit, threat model and verification

**Scope:** the repository at `D:\Machine Learning\TT website` and local production builds only. No staging or production environment exists, and no external system was tested.
**Date:** 2026-11-26. **Stack:** Next.js 16.4.6 (App Router, Cache Components, Turbopack), React 19.3.0, three.js 0.187, @react-three/fiber 9.8.2, drei 10.7.9, GSAP 3.15.1, Node 24.19.0, npm 12.1.0.

The audit makes no claim of absolute security or of OWASP certification.

## 1. Method and tools

| Tool | Version | Used for |
| --- | --- | --- |
| `npm audit` / `npm audit signatures` | npm 12.1.0 | GitHub-advisory vulnerabilities; registry signatures and provenance attestations |
| `scripts/supply-chain.mjs` (new) | — | Lockfile provenance (registry + integrity), install scripts, OSV.dev batch query of every installed version |
| secretlint + recommended preset | 14.1.0 | Secret scanning of source, docs, config and client/server build output. Coverage was proven with planted canaries; see section 6. |
| Local dynamic probe (Node `http`) | — | Host-header SSRF with a canary listener, proxy-bypass header, redirects, methods, file exposure, source maps, image optimizer, error leakage, headers |
| Strict report-only CSP + Playwright violation recorder | Playwright 1.65.1 | Measuring what the app actually needs before writing the CSP |
| Playwright e2e (`e2e/security.spec.ts` and existing specs) | 1.65.1 | Chromium 159, WebKit 27.2, emulated Pixel 7 / iPhone 14 |
| `node --test` (`tests/security.test.mjs`) | Node 24.19 | Link integrity, input handling, header/CSP builder, asset gate |
| Lighthouse | 13.6.0 | Best-practice and security audits, and performance |
| Manual code review | — | Every source file under `src/`, plus the config files |

Not available, and therefore not run:
- **OWASP ZAP:** needs Docker or Java, and neither is installed.
- **Semgrep / CodeQL:** no local runtime. CodeQL is configured to run in CI (`.github/workflows/codeql.yml`).
- **Gitleaks:** secretlint was used instead.
- **Git history scan:** the project isn't a git repository, so there's no history.
- **Firefox:** Playwright's Firefox build can't start on this machine (OS policy, `spawn UNKNOWN`). It runs in CI on Linux.

## 2. Attack surface inventory

| Surface | Detail |
| --- | --- |
| Public routes | `/`, `/products`, `/products/nfc`, `/products/nfc-qr`, `/how-it-works`, `/businesses`, `/faq`, `/contact`. All statically prerendered (○). |
| Metadata routes | `/sitemap.xml`, `/robots.txt`, `/opengraph-image`, `/icon.svg`, `/apple-icon`. All static. |
| Dynamic code | `src/proxy.ts`, matching `/products/:path+` only. Known ids pass through; anything else is internally rewritten to a 404. `/products/[id]` is partially prerendered for unknown ids. |
| API routes / server actions | **None.** `/api/enquiry` was removed in Phase 6 and returns 404. Forged `Next-Action` posts get `400 Invalid Server Action request`. |
| HTTP methods | GET/HEAD on pages. POST/PUT/DELETE/PATCH/OPTIONS/TRACE → `405 Allow: GET, HEAD`. |
| Framework endpoints | `/_next/static/*` (immutable assets). `/_next/image`: local `/media/**` only (changed from `/products/**` in Phase 9), quality 75 only, no remote sources, no SVG. |
| User input | Quote form only, client-side: stand, quantity, business name, category, branding (when offered), city, notes. It never reaches a server; it becomes the text of a WhatsApp/Gmail/mailto link. Route parameter: product `id` (allowlisted by the proxy). The app reads no query parameters. |
| External connections | Outbound **links** only: `wa.me`, `mail.google.com`, `mailto:`, plus Apple documentation. The server makes no outbound requests. Google Analytics (googletagmanager.com / google-analytics.com) is contacted **only** when `NEXT_PUBLIC_GA4_ID` is set. |
| Client storage | `sessionStorage["scroll-anchor"]`: section id and scroll fraction only. No cookies are set by the site itself; GA4 cookies only when it is configured and consent allows. |
| Server storage / files | None. There is no runtime file access apart from Next serving its build output. |
| Uploads / admin | None. |
| Third-party code in pages | None by default. `gtag.js` only when GA4 is configured. |
| Dependencies | 493 packages in the lockfile (86 production). No install scripts. |
| Deployment entry points | `next build` / `next start`, or any Next.js host. CI in `.github/workflows` (new). No Docker files, no deployment manifests. |

**Leftovers removed:**
- The create-next-app sample files in `public/` (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).
- The empty `.data/` folder of the removed enquiry store and its `.gitignore` entry.

No other leftovers were found: no payment, auth, database or webhook code, no test credentials, no debug routes.

## 3. Threat model

**Assets:**
1. Integrity of the site and its contact destinations, i.e. visitors must reach the *business's* WhatsApp and email.
2. Visitors' enquiry text: names, cities, phone numbers in notes.
3. Brand reputation and SEO standing.
4. Availability.
5. Deployment, domain and DNS accounts.
6. The supply chain of build dependencies and GitHub Actions.

**Trust boundaries:**
- Browser ↔ static origin/CDN.
- Visitor input ↔ generated links.
- Site ↔ third parties (WhatsApp, Gmail, Google Analytics).
- Developer machine and CI ↔ npm registry and GitHub Actions.
- Owner ↔ hosting, domain and DNS accounts.

**Attackers:**
- Opportunistic scanners and bots.
- Phishers who want to swap contact destinations.
- Malicious package publishers.
- Account takeover of hosting, registrar or GitHub.
- Volumetric DDoS.
- A curious visitor tampering with the form.

| Vector | Control | Residual |
| --- | --- | --- |
| XSS / script injection | No HTML sinks with untrusted data (only JSON-LD from config, `<`-escaped). React escaping. CSP blocks external scripts, `eval`, frames, plugins, `base` hijack and exfiltration (`connect-src 'self'`). | `script-src 'unsafe-inline'` is needed by statically rendered Next.js (see section 5), so CSP alone wouldn't stop an inline-injection bug. None exists today. |
| Contact-destination tampering via input | The number and address come only from configuration. User text is percent-encoded into a single parameter. Strict email allowlist. Tests try hostile payloads. | Configuration itself is trusted. Protect it with repository/account security. |
| Tampering via a compromised dependency | `npm ci --ignore-scripts`, provenance/signature checks, OSV + npm audit gates, Dependabot, SHA-pinned actions. | A malicious release of an existing dependency before advisories exist. |
| Clickjacking / framing | `X-Frame-Options: DENY` and `frame-ancestors 'none'`. | — |
| Host-header / cache poisoning | Canonicals, sitemap and OG use config. The proxy rewrite comes from `nextUrl`. Redirects are relative. Tested with a canary listener. | Edge caches must not vary on, or cache, unexpected `Host` values (CDN default). |
| SSRF | The server makes no outbound requests. The image optimizer is restricted to local `/media/**`. | — |
| Privacy leakage | No storage of enquiry text. Analytics properties allowlisted. GA consent denied by default. | GA4 sends usage data to Google when enabled; that is the owner's decision. |
| DoS / abuse | Static pages, no APIs, a cheap proxy, a constrained image optimizer. | Needs CDN/WAF rate limiting; not configured yet (see `operations.md`). |
| Account / DNS compromise | Out of the code's reach. | A checklist in `operations.md`. |

## 4. Findings

Severity follows impact × likelihood in *this* architecture. "Confirmed" means it was reproduced or observed; "theoretical" means a code-level weakness with no demonstrated exploit.

| ID | Severity | Finding (location) | Evidence | Remediation | Verification | Status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Medium | No Content-Security-Policy (`next.config.ts`, previous `headers()`) | Probe: no CSP header on any response (confirmed) | Measured CSP in `src/lib/security-headers.ts` (section 5) | `e2e/security.spec.ts`: exact header on 7 routes; 0 violations while browsing; injected script/eval/frame/object/base/exfiltration blocked | Fixed |
| F-02 | Low | No HSTS (deployment-dependent) | Probe: header absent (confirmed) | `Strict-Transport-Security: max-age=31536000`, sent only when the configured origin is https | Unit + e2e header tests | Fixed (no `includeSubDomains`/`preload` until all subdomains are verified) |
| F-03 | Low | No COOP/CORP; minimal Permissions-Policy (4 features) | Probe headers (confirmed) | COOP `same-origin`, CORP `same-origin` (`cross-origin` for link-preview images and icons), 18 features disabled | e2e header tests; WhatsApp/Gmail still open (noopener) | Fixed |
| F-04 | Low | Proxy rewrite target built from `request.url`, i.e. derived from the Host header (`src/proxy.ts`, previous line 13) | Canary listener received **no** request with forged `Host`/`X-Forwarded-Host` (theoretical) | Target from `request.nextUrl.clone()` (same origin by construction) | Probe and e2e: still 404, canary silent | Fixed (defence in depth) |
| F-05 | Low | Business-email validation allowed `?`, `&`, `=`, `%`, so a mis-set address could append `cc`/`bcc` to mailto/Gmail links (`src/lib/quote.ts`, `isEmail`) | Unit test reproduced `a@b.co?bcc=evil%40x.com` passing (confirmed) | Conservative allowlist `[A-Za-z0-9._+-]@domain`, max 254 characters | `tests/security.test.mjs` | Fixed |
| F-06 | Low | An unpaired UTF-16 surrogate in any field made `encodeURIComponent` throw during render, crashing the quote form (`src/lib/quote.ts`, `clean`) | Reproduced in a unit test (confirmed) | Replace with U+FFFD | Unit test | Fixed |
| F-07 | Low | Bidi override/isolate controls, C1 controls and U+2028/2029 passed into the message (visual reordering / "Trojan Source" style) | Unit test (confirmed) | Stripped; Tamil and ZWJ/ZWNJ preserved | Unit tests | Fixed |
| F-08 | Low | No upper bound on generated link length. Tamil text grows about 9× when encoded, so a maximum-length message could exceed WhatsApp/Gmail URL limits and fail silently | Max-length Tamil message gives a link above 8,000 characters (confirmed) | `MAX_LINK_LENGTH` guard: links blocked with a "copy the message" prompt | Unit test | Fixed |
| F-09 | Info | Quote validation trusted UI controls for product, category and branding values | Code review (theoretical; affects only the visitor's own message) | Server-independent allowlists in `validateQuote` | Unit test | Fixed |
| F-10 | Info | Footer accepted protocol-relative `//host` links from config as "internal" (`SiteFooter.tsx`) | Code review (theoretical) | Only https or `/path` (not `//`) | Code review, link e2e test | Fixed |
| F-11 | Low | Unused create-next-app files in `public/` | Directory listing (confirmed) | Removed; `scripts/check-assets.mjs` gates future files | Asset gate in CI and tests | Fixed |
| F-12 | Low | GA4 used an inline bootstrap script, which a strict CSP would have to allow; advertising and analytics consent defaulted to granted | Code review (confirmed) | Same-origin `/ga4-init.js`. Ads signals always denied; analytics denied until consent unless configured. CSP adds only Google's documented hosts when GA4 is on. | `e2e/no-contact.spec.ts` (GA build): 0 CSP violations, consent denied, only allowlisted parameters | Fixed |
| F-13 | Info | A fast double-click could open two WhatsApp/Gmail tabs | Code review | 1.5 s re-activation guard | Manual reasoning; existing e2e | Fixed |
| F-14 | Info | Framework headers `x-nextjs-cache`, `x-nextjs-prerender` and `x-nextjs-stale-time` reveal the stack | Probe | Can't be removed from `next.config`; strip at the CDN if wanted. `X-Powered-By` is already off. | — | Accepted |
| F-15 | Info | No CI, no automated security gates, no dependency update automation, no disclosure policy | Repository inspection | `ci.yml`, `codeql.yml`, `dependabot.yml`, `SECURITY.md` | YAML parsed; actions pinned to verified SHAs | Fixed in the repo; **activation requires pushing to GitHub** |
| F-16 | Info | Next 16 deprecation: `<Image priority>` | Next 16 docs | Replaced with `preload` | Build | Fixed |

**False positives reviewed:**
- The probe's "stack/paths leaked" flag on 404 pages came from a greedy regex matching minified CSS/JS. Bounded patterns found no stack traces or paths.
- `npm warn deprecated @secretlint/...-preset` is a packaging notice, not a vulnerability.
- The server log "Server Reference ID did not match" is the expected response to the forged server-action test.

**No critical or high findings.** Dependencies: 0 known vulnerabilities (npm audit; OSV.dev across 488 package versions).
Next.js 16.4.6 is the latest release and includes the 2026 security releases (fixes up to 16.4.5).
Two of those advisories touched features this site uses, Cache Components and next/og; both are patched in the installed version. React 19.3.0 has no advisory; 19.3.1 exists and should be taken in the normal update cycle, not urgently.

## 5. Content-Security-Policy: how it was derived

1. **Measure.** I built with the strictest possible policy in **report-only** mode (`script-src 'self'; style-src 'self'; img-src 'self'; worker-src 'none'; …`). I browsed all 9 routes in Chromium and WebKit while scrolling the 3D story, rotating the product viewer and opening the quote dialog. Result: 282 violation events of only 4 kinds:
   - `script-src-elem inline` on every page: Next.js streams page data in inline `<script>` tags.
   - `style-src-attr inline` on `/` only: two `style` attributes in the hero.
   - No image, font, connect, worker, frame or media violations.
2. **Refine.** I moved the hero's inline styles into CSS classes, making `style-src 'self'` enforceable. `data:`/`blob:` images and workers were dropped as not needed.
3. **Decide on scripts.** Nonces require dynamic rendering of every page, which disables static generation, CDN caching and partial prerendering (Next.js CSP guide). Hashes would need a per-page header computed after each build. Both cost the static/CDN architecture that is also the main DoS defence. **Exception:** `script-src 'self' 'unsafe-inline'`. It's mitigated because there are no untrusted HTML sinks, no external script origins, no `eval`, `object-src`/`base-uri`/`form-action`/`frame-*` are all `'none'`, and `connect-src 'self'` stops exfiltration. Experimental SRI was evaluated and not enabled: it's experimental and adds little when HTML and chunks come from the same origin.
4. **Enforce and verify.** With the final policy enforced: **0 violations** in both browsers. Injected external script, `eval` (run as page code), iframe, `<object>`, `<base>`, external image and external fetch are all blocked (`e2e/security.spec.ts`).
5. **Drop `upgrade-insecure-requests`.** WebKit applies it to `http://localhost`, breaking any non-https build. All resources are same-origin or https, and HSTS covers transport.

Final production policy (GA4 off):

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self'; font-src 'self';
connect-src 'self'; worker-src 'none'; media-src 'none'; frame-src 'none'; frame-ancestors 'none';
object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'
```

- **GA4 enabled:** adds `https://www.googletagmanager.com` to `script-src`, `https://*.google-analytics.com` and `https://*.googletagmanager.com` to `img-src`, and `https://*.google-analytics.com`, `https://*.analytics.google.com` and `https://*.googletagmanager.com` to `connect-src`. These are Google's documented hosts; the subdomain wildcards are a documented exception for regional collection endpoints.
- **Development:** adds `'unsafe-eval'` (React debugging), never in production.
- **Diagnostics:** `CSP_REPORT_ONLY=true` switches to report-only, and `CSP_REPORT_URI` adds `report-uri` / `report-to`.

## 6. Coverage matrices

### OWASP Top 10:2025

| Category | Applicable | Protection | Validation | Result |
| --- | --- | --- | --- | --- |
| A01 Broken Access Control | Mostly N/A: no protected functions, users or data | Static public content; only GET/HEAD; no IDs to enumerate; the proxy allowlists product ids | Methods/404 e2e tests, proxy-bypass header test | Pass |
| A02 Security Misconfiguration | Yes | Header set, no source maps, no `X-Powered-By`, no sample files, image optimizer locked down, no stack traces | Header e2e on 7 routes + static chunk, file-exposure and error-page tests | Pass |
| A03 Software Supply Chain Failures | Yes | `npm ci --ignore-scripts`, signature/provenance check, npm audit + OSV gates, Dependabot, SHA-pinned actions, SBOM, dependency review on PRs | `npm run security`, CI YAML | Pass locally; CI gates take effect once pushed to GitHub |
| A04 Cryptographic Failures | Partly: transport only | HSTS when https; no custom cryptography; no secrets | Header tests | Pass; TLS configuration is the host's responsibility |
| A05 Injection | Yes: XSS, URL/parameter, mailto header injection; SQL/NoSQL/command/template N/A (no database, shell or templates) | React escaping, CSP, encoded single parameters, allowlists, control-character stripping | Unit hostile-payload tests, e2e injection/CSP tests | Pass |
| A06 Insecure Design | Yes | No server-side enquiry handling or storage by design; contact destinations config-only | Threat model, privacy e2e test | Pass |
| A07 Authentication Failures | N/A | No authentication | — | N/A |
| A08 Software or Data Integrity Failures | Yes | Lockfile integrity, registry signatures, pinned actions, asset-ingestion gate, no CDN-hosted runtime code | supply-chain script, asset gate tests | Pass |
| A09 Security Logging and Alerting Failures | Limited | No customer data logged; CSP reporting hook; monitoring plan | — | **Needs hosting-side monitoring** (`operations.md`) |
| A10 Mishandling of Exceptional Conditions | Yes | Generic 404/400/405 responses; WebGL context loss and no-WebGL fallbacks; link-length and encoding guards | Error-page, context-loss and fallback tests | Pass |

### Other classes

| Class | Status |
| --- | --- |
| CSRF | N/A: no state-changing endpoints, no session cookies. `form-action 'none'`. |
| Open redirect | No redirect parameters. Next normalises `//host` paths to relative `/host` (tested). |
| Directory traversal / file exposure | `/_next/static/%2e%2e/...`, `/.env`, `package.json` and others return 404 (tested). |
| Host-header injection / cache poisoning | Not reflected (tested). Ensure CDN cache keys don't include arbitrary Host values. |
| Cache deception | Static assets are immutable and content-hashed; 404s are `no-store`; there are no personalised pages. |
| Request smuggling | Handled by Node's HTTP parser and the hosting edge; no custom parsing. |
| Insecure deserialisation | Only `JSON.parse` of the site's own sessionStorage value, wrapped in try/catch. |
| Prototype pollution | No merging of untrusted objects; state keys are fixed in code. |
| HTTP parameter pollution | The app reads no query parameters. Generated links carry exactly one user parameter (tested). |
| Cross-origin leakage | COOP/CORP, `Referrer-Policy: strict-origin-when-cross-origin`, no CORS headers. |
| Resource exhaustion | No APIs; image optimizer constrained; WebGL contexts lazy and capped. Volumetric protection is the host's job. |
| Clickjacking | DENY + `frame-ancestors 'none'`. |
| Tabnabbing | Every `target="_blank"` has `rel="noopener noreferrer"` (tested). |
| Device permissions | None requested; Permissions-Policy disables 18 features. A test spies on `permissions.query`, `getUserMedia`, geolocation and `NDEFReader`. |

### ASVS 5.0.0 areas

Mapped by requirement area. Chapter names are taken from the ASVS 5.0.0 document and were not re-verified from the PDF in this session.

| Area | Relevance here |
| --- | --- |
| Encoding and Sanitization | Applicable: context encoding into URLs, control/bidi stripping, no HTML sinks |
| Validation and Business Logic | Applicable (client-side only): allowlists, numeric ranges, length limits |
| Web Frontend Security | Applicable: CSP, headers, noopener, framing, storage |
| API and Web Service | N/A (no APIs) |
| File Handling | Build-time only: asset gate for `public/` |
| Authentication, Session Management, Authorization, Self-contained Tokens, OAuth and OIDC | N/A (no accounts or sessions) |
| Cryptography | N/A beyond TLS (no custom cryptography) |
| Secure Communication | HSTS; TLS configuration delegated to the host |
| Configuration | Applicable: env handling, no secrets, headers, debug off |
| Data Protection | Applicable: no persistence of enquiry data, analytics allowlist |
| Secure Coding and Architecture | Applicable: minimal surface, dependency hygiene, CI gates |
| Security Logging and Error Handling | Generic errors; logging and alerting at the host level (pending) |
| WebRTC | N/A |

## 7. Test evidence (this session)

| Check | Result |
| --- | --- |
| `npm audit` | 0 vulnerabilities (493 packages) |
| `npm audit signatures` | 419 verified registry signatures, 98 verified attestations |
| `scripts/supply-chain.mjs` | All 493 lockfile entries from registry.npmjs.org with integrity; 0 install scripts; OSV.dev 0 vulnerabilities in 488 versions |
| secretlint 14.1.0 | 0 findings in source/docs/config and 490 build files. Canary secrets planted in both scopes were detected, proving coverage. Findings: (a) a config file saved with a UTF-8 BOM silently loaded no rules; (b) the `.next` build folder must be scanned as a copy. Both are handled in CI. |
| Local probe | No SSRF (canary silent); proxy not bypassable; relative redirects; 405 on non-GET; no sensitive files; no source maps; optimizer rejects remote, SVG and q=100 |
| CSP strict probe → enforced | 282 → **0** violations (Chromium + WebKit, 9 routes + interactions) |
| Unit tests (`npm test`) | **28/28 pass** (15 quote/config + 13 security) |
| Playwright (Chromium, WebKit, Pixel 7 and iPhone 14 emulation, no-contact+GA4 build) | **112 passed, 0 failed, 24 skipped by design**. Skips: HTTP-level and SEO checks run once in Chromium; WebKit's Tab key skips links; the clipboard API is Chromium-only. |
| Production build | Success; all 8 content pages still static (○) |
| Lighthouse 13.6.0 (production config) | Best practices 100, SEO 100, accessibility 100 on home and product pages |
| Hidden-character scan | 0 bidi or control characters in source (one stray BOM in `scripts/perf.mjs` removed) |

## 8. Performance before and after hardening

Same build configuration and machine (GTX 1650, local production server). These are lab measurements, not field data.

| Metric | Phase 7 | After Phase 8 |
| --- | --- | --- |
| Probe LCP / TBT / CLS | 1,452 ms / 622 ms / 0 | 748 ms / 667 ms / 0 |
| Slowest interaction (lab) | 120 ms | 72 ms |
| Story frames avg / over 33 ms | 16.67 ms / 0 | 16.67 ms / 0 |
| Transfer (localhost) | 550 KB | 585 KB |
| Lighthouse mobile home: score / TBT | 72 / 1,982 ms | 71 / 2,134 ms |
| Lighthouse desktop home: score / TBT | 90 / 231 ms | 81 / 368 ms |

Differences in LCP and TBT are within lab run-to-run variance; no rendering mode changed. The one structural cost is about 1 KB of security headers per response (+35 KB per page load across about 40 requests).

## 9. Residual risks

1. `script-src 'unsafe-inline'` (static-rendering constraint). Revisit if Next.js gains build-time hashes for inline flight data, or if the site moves to dynamic rendering for another reason.
2. No CDN/WAF, rate limiting or DDoS protection is configured yet (hosting not chosen).
3. CI, CodeQL and Dependabot are only active once the code is pushed to GitHub with branch protection.
4. GA4, when enabled, sends usage data to Google. Consent obligations depend on audience and jurisdiction and need the owner's legal review.
5. Real-device and Firefox testing is still outstanding.
6. Configuration (contact number, email, domain) is trusted. Protect the repository and hosting accounts (MFA, least privilege).
