/**
 * HTTP security headers for every response (applied in next.config.ts).
 * Pure function of environment values so it can be unit-tested and audited in one place.
 * See docs/security/audit.md for the reasoning behind each directive.
 */

export type SecurityEnv = {
  production: boolean;
  siteUrl: string | undefined;
  ga4Id: string | undefined;
  /** "true" → send the policy as Content-Security-Policy-Report-Only (staging diagnostics). */
  cspReportOnly?: string;
  /** Optional endpoint that receives CSP violation reports. */
  cspReportUri?: string;
  /** Diagnostic only: the strictest possible policy, to discover what the app really needs. */
  cspStrictProbe?: string;
};

const GA = /^G-[A-Z0-9]+$/;

export function buildCsp(env: SecurityEnv): string {
  const ga = GA.test(env.ga4Id ?? "");
  if (env.cspStrictProbe === "true") {
    return "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; worker-src 'none'; media-src 'none'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'self'";
  }
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    // 'unsafe-inline' (scripts): Next.js streams page data as inline <script> chunks. Pages are statically
    // prerendered, so per-request nonces are impossible without making every page dynamic (Next CSP guide).
    // No external script origin is allowed except Google Tag Manager when GA4 is configured.
    // 'unsafe-eval' only in development (React debugging); never in production.
    ["script-src", "'self'", "'unsafe-inline'", ...(env.production ? [] : ["'unsafe-eval'"]), ...(ga ? ["https://www.googletagmanager.com"] : [])],
    // Measured with a strict report-only probe (docs/security/audit.md): no inline styles, data:/blob:
    // images, workers or third-party connections are needed. Runtime style changes (React, GSAP,
    // three.js) go through the CSSOM, which CSP does not restrict.
    ["style-src", "'self'"],
    // Google's documented GA4 hosts need subdomain wildcards (regional collection endpoints).
    ["img-src", "'self'", ...(ga ? ["https://*.google-analytics.com", "https://*.googletagmanager.com"] : [])],
    ["font-src", "'self'"],
    ["connect-src", "'self'", ...(ga ? ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com"] : [])],
    ["worker-src", "'none'"],
    ["media-src", "'none'"],
    ["frame-src", "'none'"],
    ["frame-ancestors", "'none'"],
    ["object-src", "'none'"],
    ["base-uri", "'none'"],
    ["form-action", "'none'"],
    ["manifest-src", "'self'"],
  ];
  const policy = directives.map((d) => d.join(" "));
  // No upgrade-insecure-requests: every resource is same-origin or https already, HSTS enforces https
  // for this origin, and WebKit applies the directive to http://localhost, breaking local/staging builds.
  if (env.cspReportUri) policy.push(`report-uri ${env.cspReportUri}`, "report-to csp");
  return policy.join("; ");
}

export function isHttpsProduction(env: SecurityEnv): boolean {
  if (!env.production || !env.siteUrl) return false;
  try {
    const u = new URL(env.siteUrl);
    return u.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}

// Every powerful feature off: the NFC demo is an animation and must never request device access.
const PERMISSIONS = [
  "accelerometer", "autoplay", "bluetooth", "camera", "display-capture", "fullscreen", "geolocation", "gyroscope",
  "hid", "magnetometer", "microphone", "midi", "payment", "publickey-credentials-get", "screen-wake-lock", "serial",
  "usb", "xr-spatial-tracking",
].map((f) => `${f}=()`).join(", ");

export function securityHeaders(env: SecurityEnv) {
  const csp = buildCsp(env);
  const reportOnly = env.cspReportOnly === "true" || env.cspStrictProbe === "true";
  return [
    { key: reportOnly ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy", value: csp },
    ...(env.cspReportUri ? [{ key: "Reporting-Endpoints", value: `csp="${env.cspReportUri}"` }] : []),
    // HSTS only when the configured production origin is https. No includeSubDomains/preload until every
    // subdomain is verified to serve https.
    ...(isHttpsProduction(env) ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS },
    // WhatsApp/Gmail open in new tabs with rel="noopener", so isolating the opener breaks nothing.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  ];
}

/** Link-preview images and icons must stay embeddable by other sites (chat apps, social cards). */
export const shareableAssets = ["/opengraph-image", "/icon.svg", "/apple-icon"];

/**
 * An SVG opened directly is a document that can run script on this origin, and the page policy allows
 * inline script. scripts/check-assets.mjs gates artwork; this sandbox makes anything it misses inert.
 */
export const svgHeaders = [
  { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; sandbox" },
];
