import { defineConfig, devices } from "@playwright/test";
import { TEST_EMAIL, TEST_SITE, TEST_WHATSAPP } from "./e2e/constants";

// Two production builds in their own folders (never .next): one with test contact details,
// one with none, to cover the "missing configuration" behaviour.

const server = (port: number, dir: string, env: Record<string, string>) => ({
  command: `npx next build && npx next start -p ${port}`,
  url: `http://localhost:${port}`,
  timeout: 300_000,
  reuseExistingServer: false,
  env: { NEXT_DIST_DIR: dir, ...env },
});

// Real GPU through ANGLE where available; falls back to SwiftShader otherwise.
const gpu = { launchOptions: { args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] } };
const contact = "http://localhost:3200";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 3,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: { baseURL: contact, trace: "retain-on-failure" },
  webServer: [
    server(3200, ".next-e2e", { NEXT_PUBLIC_WHATSAPP_NUMBER: TEST_WHATSAPP, NEXT_PUBLIC_CONTACT_EMAIL: TEST_EMAIL, NEXT_PUBLIC_SITE_URL: TEST_SITE }),
    server(3201, ".next-e2e-nocontact", { NEXT_PUBLIC_WHATSAPP_NUMBER: "", NEXT_PUBLIC_CONTACT_EMAIL: "", NEXT_PUBLIC_SITE_URL: TEST_SITE, NEXT_PUBLIC_GA4_ID: "G-TEST123" }),
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...gpu }, testIgnore: /mobile|no-contact/ },
    { name: "firefox", use: devices["Desktop Firefox"], testIgnore: /mobile|no-contact/ },
    { name: "webkit", use: devices["Desktop Safari"], testIgnore: /mobile|no-contact/ },
    // Emulated devices — not physical phones.
    { name: "mobile-chromium", use: { ...devices["Pixel 7"], ...gpu }, testMatch: /mobile/ },
    { name: "mobile-webkit", use: devices["iPhone 14"], testMatch: /mobile/ },
    { name: "no-contact", use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3201" }, testMatch: /no-contact/ },
  ],
});
