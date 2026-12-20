/* Shared helpers for the Vercel functions. Files starting with "_" are not exposed as endpoints. */

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export const env = (name) => (process.env[name] || "").trim();

/* The site's public address: SITE_URL if set, otherwise the address the request came in on. */
export function siteUrl(request) {
  const fromEnv = env("SITE_URL").replace(/\/+$/, "");
  if (fromEnv) return fromEnv;
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

/* Call the Paystack API with the secret key. Returns the parsed JSON, or throws with Paystack's message. */
export async function paystack(path, { method = "GET", body } = {}) {
  const key = env("PAYSTACK_SECRET_KEY");
  if (!key) throw Object.assign(new Error("Paystack is not configured yet."), { status: 503 });
  const res = await fetch(`https://api.paystack.co${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    throw Object.assign(new Error(data.message || `Paystack error ${res.status}`), { status: 502 });
  }
  return data;
}

export const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const isEmail = (s) => typeof s === "string" && s.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/* Send an email through Resend. Returns false (without throwing) when email is not configured. */
export async function sendEmail({ to, subject, html, text, replyTo }) {
  const key = env("RESEND_API_KEY");
  const from = env("FORMS_FROM_EMAIL");
  const recipients = String(to || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!key || !from || !recipients.length) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: recipients, subject, html, text, reply_to: replyTo || undefined }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw Object.assign(new Error(`Email failed (${res.status}) ${detail.slice(0, 200)}`), { status: 502 });
  }
  return true;
}

/* A simple two-column table of label/value pairs for notification emails. */
export function fieldsTable(rows) {
  const tr = rows
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#555;vertical-align:top;white-space:nowrap">${escapeHtml(k)}</td><td style="padding:6px 0;color:#121212;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`)
    .join("");
  return `<table style="font-family:Arial,sans-serif;font-size:15px;border-collapse:collapse">${tr}</table>`;
}

export const FUNDS = ["General Ministry Fund", "Media & Broadcast", "Outreach & Community", "Building Fund", "Discipleship"];
export const FREQUENCIES = ["One-Time", "Monthly Partner"];
