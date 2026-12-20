/* GET /api/live  -> { config } : live settings saved by the CMS (null if none; the page then uses content/live.json).
   PUT /api/live  (Authorization: Bearer ADMIN_TOKEN) body = settings object -> saves them. This is what the CMS will call. */
import { json } from "./_lib.js";
import { redis, hasRedis } from "./_redis.js";
import { isAdmin } from "./_admin.js";

const KEY = "kac:live";

export async function GET() {
  if (!hasRedis()) return json({ config: null });
  try {
    const raw = await redis(["GET", KEY]);
    return new Response(JSON.stringify({ config: raw ? JSON.parse(raw) : null }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, s-maxage=10, stale-while-revalidate=20" },
    });
  } catch (err) {
    console.error("live get", err.message);
    return json({ config: null });
  }
}

export async function PUT(request) {
  if (!isAdmin(request)) return json({ error: "Not allowed." }, 401);
  let cfg;
  try { cfg = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) return json({ error: "Settings must be an object." }, 400);
  const text = JSON.stringify(cfg);
  if (text.length > 50000) return json({ error: "Settings are too large." }, 400);
  await redis(["SET", KEY, text]);
  return json({ ok: true });
}
