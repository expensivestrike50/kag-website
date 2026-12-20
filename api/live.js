/* GET /api/live  -> { config } : live settings saved by the CMS (null if none; the page then uses content/live.json).
   PUT /api/live  (admin) body = settings object -> saves them. This is what the CMS calls.
   GET /api/live?img=<id>  -> an image uploaded in the admin (the off air background).
   PUT /api/live?img=1 (admin) body = { data: "data:image/jpeg;base64,..." } -> { url } */
import { json } from "./_lib.js";
import { redis, hasRedis } from "./_redis.js";
import { isAdmin } from "./_admin.js";

const KEY = "kac:live";
const IMG = (id) => `kac:liveimg:${id}`;
const IMG_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

async function getImage(id) {
  if (!/^[a-z0-9]{6,20}$/.test(id) || !hasRedis()) return new Response("Not found", { status: 404 });
  const raw = await redis(["GET", IMG(id)]).catch(() => null);
  const m = raw && IMG_RE.exec(raw);
  if (!m) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "content-type": `image/${m[1]}`, "cache-control": "public, max-age=31536000, immutable" },
  });
}

async function putImage(request) {
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  const data = String(input?.data || "");
  if (!IMG_RE.test(data)) return json({ error: "Please choose a JPG, PNG or WebP picture." }, 400);
  if (data.length > 900000) return json({ error: "That picture is too large. Please choose a smaller one." }, 400);
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await redis(["SET", IMG(id), data]);
  return json({ url: `/api/live?img=${id}` });
}

export async function GET(request) {
  const img = request && new URL(request.url).searchParams.get("img");
  if (img) return getImage(img);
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
  if (new URL(request.url).searchParams.get("img")) return putImage(request);
  let cfg;
  try { cfg = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) return json({ error: "Settings must be an object." }, 400);
  const text = JSON.stringify(cfg);
  if (text.length > 50000) return json({ error: "Settings are too large." }, 400);
  await redis(["SET", KEY, text]);
  return json({ ok: true });
}
