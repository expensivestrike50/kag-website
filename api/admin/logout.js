/* POST /api/admin/logout -> clears the admin cookie. */
import { clearCookie } from "../_admin.js";

export async function POST() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": clearCookie() },
  });
}
