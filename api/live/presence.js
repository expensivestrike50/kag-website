/* POST /api/live/presence { room, id } -> { count }: viewers seen in the last 70 seconds. The page pings every 30s while live. */
import { json } from "../_lib.js";
import { redis } from "../_redis.js";

export async function POST(request) {
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const room = String(input.room || "lobby");
  const id = String(input.id || "");
  if (!/^[\w-]{1,40}$/.test(room) || !/^[\w-]{6,40}$/.test(id)) return json({ error: "Bad request." }, 400);
  const k = `kac:viewers:${room}`;
  const now = Date.now();
  try {
    const [, , count] = await redis([["ZADD", k, String(now), id], ["ZREMRANGEBYSCORE", k, "-inf", String(now - 70000)], ["ZCARD", k], ["EXPIRE", k, "7200"]]);
    return json({ count });
  } catch (err) {
    return json({ count: null }, err.status || 502);
  }
}
