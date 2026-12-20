/* Upstash Redis over its REST API (no packages needed).
   Vercel › Storage › Upstash for Redis adds KV_REST_API_URL / KV_REST_API_TOKEN
   (or UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) to the project. */
import { env } from "./_lib.js";

const url = () => (env("KV_REST_API_URL") || env("UPSTASH_REDIS_REST_URL")).replace(/\/+$/, "");
const token = () => env("KV_REST_API_TOKEN") || env("UPSTASH_REDIS_REST_TOKEN");
export const hasRedis = () => Boolean(url() && token());

/* redis(["LPUSH", key, value]) -> result.  redis([[...],[...]]) -> array of results (pipeline). */
export async function redis(cmd) {
  if (!hasRedis()) throw Object.assign(new Error("Storage is not configured yet."), { status: 503 });
  const pipe = Array.isArray(cmd[0]);
  const res = await fetch(url() + (pipe ? "/pipeline" : ""), {
    method: "POST",
    headers: { authorization: `Bearer ${token()}`, "content-type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Redis error ${res.status}`), { status: 502 });
  return pipe ? data.map((d) => d.result) : data.result;
}

/* Allow `limit` calls per `seconds` per key. Returns true when allowed. */
export async function rateLimit(key, limit, seconds) {
  const [n] = await redis([["INCR", `kac:rl:${key}`], ["EXPIRE", `kac:rl:${key}`, String(seconds), "NX"]]);
  return n <= limit;
}

export const clientIp = (request) => (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "anon";

/* Admin calls (the CMS) send:  Authorization: Bearer <ADMIN_TOKEN> */
export const isAdmin = (request) => {
  const t = env("ADMIN_TOKEN");
  return Boolean(t) && request.headers.get("authorization") === `Bearer ${t}`;
};
