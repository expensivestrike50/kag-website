/* GET /api/admin/session -> { admin, configured, storage, publishing }
   DELETE /api/admin/session -> sign out (clears the admin cookie) */
import { json } from "../_lib.js";
import { hasRedis } from "../_redis.js";
import { isAdmin, adminConfigured, clearCookie } from "../_admin.js";
import { githubConfigured } from "../_github.js";

export async function GET(request) {
  return json({ admin: isAdmin(request), configured: adminConfigured(), storage: hasRedis(), publishing: githubConfigured() });
}

export async function DELETE() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: { "content-type": "application/json", "cache-control": "no-store", "set-cookie": clearCookie() },
  });
}
