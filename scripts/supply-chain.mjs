// Supply-chain checks on package-lock.json (no extra tools needed):
//  1. every package comes from registry.npmjs.org with an integrity hash,
//  2. lists packages that run install scripts,
//  3. queries OSV.dev (https://osv.dev) for known vulnerabilities in every installed version.
// Usage: node scripts/supply-chain.mjs [--offline]   (exit 1 on any finding)
import { readFile } from "node:fs/promises";

const lock = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
const pkgs = Object.entries(lock.packages)
  .filter(([path]) => path.startsWith("node_modules/"))
  .map(([path, p]) => ({ path, name: path.slice(path.lastIndexOf("node_modules/") + 13), ...p }));

let failed = false;
const fail = (msg) => {
  failed = true;
  console.error("FAIL", msg);
};

const fromRegistry = (p) => String(p.resolved).startsWith("https://registry.npmjs.org/");
const hasIntegrity = (p) => /^sha(256|384|512)-/.test(p.integrity ?? "");
// A bundled dependency (inBundle) ships inside its parent's tarball, so the lockfile gives it no
// resolved URL or integrity of its own. It is covered by the parent's hash, so it passes only when
// the package that bundles it does (checked up the chain). It is still queried on OSV.dev below.
const verifiedVia = (p, ok) => {
  if (!p.inBundle) return ok(p);
  const parentPath = p.path.slice(0, p.path.lastIndexOf("/node_modules/"));
  const parent = lock.packages[parentPath];
  return Boolean(parent) && verifiedVia({ path: parentPath, ...parent }, ok);
};
const foreign = pkgs.filter((p) => !p.link && !verifiedVia(p, fromRegistry));
const noIntegrity = pkgs.filter((p) => !p.link && !verifiedVia(p, hasIntegrity));
if (foreign.length) fail(`${foreign.length} packages not resolved from registry.npmjs.org: ${foreign.map((p) => p.name).join(", ")}`);
if (noIntegrity.length) fail(`${noIntegrity.length} packages without an integrity hash: ${noIntegrity.map((p) => p.name).join(", ")}`);

const scripts = pkgs.filter((p) => p.hasInstallScript);
console.log(`lockfile: ${pkgs.length} packages, all from registry.npmjs.org with integrity: ${!foreign.length && !noIntegrity.length}`);
console.log(`install scripts (${scripts.length}): ${scripts.map((p) => `${p.name}@${p.version}${p.dev ? " (dev)" : ""}${p.optional ? " (optional)" : ""}`).join(", ") || "none"}`);

if (!process.argv.includes("--offline")) {
  const unique = [...new Map(pkgs.map((p) => [`${p.name}@${p.version}`, p])).values()];
  const vulns = [];
  for (let i = 0; i < unique.length; i += 500) {
    const batch = unique.slice(i, i + 500);
    const res = await fetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ queries: batch.map((p) => ({ package: { name: p.name, ecosystem: "npm" }, version: p.version })) }),
    });
    if (!res.ok) throw new Error(`OSV query failed: HTTP ${res.status}`);
    const { results } = await res.json();
    results.forEach((r, j) => r.vulns?.length && vulns.push(`${batch[j].name}@${batch[j].version}: ${r.vulns.map((v) => v.id).join(", ")}`));
  }
  console.log(`OSV.dev: ${unique.length} package versions checked, ${vulns.length} with known vulnerabilities`);
  for (const v of vulns) fail(v);
}
process.exit(failed ? 1 : 0);
