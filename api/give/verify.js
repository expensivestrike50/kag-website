/* GET /api/give/verify?reference=...
   Confirms a Paystack payment for the thank-you page. Returns only what that page shows. */
import { json, paystack } from "../_lib.js";

export async function GET(request) {
  const reference = new URL(request.url).searchParams.get("reference") || "";
  if (!/^[A-Za-z0-9._=-]{1,100}$/.test(reference)) return json({ error: "Invalid reference." }, 400);
  try {
    const { data } = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
    const meta = (data && data.metadata) || {};
    return json({
      status: data.status, // "success", "failed", "abandoned"...
      amount: data.amount / 100,
      currency: data.currency,
      fund: meta.fund || "",
      frequency: meta.frequency || (data.plan ? "Monthly Partner" : "One-Time"),
    });
  } catch (err) {
    console.error("give/verify", err.message);
    return json({ error: "We couldn't confirm this payment yet." }, err.status || 500);
  }
}
