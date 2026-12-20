/* POST /api/give/initialize
   Body: { amount: GHS number, fund, frequency: "One-Time" | "Monthly Partner", email, name }
   Starts a Paystack payment and returns { authorization_url } for the browser to open.
   Monthly Partner gifts use a Paystack monthly plan for that amount (created the first time it is needed). */
import { json, paystack, siteUrl, isEmail, FUNDS, FREQUENCIES } from "../_lib.js";

const MIN_GHS = 1;
const MAX_GHS = 1_000_000;

async function monthlyPlan(pesewas) {
  const list = await paystack(`/plan?interval=monthly&amount=${pesewas}&perPage=50`);
  const found = (list.data || []).find((p) => p.currency === "GHS" && p.amount === pesewas && p.interval === "monthly" && !p.is_deleted && !p.is_archived);
  if (found) return found.plan_code;
  const created = await paystack("/plan", {
    method: "POST",
    body: { name: `Monthly Kingdom Partner GHS ${pesewas / 100}`, interval: "monthly", amount: pesewas, currency: "GHS" },
  });
  return created.data.plan_code;
}

export async function POST(request) {
  let input;
  try { input = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }

  const amount = Number(input.amount);
  const fund = FUNDS.includes(input.fund) ? input.fund : "General Ministry Fund";
  const frequency = FREQUENCIES.includes(input.frequency) ? input.frequency : "One-Time";
  const email = String(input.email || "").trim();
  const name = String(input.name || "").trim().slice(0, 120);

  if (!Number.isFinite(amount) || amount < MIN_GHS || amount > MAX_GHS) return json({ error: "Please choose an amount between GHS 1 and GHS 1,000,000." }, 400);
  if (!isEmail(email)) return json({ error: "Please enter a valid email address for your receipt." }, 400);

  const pesewas = Math.round(amount * 100);
  const site = siteUrl(request);
  try {
    const body = {
      email,
      amount: pesewas,
      currency: "GHS",
      callback_url: `${site}/thank-you.html?gift=1`,
      metadata: {
        fund,
        frequency,
        name,
        cancel_action: `${site}/give-online.html`,
        custom_fields: [
          { display_name: "Fund", variable_name: "fund", value: fund },
          { display_name: "Frequency", variable_name: "frequency", value: frequency },
          { display_name: "Name", variable_name: "name", value: name || "Not given" },
        ],
      },
    };
    if (frequency === "Monthly Partner") body.plan = await monthlyPlan(pesewas);
    const res = await paystack("/transaction/initialize", { method: "POST", body });
    return json({ authorization_url: res.data.authorization_url, access_code: res.data.access_code, reference: res.data.reference });
  } catch (err) {
    console.error("give/initialize", err.message);
    const reason = err.status === 503 ? "" : ` (Paystack: ${err.message})`;
    return json({ error: err.status === 503 ? "Online giving is being set up. Please give with MoMo for now." : `We couldn't start the payment.${reason}` }, err.status || 500);
  }
}
