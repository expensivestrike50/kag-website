/* Admin (CMS) sign-in.
   The password is ADMIN_TOKEN. Signing in sets an HttpOnly cookie "kac_admin" = "<expiry>.<signature>",
   signed with ADMIN_TOKEN, valid 12 hours. Changing ADMIN_TOKEN signs everyone out.
   API calls are also accepted with  Authorization: Bearer <ADMIN_TOKEN>. */
import crypto from "node:crypto";
import { env } from "./_lib.js";

const COOKIE = "kac_admin";
const HOURS = 12;

const sign = (exp) => crypto.createHmac("sha256", env("ADMIN_TOKEN")).update(`kac-admin:${exp}`).digest("base64url");
const same = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const adminConfigured = () => Boolean(env("ADMIN_TOKEN"));
export const checkPassword = (pw) => adminConfigured() && same(pw, env("ADMIN_TOKEN"));

export function sessionCookie() {
  const exp = Date.now() + HOURS * 3600 * 1000;
  return `${COOKIE}=${exp}.${sign(exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${HOURS * 3600}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function isAdmin(request) {
  if (!adminConfigured()) return false;
  const auth = request.headers.get("authorization") || "";
  if (auth.startsWith("Bearer ") && same(auth.slice(7), env("ADMIN_TOKEN"))) return true;
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)kac_admin=(\d+)\.([\w-]+)/);
  if (!m) return false;
  const exp = Number(m[1]);
  return exp > Date.now() && same(m[2], sign(exp));
}
