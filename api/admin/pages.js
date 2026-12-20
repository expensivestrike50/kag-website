/* Website editor (admin "Components" tab).
   GET            list pages
   GET ?slug=x    one page: meta + content (+ sha to detect clashes)
   GET ?slug=x&history=1      recent published versions;  &version=<sha> one old version
   GET ?commit=<sha>          has a publish gone live yet? { state: pending | success | failure }
   PUT {slug, meta, content, sha, create}   publish: commits _src/pages/<slug>.html and the built <slug>.html
   DELETE ?slug=x  delete a page made in the editor */
import { json } from "../_lib.js";
import { isAdmin } from "../_admin.js";
import { headTree, readFile, commitFiles, history, readFileAt, githubConfigured, commitState } from "../_github.js";
import { parseSource, sourceText, buildPage } from "../_sitebuild.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED = new Set(["admin", "api", "assets", "content", "live", "index-old"]);
const LOCKED = new Set(["admin", "attend-online"]); // apps, not content pages
const srcPath = (slug) => `_src/pages/${slug}.html`;
const fail = (e) => json({ error: e.message || "Something went wrong." }, e.status || 500);

export async function GET(request) {
  if (!(await isAdmin(request))) return json({ error: "Please sign in." }, 401);
  if (!githubConfigured()) return json({ error: "Publishing is not set up yet. Add GITHUB_TOKEN in Vercel.", setup: true }, 503);
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug");
  const commit = url.searchParams.get("commit");
  try {
    if (commit) {
      if (!/^[0-9a-f]{40}$/.test(commit)) return json({ error: "Unknown commit." }, 400);
      return json({ state: await commitState(commit) });
    }
    if (!slug) {
      const { files } = await headTree();
      const slugs = [...files.keys()].filter((p) => /^_src\/pages\/[^/]+\.html$/.test(p)).map((p) => p.slice(11, -5));
      const pages = await Promise.all(slugs.map(async (s) => {
        const { meta } = parseSource((await readFile(srcPath(s))) || "");
        return { slug: s, title: meta.title || s, description: meta.description || "", cms: Boolean(meta.cms), locked: LOCKED.has(s) || Boolean(meta.private) || meta.layout === "bare" };
      }));
      return json({ pages: pages.sort((a, b) => (a.slug === "index" ? -1 : b.slug === "index" ? 1 : a.title.localeCompare(b.title))) });
    }
    if (!SLUG.test(slug)) return json({ error: "Unknown page." }, 404);
    if (url.searchParams.get("history")) return json({ versions: await history(srcPath(slug)) });
    const version = url.searchParams.get("version");
    if (version && !/^[0-9a-f]{40}$/.test(version)) return json({ error: "Unknown version." }, 400);
    const { files } = await headTree();
    if (!files.has(srcPath(slug))) return json({ error: "That page doesn’t exist." }, 404);
    const text = version ? await readFileAt(srcPath(slug), version) : await readFile(srcPath(slug));
    const { meta, content } = parseSource(text || "");
    return json({ slug, meta, content, sha: files.get(srcPath(slug)), cssExists: files.has(`assets/css/pages/${meta.css || slug}.css`) });
  } catch (e) { return fail(e); }
}

/* Remove anything that runs code. Admins are trusted, but a pasted snippet shouldn't be able to. */
function clean(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<iframe\b(?![^>]*\ssrc="https:\/\/(?:www\.youtube(?:-nocookie)?\.com\/embed\/|www\.google\.com\/maps\/embed))[^>]*>[\s\S]*?<\/iframe\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (all, v) => (/^["']?return false;?["']?$/.test(v) ? all : ""))
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/\s(?:contenteditable|spellcheck|data-kce-[a-z-]+)(?:=("[^"]*"|'[^']*'))?/gi, "");
}

/* Pasted or uploaded pictures arrive as data: URLs; store them as files in assets/img/uploads. */
function extractImages(html, slug) {
  const out = [];
  const seen = new Map();
  const text = html.replace(/data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)/g, (all, ext, b64) => {
    if (seen.has(b64)) return seen.get(b64);
    const name = `assets/img/uploads/${slug}-${Date.now().toString(36)}${out.length}.${ext === "jpeg" ? "jpg" : ext}`;
    out.push({ path: name, base64: b64 });
    seen.set(b64, name);
    return name;
  });
  return { html: text, images: out };
}

export async function PUT(request) {
  if (!(await isAdmin(request))) return json({ error: "Please sign in." }, 401);
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const slug = String(input.slug || "");
  if (!SLUG.test(slug) || slug.length > 60 || RESERVED.has(slug)) return json({ error: "Use a short page address with lowercase letters, numbers and dashes." }, 400);
  if (LOCKED.has(slug)) return json({ error: "This page is part of the live service app and can’t be edited here." }, 403);
  if (typeof input.content !== "string" || input.content.length > 4_000_000) return json({ error: "The page is too large." }, 413);
  try {
    const { files } = await headTree();
    const exists = files.has(srcPath(slug));
    if (input.create && exists) return json({ error: "A page with that address already exists." }, 409);
    if (!input.create && !exists) return json({ error: "That page doesn’t exist." }, 404);
    let meta = {};
    if (exists) {
      if (input.sha && files.get(srcPath(slug)) !== input.sha) return json({ error: "Someone else published this page after you opened it. Reload the page to get their changes, then publish again.", conflict: true }, 409);
      meta = parseSource((await readFile(srcPath(slug))) || "").meta;
      if (meta.private || meta.layout === "bare") return json({ error: "This page can’t be edited here." }, 403);
    } else {
      meta = { cms: true };
    }
    const m = input.meta || {};
    if (typeof m.title === "string" && m.title.trim()) meta.title = m.title.trim().slice(0, 80);
    if (typeof m.description === "string") meta.description = m.description.trim().slice(0, 300);
    if (!meta.title) meta.title = slug;
    const { html, images } = extractImages(clean(input.content), slug);
    const built = await buildPage(slug, meta, html, files);
    const sha = await commitFiles([
      ...images,
      { path: srcPath(slug), content: sourceText(meta, html) },
      { path: `${slug}.html`, content: built },
    ], `Website editor: ${exists ? "update" : "add"} ${meta.title} page`);
    const after = await headTree();
    return json({ ok: true, commit: sha, sha: after.files.get(srcPath(slug)), url: `/${slug}.html` });
  } catch (e) { return fail(e); }
}

export async function DELETE(request) {
  if (!(await isAdmin(request))) return json({ error: "Please sign in." }, 401);
  const slug = new URL(request.url).searchParams.get("slug") || "";
  if (!SLUG.test(slug)) return json({ error: "Unknown page." }, 404);
  try {
    const text = await readFile(srcPath(slug));
    if (!text) return json({ error: "That page doesn’t exist." }, 404);
    if (!parseSource(text).meta.cms) return json({ error: "Only pages made in the editor can be deleted." }, 403);
    const sha = await commitFiles([{ path: srcPath(slug), delete: true }, { path: `${slug}.html`, delete: true }], `Website editor: delete ${slug} page`);
    return json({ ok: true, commit: sha });
  } catch (e) { return fail(e); }
}
