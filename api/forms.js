/* POST /api/forms
   Body: { form: "contact-message", page: "contact.html", fields: { name: value, ... } }
   Saves the submission (kac:submissions in Redis, for the CMS) and emails it to FORMS_TO_EMAIL.
   Succeeds if either works. */
import { json, env, sendEmail, fieldsTable, isEmail } from "./_lib.js";
import { redis, hasRedis } from "./_redis.js";

const FORMS = {
  "contact-message": "Contact message",
  "prayer-request": "Prayer request",
  "im-new": "I'm New",
  "serve": "Serve sign-up",
  "school-enroll": "School of Alignment enrollment",
  "newsletter": "Email updates sign-up",
  "momo-gift": "MoMo gift note",
  "testimony": "Testimony",
};

const label = (k) => k.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export async function POST(request) {
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }

  const form = FORMS[input.form] ? input.form : null;
  if (!form) return json({ error: "Unknown form." }, 400);
  const fields = input.fields && typeof input.fields === "object" ? input.fields : {};
  if (fields.website) return json({ ok: true }); // Honeypot filled in: quietly ignore bots.

  const rows = Object.entries(fields)
    .filter(([k]) => k !== "website")
    .slice(0, 40)
    .map(([k, v]) => [label(String(k)).slice(0, 60), (Array.isArray(v) ? v.join(", ") : String(v ?? "")).slice(0, 5000)]);
  if (!rows.some(([, v]) => v.trim())) return json({ error: "The form is empty." }, 400);

  const replyTo = isEmail(fields.email) ? fields.email : undefined;
  const who = [fields.name, fields.first_name, fields.last_name].filter(Boolean).join(" ").trim();
  const title = FORMS[form];
  const page = String(input.page || "").slice(0, 80);

  let saved = false;
  if (hasRedis()) {
    try {
      const entry = JSON.stringify({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, t: Date.now(), form, page, fields: Object.fromEntries(rows) });
      await redis([["LPUSH", "kac:submissions", entry], ["LTRIM", "kac:submissions", "0", "4999"]]);
      saved = true;
    } catch (err) { console.error("forms save", err.message); }
  }

  try {
    const sent = await sendEmail({
      to: form === "momo-gift" ? env("GIVING_TO_EMAIL") || env("FORMS_TO_EMAIL") : env("FORMS_TO_EMAIL"),
      subject: `${title}${who ? ` from ${who}` : ""}`,
      replyTo,
      html: `<p style="font-family:Arial,sans-serif;font-size:16px">New ${title.toLowerCase()} from the website${page ? ` (${page})` : ""}.</p>` + fieldsTable(rows),
    });
    if (!sent && !saved) return json({ error: "Form delivery is not configured yet." }, 503);
    return json({ ok: true });
  } catch (err) {
    console.error("forms", err.message);
    if (saved) return json({ ok: true });
    return json({ error: "We couldn't send your message. Please try again." }, 502);
  }
}
