// Asset-ingestion gate for public/ (product photos, SVG artwork, GLB models arriving in the next phase).
// Rejects: unexpected file types, files whose bytes don't match their extension, oversized files,
// active SVG content (scripts, event handlers, external references, entities), photo metadata (EXIF),
// and 3D models that reference external files or need remote decoders.
// Usage: node scripts/check-assets.mjs [dir]   (exit 1 on any problem)
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MB = 1024 * 1024;
const RULES = {
  ".webp": { max: 2 * MB, magic: (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP" },
  ".avif": { max: 2 * MB, magic: (b) => b.toString("latin1", 4, 12) === "ftypavif" },
  ".png": { max: 2 * MB, magic: (b) => b.readUInt32BE(0) === 0x89504e47 },
  ".jpg": { max: 2 * MB, magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".jpeg": { max: 2 * MB, magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  ".svg": { max: 200 * 1024, magic: (b) => /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(b.toString("utf8", 0, 512)) },
  ".glb": { max: 15 * MB, magic: (b) => b.toString("latin1", 0, 4) === "glTF" },
};
// Same-origin scripts that are part of the site (allowed by the Content-Security-Policy).
const ALLOWED_FILES = new Set(["ga4-init.js"]);

// Element names may carry a namespace prefix (<h:script> with h = XHTML runs too).
const SVG_ACTIVE = [
  [/<([\w.-]+:)?script[\s>/]/i, "contains <script>"],
  [/\son[a-z]+\s*=/i, "contains an inline event handler (on…=)"],
  [/javascript:/i, "contains a javascript: URL"],
  [/<([\w.-]+:)?foreignObject[\s>/]/i, "contains <foreignObject>"],
  [/<([\w.-]+:)?(iframe|embed|object)[\s>/]/i, "embeds active content"],
  [/<!ENTITY/i, "declares XML entities"],
  [/(?:xlink:)?href\s*=\s*["'](?!#|data:image\/)/i, "references an external resource"],
  [/url\(\s*["']?(?!#|data:image\/)/i, "references an external resource in CSS"],
];

// Numeric character references are decoded first, so "javascript&#58;" can't hide from the checks.
const svgText = (b) =>
  b.toString("utf8").replace(/&#x([0-9a-f]+);?|&#(\d+);?/gi, (m, hex, dec) => {
    const c = hex ? parseInt(hex, 16) : Number(dec);
    return c <= 0x10ffff ? String.fromCodePoint(c) : m;
  });

function checkGlb(b) {
  const problems = [];
  if (b.readUInt32LE(4) !== 2) problems.push("is not glTF 2.0");
  if (b.readUInt32LE(8) !== b.length) problems.push("declared length does not match file size");
  const jsonLength = b.readUInt32LE(12);
  if (b.toString("latin1", 16, 20) !== "JSON") return [...problems, "has no JSON chunk"];
  let gltf;
  try {
    gltf = JSON.parse(b.toString("utf8", 20, 20 + jsonLength));
  } catch {
    return [...problems, "has an unreadable JSON chunk"];
  }
  const uris = [...(gltf.buffers ?? []), ...(gltf.images ?? [])].map((x) => x.uri).filter(Boolean);
  if (uris.length) problems.push("references external files (pack everything into the .glb)");
  const ext = gltf.extensionsUsed ?? [];
  if (ext.includes("KHR_draco_mesh_compression") || ext.includes("EXT_meshopt_compression"))
    problems.push("needs a Draco/Meshopt decoder — self-host it and update the CSP before use");
  return problems;
}

export async function checkAssets(dir) {
  const errors = [];
  const walk = async (d) => {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) await walk(p);
      else await checkFile(p);
    }
  };
  const checkFile = async (p) => {
    const rel = path.relative(dir, p);
    const ext = path.extname(p).toLowerCase();
    if (ALLOWED_FILES.has(rel)) return;
    const rule = RULES[ext];
    if (!rule) return errors.push(`${rel}: file type "${ext || "none"}" is not allowed in public/`);
    const { size } = await stat(p);
    if (size > rule.max) errors.push(`${rel}: ${(size / MB).toFixed(1)} MB exceeds ${(rule.max / MB).toFixed(1)} MB`);
    const b = await readFile(p);
    if (!rule.magic(b)) return errors.push(`${rel}: contents do not match the ${ext} extension`);
    if (ext === ".svg") {
      const text = svgText(b);
      // Browsers drop tabs and line breaks inside URLs, so "java\tscript:" is checked without them too.
      const flat = text.replace(/[\t\n\r]/g, "");
      for (const [re, why] of SVG_ACTIVE) if (re.test(text) || re.test(flat)) errors.push(`${rel}: SVG ${why}`);
    }
    if ((ext === ".jpg" || ext === ".jpeg") && b.includes(Buffer.from([0x45, 0x78, 0x69, 0x66, 0, 0]))) errors.push(`${rel}: contains EXIF metadata — export without metadata`);
    if (ext === ".png" && b.includes(Buffer.from("eXIf"))) errors.push(`${rel}: contains EXIF metadata — export without metadata`);
    if (ext === ".glb") for (const why of checkGlb(b)) errors.push(`${rel}: model ${why}`);
  };
  await walk(dir);
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(process.argv[2] ?? "public");
  const errors = await checkAssets(dir);
  for (const e of errors) console.error("FAIL", e);
  console.log(`asset check: ${errors.length} problem(s) in ${dir}`);
  process.exit(errors.length ? 1 : 0);
}
