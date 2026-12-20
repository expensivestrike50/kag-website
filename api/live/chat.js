/* Live chat.
   GET  /api/live/chat?room=<id>          -> { messages: [...] } (last 100, oldest first). Cached 2s at the edge so many viewers share one read.
   POST /api/live/chat { room, name, text, type? } -> { message }
        type "join" posts "<name> joined". Signed-in admins (CMS) post as Host.
   DELETE /api/live/chat?room=<id>&id=<message id>  (admin) -> removes a message; viewers drop it on their next poll. */
import { json } from "../_lib.js";
import { redis, rateLimit, clientIp } from "../_redis.js";
import { isAdmin } from "../_admin.js";

const ROOM = /^[\w-]{1,40}$/;
const key = (room) => `kac:chat:${room}`;
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export async function GET(request) {
  const room = new URL(request.url).searchParams.get("room") || "lobby";
  if (!ROOM.test(room)) return json({ error: "Bad room." }, 400);
  try {
    const [list, deleted] = await redis([["LRANGE", key(room), "0", "99"], ["SMEMBERS", `${key(room)}:deleted`]]);
    const messages = (list || []).map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean).reverse();
    return new Response(JSON.stringify({ messages, deleted: deleted || [] }), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, s-maxage=2, stale-while-revalidate=4" },
    });
  } catch (err) {
    return json({ error: err.status === 503 ? "Live chat is being set up." : "Chat is unavailable right now." }, err.status || 502);
  }
}

export async function POST(request) {
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const room = String(input.room || "lobby");
  if (!ROOM.test(room)) return json({ error: "Bad room." }, 400);
  if (input.website) return json({ ok: true }); // honeypot
  const host = isAdmin(request);
  const name = clean(input.name, 40) || (host ? "Kingdom Alignment Church" : "");
  const type = input.type === "join" ? "join" : "msg";
  const text = type === "join" ? "" : clean(input.text, 300);
  if (!name) return json({ error: "Please tell us your name first." }, 400);
  if (type === "msg" && !text) return json({ error: "Type a message first." }, 400);
  if (!host && /(https?:\/\/|www\.)\S+/i.test(text + " " + name)) return json({ error: "Links aren't allowed in the chat." }, 400);

  try {
    if (!host && !(await rateLimit(`chat:${clientIp(request)}`, 5, 10))) {
      return json({ error: "You're sending messages quickly. Please wait a moment." }, 429);
    }
    const message = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, t: Date.now(), type, name, text, host: host || undefined };
    await redis([["LPUSH", key(room), JSON.stringify(message)], ["LTRIM", key(room), "0", "299"], ["EXPIRE", key(room), String(60 * 60 * 24 * 14)]]);
    return json({ message });
  } catch (err) {
    console.error("chat post", err.message);
    return json({ error: err.status === 503 ? "Live chat is being set up." : "Your message didn't send. Please try again." }, err.status || 502);
  }
}

export async function DELETE(request) {
  if (!isAdmin(request)) return json({ error: "Please sign in." }, 401);
  const q = new URL(request.url).searchParams;
  const room = q.get("room") || "lobby", id = q.get("id") || "";
  if (!ROOM.test(room) || !/^[\w-]{4,40}$/.test(id)) return json({ error: "Bad request." }, 400);
  const list = await redis(["LRANGE", key(room), "0", "299"]);
  const hit = (list || []).find((s) => s.includes(`"id":"${id}"`));
  await redis([...(hit ? [["LREM", key(room), "1", hit]] : []), ["SADD", `${key(room)}:deleted`, id], ["EXPIRE", `${key(room)}:deleted`, String(60 * 60 * 24 * 14)]]);
  return json({ ok: true });
}
