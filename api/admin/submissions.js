/* Inbox of form submissions saved by /api/forms (Redis list kac:submissions, newest first).
   GET    /api/admin/submissions            -> { items: [...] } (up to 1000)
   DELETE /api/admin/submissions?id=<id>    -> removes one */
import { json } from "../_lib.js";
import { redis } from "../_redis.js";
import { isAdmin } from "../_admin.js";

const KEY = "kac:submissions";

export async function GET(request) {
  if (!isAdmin(request)) return json({ error: "Please sign in." }, 401);
  try {
    const raw = await redis(["LRANGE", KEY, "0", "999"]);
    const items = (raw || []).map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
    return json({ items });
  } catch (err) {
    return json({ error: err.message }, err.status || 502);
  }
}

export async function DELETE(request) {
  if (!isAdmin(request)) return json({ error: "Please sign in." }, 401);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[\w-]{4,40}$/.test(id)) return json({ error: "Bad id." }, 400);
  const raw = await redis(["LRANGE", KEY, "0", "4999"]);
  const hit = (raw || []).find((s) => s.includes(`"id":"${id}"`));
  if (!hit) return json({ error: "Not found." }, 404);
  await redis(["LREM", KEY, "1", hit]);
  return json({ ok: true });
}
