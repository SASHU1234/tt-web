# Deployment security, monitoring and incident response

Who does what:
- **Repo:** already done in this repository.
- **Owner:** needs account access, which only the business owner has; nothing in this list has been configured yet.

## 1. Before going public (release blockers)

| # | Action | Who |
| --- | --- | --- |
| 1 | Push to a GitHub repository; enable branch protection on `main` (PR reviews, required checks `verify`, `e2e`, `CodeQL`), secret scanning, push protection and Dependabot alerts | Owner |
| 2 | Choose hosting. Vercel, Netlify and Cloudflare Pages all run Next.js 16 Proxy and static output. A VPS works but adds the server hardening in section 4. | Owner |
| 3 | Set `NEXT_PUBLIC_SITE_URL=https://…`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CONTACT_EMAIL` for **production** builds only; set `NEXT_PUBLIC_NOINDEX=true` on every preview/staging environment | Owner |
| 4 | Serve over HTTPS only, with an automatic HTTP→HTTPS redirect at the host and TLS 1.2+ (host default). Then confirm `Strict-Transport-Security` on the live site. | Owner |
| 5 | Put the site behind a CDN with WAF, rate limiting and DDoS protection (section 3) | Owner |
| 6 | Restrict preview deployments (Vercel Deployment Protection, Netlify password protection, or Cloudflare Access) | Owner |
| 7 | Run the post-deploy checks (section 5) against production | Owner + repo scripts |

## 2. Domain and account security checklist

- **MFA** (hardware key or authenticator app, not SMS) on the registrar, DNS provider, hosting, GitHub and Google (Search Console/Analytics/Gmail) accounts.
- **Registrar transfer lock** on. **DNSSEC** on, if the registrar and DNS host support it. CAA records naming only the certificate authority you use.
- **Least privilege:** deploy tokens scoped to this project only, with expiry. No personal access tokens in CI (the workflows need none).
- **Recovery:** two owners on every critical account, and recovery codes stored offline.
- **Rotation:** this project has no server secrets. Rotate hosting/registrar tokens when people leave, or yearly.
- **Backups and rollback:** the repository *is* the backup. Hosting keeps previous deployments, so roll back by promoting the last good deployment (Vercel "Instant Rollback", Netlify "Publish deploy") or by redeploying a previous commit.

## 3. Edge protection (CDN / WAF / DDoS)

Pages are static, so a CDN can absorb most traffic. Recommended settings, for example on Cloudflare (equivalents exist on Vercel Firewall and Netlify):
- Proxy (orange-cloud) the domain. **Always Use HTTPS** on. Minimum TLS 1.2.
- **Rate limiting:** `/_next/image` about 60 requests/min per IP; `/products/*` about 120/min per IP. Don't limit `/_next/static/*` (immutable and cached).
- **Managed WAF rules** in "log" mode first, then "block" after a week with no false positives.
- **Bot management:** use the provider's verified-bot allowlist so **Googlebot and Bingbot are never challenged**. Never put a challenge on the HTML pages for all visitors; it harms SEO and conversions.
- **Origin protection (VPS only):** firewall the origin to the CDN's IP ranges so attackers can't bypass the CDN.
- **Optional:** strip the `x-nextjs-*` response headers at the edge (Transform Rules).

DDoS protection is **not** active until these are configured and verified on the live domain.

## 4. If self-hosting (VPS / Docker)

There is no Dockerfile in this repository. If you add one:
- Use a multi-stage build on `node:24-slim` (or distroless), with `output: "standalone"`.
- Run as a non-root `USER`, with a read-only root filesystem and `--cap-drop ALL`.
- Keep no secrets in the image, and scan it (e.g. `docker scout` / Trivy) in CI.

On a VPS:
- **Runtime and OS:** a supported Node LTS (24.x); automatic OS security updates.
- **Network and access:** a firewall allowing only 443 (and 80 for redirects) from the CDN; SSH with keys only, no root login and fail2ban; the app behind a reverse proxy (nginx/Caddy) that sets `X-Forwarded-For`.
- **Process:** a systemd unit with `NoNewPrivileges`, `ProtectSystem=strict`, memory limits and `Restart=on-failure`.

## 5. Post-deploy verification (run after every production deploy)

```bash
curl -sI https://YOUR-DOMAIN/ | grep -iE "content-security|strict-transport|x-frame|permissions|cross-origin"
curl -s  https://YOUR-DOMAIN/robots.txt          # must show Allow + Sitemap on production, Disallow on staging
curl -sI https://YOUR-DOMAIN/products/unknown    # must be 404
curl -sI http://YOUR-DOMAIN/                     # must redirect to https
```

Then:
- Open the site in Chrome and Safari with DevTools open: the console should show no "Refused to…" CSP messages.
- Open a quote and check that WhatsApp and Gmail target the right number and address.
- Check the security headers with a header scanner, for example securityheaders.com. That sends a request to your own domain only.

## 6. Monitoring

Nothing here is operational yet; each item needs an account.

| Signal | How |
| --- | --- |
| Availability | Uptime monitor on `/`, one product page and `/sitemap.xml` (e.g. UptimeRobot, Better Stack), alerting by email/WhatsApp |
| 5xx / exceptions | Hosting function and request logs. Next only logs generic errors; the site logs no customer data. |
| CSP violations | Set `CSP_REPORT_URI` to a report collector (a hosted service, or a serverless endpoint you control). Expect zero; spikes mean an injection attempt or an unreviewed asset change. |
| Rate-limit / WAF events | CDN dashboard alerts |
| Dependency advisories | Dependabot alerts, plus `npm run security` in CI on every push |
| Unexpected deploys | Hosting deploy notifications to the owners; GitHub audit log |
| Third-party script changes | Only gtag.js (when GA4 is on). Review GA4 tag settings quarterly. |

Logging rules: never log enquiry text, names, numbers or emails. The site sends none of these to the server, so keep it that way. Use structured logs at the host, with 30–90 days retention.

## 7. Incident response

For every incident: **contain → revoke/rotate → roll back → preserve evidence → fix → verify → write up.**

| Incident | Immediate steps |
| --- | --- |
| Exposed credential (hosting/registrar/GitHub token) | Revoke it at the provider immediately. Rotate. Check the audit logs for use. Remember that deleting the file doesn't remove it from history or forks. Don't rewrite shared history without the owners agreeing. |
| Vulnerable dependency | Check whether it applies to this site, using the inventory in `audit.md`. Patch via a Dependabot PR or `npm install pkg@fixed`. Run the full test suite. Deploy. Record the advisory ID. |
| Defacement or changed contact details | Roll back to the last good deployment. Audit who deployed (hosting and GitHub logs). Rotate the deploy tokens. Diff `src/config/site.ts` and the environment variables. |
| Compromised hosting or GitHub account | Use the account recovery flow. Remove unknown sessions, keys and apps. Rotate all tokens. Review recent deploys and DNS. |
| DNS hijack | Contact the registrar. Restore the records and lock the domain. Check the CAA/DNSSEC status. Watch certificate transparency logs for rogue certificates. |
| Suspicious traffic / DDoS | Turn on the CDN "under attack" mode or tighten rate limits. Keep verified bots allowed. Review the WAF logs. |
| Unexpected third-party script change | Disable GA4 (unset `NEXT_PUBLIC_GA4_ID`, redeploy). Review. Re-enable only after verifying. |
| Service disruption | Check the host's status page. Roll back recent deploys. The static pages can be served from any static host as a fallback. |

Preserve evidence (logs, deploy IDs, timestamps) before deleting anything. Afterwards, add a regression test or CI gate for the root cause.

## 8. Asset ingestion (next phase: real photos, SVGs, 3D models)

1. Put files in `public/media/…` with descriptive names (not `public/products/`: the proxy owns `/products/*` and returns 404 for every file there). Only `/media/**` is allowed through the image optimizer.
2. Run `node scripts/check-assets.mjs`. It enforces:
   - allowed types: webp, avif, png, jpg, svg, glb;
   - file contents that match the extension;
   - size limits: 2 MB per image, 200 KB per SVG, 15 MB per model;
   - SVGs with no scripts, event handlers, external references, `foreignObject` or entities (namespace-prefixed elements and character-reference encoding included). As a second layer, every `.svg` response carries a sandboxed `default-src 'none'` policy, so a script that slips through cannot run;
   - no EXIF metadata;
   - self-contained glTF 2.0 with no Draco/Meshopt decoder.
3. **SVG artwork:** export from the design tool with "presentation attributes" and no embedded fonts or images. Run SVGO (`removeScripts`, `removeUnknownsAndDefaults`) if the gate flags anything.
4. **Photos:** strip metadata (`exiftool -all= file.jpg`, or export without metadata).
5. **QR artwork:** keep it lossless (PNG/SVG). Don't re-compress or resize it below the printer's spec; test-scan the final print file.
6. **3D models:** prefer uncompressed or KTX2/WebP-texture GLB. Draco/Meshopt/KTX2 need decoders. Self-host them under `public/` and extend the CSP: a WASM decoder needs `'wasm-unsafe-eval'` and possibly `worker-src 'self'`. Re-run the CSP violation tests afterwards.
7. Re-run `npm test`, `npx playwright test` (CSP must show 0 violations), `npm run check:clearance` if the stand dimensions change, and Lighthouse.

## 9. Updating dependencies

- Weekly Dependabot PRs. Merge when CI passes; review majors by hand against their changelogs.
- Next.js and React security releases take priority: apply patches within days. Watch `github.com/vercel/next.js/security/advisories`.
- Never run `npm audit fix --force`. Never disable a failing gate; document a narrowly scoped exception instead, with an expiry date.
- Regenerate the SBOM (`npm run sbom`) for each release, and keep it with the release.
