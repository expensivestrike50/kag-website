/* GET ?commit=<sha>: has this publish gone live yet? { state: pending | success | failure } */
import { json } from "../_lib.js";
import { isAdmin } from "../_admin.js";
import { commitState } from "../_github.js";

export async function GET(request) {
  if (!(await isAdmin(request))) return json({ error: "Please sign in." }, 401);
  const sha = new URL(request.url).searchParams.get("commit") || "";
  if (!/^[0-9a-f]{40}$/.test(sha)) return json({ error: "Unknown commit." }, 400);
  try { return json({ state: await commitState(sha) }); } catch (e) { return json({ error: e.message }, e.status || 500); }
}
