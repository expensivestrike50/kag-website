/* GET /api/admin/session -> { admin, storage } */
import { json } from "../_lib.js";
import { hasRedis } from "../_redis.js";
import { isAdmin, adminConfigured } from "../_admin.js";
import { githubConfigured } from "../_github.js";

export async function GET(request) {
  return json({ admin: isAdmin(request), configured: adminConfigured(), storage: hasRedis(), publishing: githubConfigured() });
}
