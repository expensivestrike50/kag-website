/* Give Online: keep the Give button label and hidden fields in sync with the chosen options. */
(function () {
  "use strict";
  const form = document.querySelector("[data-give-form]");
  if (!form) return;

  const label = form.querySelector("[data-give-label]");
  const amounts = form.querySelector("[data-amounts]");
  const other = form.querySelector("[data-other-amount]");
  const amountField = form.elements.amount;
  const fmt = (n) => Number(n).toLocaleString("en-GH", { maximumFractionDigits: 2 });

  const setAmount = (value) => {
    amountField.value = value || "";
    label.textContent = value ? `Give GHS ${fmt(value)}` : "Give";
  };

  // Frequency and fund groups: mirror the chosen value into their hidden inputs.
  form.querySelectorAll("[data-choice][data-field]").forEach((group) => {
    group.addEventListener("choice", (e) => {
      form.elements[group.dataset.field].value = e.detail.dataset.value;
    });
  });

  // Amount chips: picking one clears the "Other amount" box.
  amounts.addEventListener("choice", (e) => {
    other.value = "";
    setAmount(e.detail.dataset.value);
  });

  // Typing an amount deselects the chips.
  other.addEventListener("input", () => {
    const v = parseFloat(other.value);
    if (v > 0) {
      amounts.querySelectorAll("[data-choice-item]").forEach((b) => {
        b.classList.remove("is-active");
        b.setAttribute("aria-pressed", "false");
      });
      setAmount(v);
    } else {
      const active = amounts.querySelector(".is-active");
      setAmount(active ? active.dataset.value : "");
    }
  });

  // An amount is required: chip or a positive "Other amount".
  form.addEventListener("submit", () => {
    other.setCustomValidity(amountField.value ? "" : "Please choose or enter an amount.");
  }, true);
  other.addEventListener("input", () => other.setCustomValidity(""));

  // Give button: open the payment method pop-up (Paystack or direct MoMo), passing the choices along.
  // Give button: start the payment on the backend, then open Paystack's checkout window on this page.
  const errBox = form.querySelector("[data-give-error]");
  const submitBtn = form.querySelector("[data-give-label]");
  const showError = (text) => { errBox.textContent = text; errBox.hidden = !text; };
  let paystackJs;
  const loadPaystack = () => paystackJs || (paystackJs = new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve();
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v2/inline.js";
    s.onload = resolve;
    s.onerror = () => { paystackJs = null; reject(new Error("load")); };
    document.head.append(s);
  }));
  loadPaystack().catch(() => {}); // warm up so the window opens quickly

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    showError("");
    if (!form.reportValidity()) return;
    const v = form.elements;
    const label = submitBtn.textContent;
    const done = () => { submitBtn.disabled = false; submitBtn.textContent = label; };
    submitBtn.disabled = true;
    submitBtn.textContent = "Connecting to Paystack…";

    const res = await fetch("/api/give/initialize", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount: Number(v.amount.value), fund: v.fund.value, frequency: v.frequency.value, name: v.name.value.trim(), email: v.email.value.trim() }),
    }).catch(() => null);
    if (!res) { done(); return showError("No connection. Please check your internet and try again."); }
    if ([404, 405, 501].includes(res.status)) { done(); return showError("Online giving is being set up. Please give with MoMo for now."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_code) { done(); return showError(data.error || "We couldn't start the payment. Please try again."); }

    try {
      await loadPaystack();
      done();
      new window.PaystackPop().resumeTransaction(data.access_code, {
        onSuccess: (t) => { location.href = `thank-you.html?gift=1&reference=${encodeURIComponent((t && t.reference) || data.reference)}`; },
        onCancel: () => showError("Payment cancelled. You can try again whenever you are ready."),
        onError: () => { location.href = data.authorization_url; },
      });
    } catch {
      location.href = data.authorization_url; // Paystack's window couldn't load: use Paystack's checkout page instead.
    }
  });

  // "Sent a gift? Tell us what it's for" under Other ways to give: open the MoMo form directly.
  document.querySelectorAll("[data-open-momo]").forEach((b) => b.addEventListener("click", () => {
    const v = form.elements;
    if (window.KACPay) window.KACPay.open({ amount: v.amount.value, about: v.fund.value, view: "momo" });
  }));

  // Fund dropdown: show the chosen fund's short description; preselect from ?fund=building|outreach|media|general.
  const fundSelect = form.querySelector("[data-fund-select]");
  const fundNote = form.querySelector("[data-fund-note]");
  const syncNote = () => { fundNote.textContent = fundSelect.selectedOptions[0].dataset.note || ""; };
  const key = new URLSearchParams(location.search).get("fund");
  const opt = key && fundSelect.querySelector(`option[data-key="${CSS.escape(key)}"]`);
  if (opt) fundSelect.value = opt.value;
  fundSelect.addEventListener("change", syncNote);
  syncNote();
})();
