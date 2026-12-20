/* POST /api/paystack/webhook
   Paystack calls this after payments. Set it in Paystack: Settings > API Keys & Webhooks > Webhook URL:
   https://www.kingdomalignmentchurch.com/api/paystack/webhook
   Checks Paystack's signature, then emails a gift notification (when email is configured). */
import crypto from "node:crypto";
import { json, env, sendEmail, fieldsTable } from "../_lib.js";

export async function POST(request) {
  const secret = env("PAYSTACK_SECRET_KEY");
  const raw = await request.text();
  const signature = request.headers.get("x-paystack-signature") || "";
  if (!secret) return json({ error: "Not configured." }, 503);

  const expected = crypto.createHmac("sha512", secret).update(raw).digest("hex");
  const ok = signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!ok) return json({ error: "Invalid signature." }, 401);

  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "Invalid body." }, 400); }

  if (event.event === "charge.success") {
    const d = event.data || {};
    const meta = d.metadata || {};
    const amount = `${d.currency || "GHS"} ${(Number(d.amount) / 100).toLocaleString("en-GH")}`;
    try {
      await sendEmail({
        to: env("GIVING_TO_EMAIL") || env("FORMS_TO_EMAIL"),
        subject: `New gift: ${amount}${meta.fund ? ` to ${meta.fund}` : ""}`,
        html: `<p style="font-family:Arial,sans-serif;font-size:16px">A gift was received through Paystack.</p>` +
          fieldsTable([
            ["Amount", amount],
            ["Fund", meta.fund],
            ["Frequency", meta.frequency || (d.plan ? "Monthly Partner" : "One-Time")],
            ["Name", meta.name],
            ["Email", d.customer && d.customer.email],
            ["Channel", d.channel],
            ["Reference", d.reference],
            ["Paid at", d.paid_at],
          ]),
      });
    } catch (err) {
      console.error("webhook email", err.message); // Still answer 200 so Paystack does not retry forever.
    }
  }
  return json({ received: true });
}
