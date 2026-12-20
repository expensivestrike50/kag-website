/* The same page build as build.py, in JavaScript, so the admin can publish one page without a computer.
   Keep the two in step: build.py builds every page locally; this builds one page on publish. */
import { readFile } from "./_github.js";

export const META_RE = /^\s*<!--meta\s+(\{[\s\S]*?\})\s*-->\s*/;

export function parseSource(text) {
  const m = text.match(META_RE);
  let meta = {};
  if (m) { try { meta = JSON.parse(m[1]); } catch { meta = {}; } }
  return { meta, content: m ? text.slice(m[0].length) : text };
}

/* JSON written the way Python's json.dumps writes it, so build.py and the editor produce the same file. */
const pyJson = (v) => Array.isArray(v) ? `[${v.map(pyJson).join(", ")}]`
  : v && typeof v === "object" ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyJson(x)}`).join(", ")}}`
  : JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => c);
export const sourceText = (meta, content) => `<!--meta ${pyJson(meta)} -->\n${content.trim()}\n`;

export async function buildPage(slug, meta, content, files) {
  const [head, header, footer, comingSoon, buildPy] = await Promise.all(
    ["_src/partials/head.html", "_src/partials/header.html", "_src/partials/footer.html", "_src/partials/coming-soon.html", "build.py"].map(readFile));
  const COMING_SOON = /^COMING_SOON\s*=\s*True/m.test(buildPy || "");
  const VER = String(Math.floor(Date.now() / 1000));
  const title = meta.title || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const fullTitle = slug === "index" ? "Kingdom Alignment Church" : `${title} | Kingdom Alignment Church`;
  const css = meta.css || slug;
  const pageCss = files.has(`assets/css/pages/${css}.css`) ? `<link rel="stylesheet" href="assets/css/pages/${css}.css?v=${VER}">` : "";
  let h = head.replace("{{title}}", fullTitle)
    .replace("{{description}}", meta.description || "Kingdom Alignment Church. Carrying Heaven's Presence. Establishing Kingdom Order.")
    .replace("{{page_css}}", pageCss)
    .replace("assets/css/base.css", `assets/css/base.css?v=${VER}`)
    .replace("assets/css/components.css", `assets/css/components.css?v=${VER}`);
  if (meta.private) h = h.replace("</head>", '  <meta name="robots" content="noindex, nofollow">\n</head>');
  const body = (meta.layout || "default") === "bare" ? content : `${header}\n<main id="main">\n${content.trim()}\n</main>\n${footer}`;
  const classes = `page-${slug} ${meta.bodyClass || ""}`.trim();
  return `<!DOCTYPE html>\n<html lang="en">\n${h}\n<body class="${classes}">\n`
    + (COMING_SOON && !meta.private ? `${comingSoon}\n` : "")
    + body
    + (meta.private ? "" : `\n<script src="assets/js/main.js?v=${VER}" defer></script>\n`)
    + (meta.scripts || []).map((s) => `<script src="assets/js/${s}?v=${VER}" defer></script>\n`).join("")
    + "</body>\n</html>\n";
}
