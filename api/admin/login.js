/* POST /api/admin/login { password } -> sets the admin cookie. 5 tries per 15 minutes per IP. */
import { json } from "../_lib.js";
import { rateLimit, clientIp, hasRedis } from "../_redis.js";
import { checkPassword, sessionCookie, adminConfigured } from "../_admin.js";

export async function POST(request) {
  if (!adminConfigured()) return json({ error: "ADMIN_TOKEN is not set in Vercel yet." }, 503);
  if (hasRedis() && !(await rateLimit(`login:${clientIp(request)}`, 5, 900).catch(() => true))) {
    return json({ error: "Too many attempts. Please wait 15 minutes and try again." }, 429);
  }
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (!checkPassword(String(input.password || ""))) return json({ error: "That password is not correct." }, 401);
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": sessionCookie() },
  });
}
