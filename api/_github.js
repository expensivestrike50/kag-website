/* Read and commit the website's files in its GitHub repo, so edits made in the admin go live
   through a normal deploy (Vercel deploys every commit on main) and every change keeps a history.
   Needs GITHUB_TOKEN (fine-grained token: this repo only, Contents read and write).
   Optional: GITHUB_REPO (default expensivestrike50/kag-website), GITHUB_BRANCH (default main). */
import { env } from "./_lib.js";

export const githubConfigured = () => Boolean(env("GITHUB_TOKEN"));
const API = () => env("GITHUB_API") || "https://api.github.com";
const REPO = () => env("GITHUB_REPO") || "expensivestrike50/kag-website";
const BRANCH = () => env("GITHUB_BRANCH") || "main";

async function gh(path, { method = "GET", body, raw } = {}) {
  if (!githubConfigured()) throw Object.assign(new Error("Publishing is not set up yet. Add GITHUB_TOKEN in Vercel."), { status: 503 });
  const res = await fetch(`${API()}/repos/${REPO()}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${String(env("GITHUB_TOKEN")).trim().replace(/^["']|["']$/g, "")}`,
      accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "kac-website-admin",
      ...(body ? { "content-type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 404 && method === "GET") return null;
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    const msg = res.status === 401 || res.status === 403 ? `GitHub refused the request (${res.status}${d.message ? ": " + d.message : ""}). Check GITHUB_TOKEN in Vercel.` : d.message || `GitHub error ${res.status}`;
    throw Object.assign(new Error(msg), { status: 502 });
  }
  return raw ? res.text() : res.json();
}

/* Latest commit and the full list of file paths on the branch. */
export async function headTree() {
  const ref = await gh(`/git/ref/heads/${BRANCH()}`);
  const commit = await gh(`/git/commits/${ref.object.sha}`);
  const tree = await gh(`/git/trees/${commit.tree.sha}?recursive=1`);
  const files = new Map(tree.tree.filter((t) => t.type === "blob").map((t) => [t.path, t.sha]));
  return { head: ref.object.sha, treeSha: commit.tree.sha, files };
}

export const readFile = (path) => gh(`/contents/${encodeURI(path)}?ref=${BRANCH()}`, { raw: true });

/* One commit with many files. files: [{ path, content (utf-8 string) | base64, delete: true }] */
export async function commitFiles(files, message) {
  const ref = await gh(`/git/ref/heads/${BRANCH()}`);
  const parent = ref.object.sha;
  const commit = await gh(`/git/commits/${parent}`);
  const tree = [];
  for (const f of files) {
    if (f.delete) { tree.push({ path: f.path, mode: "100644", type: "blob", sha: null }); continue; }
    const blob = await gh("/git/blobs", { method: "POST", body: f.base64 != null ? { content: f.base64, encoding: "base64" } : { content: f.content, encoding: "utf-8" } });
    tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
  }
  const newTree = await gh("/git/trees", { method: "POST", body: { base_tree: commit.tree.sha, tree } });
  const next = await gh("/git/commits", { method: "POST", body: { message, tree: newTree.sha, parents: [parent] } });
  await gh(`/git/refs/heads/${BRANCH()}`, { method: "PATCH", body: { sha: next.sha } });
  return next.sha;
}

/* Deploy state of a commit, as Vercel reports it to GitHub: pending | success | failure | unknown */
export async function commitState(sha) {
  const s = await gh(`/commits/${sha}/status`);
  if (!s || !s.statuses || !s.statuses.length) return "pending";
  return s.state === "error" ? "failure" : s.state;
}

/* Recent commits that touched a path (for page history). */
export async function history(path, n = 15) {
  const list = await gh(`/commits?path=${encodeURIComponent(path)}&sha=${BRANCH()}&per_page=${n}`);
  return (list || []).map((c) => ({ sha: c.sha, message: c.commit.message.split("\n")[0], date: c.commit.author?.date }));
}
export const readFileAt = (path, sha) => gh(`/contents/${encodeURI(path)}?ref=${sha}`, { raw: true });
