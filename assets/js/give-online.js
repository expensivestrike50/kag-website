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
  // Gift details for Paystack (read by give.js when "Pay through Paystack" is chosen).
  if (window.KACPay) window.KACPay.giftDetails = () => ({
    amount: Number(form.elements.amount.value),
    fund: form.elements.fund.value,
    frequency: form.elements.frequency.value,
    name: form.elements.name.value.trim(),
    email: form.elements.email.value.trim(),
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const v = form.elements;
    const about = `${v.fund.value}${v.frequency.value === "Monthly Partner" ? " (monthly Kingdom Partner)" : ""}`;
    if (window.KACPay) window.KACPay.open({ amount: v.amount.value, about });
  });

  // "Sent a gift? Tell us what it's for" under Other ways to give: open the MoMo form directly.
  document.querySelectorAll("[data-open-momo]").forEach((b) => b.addEventListener("click", () => {
    const v = form.elements;
    if (window.KACPay) window.KACPay.open({ amount: v.amount.value, about: v.fund.value, view: "momo" });
  }));

  // Preselect a fund from ?fund=building|outreach|media|discipleship|general (links from give.html).
  const key = new URLSearchParams(location.search).get("fund");
  const fundBtn = key && form.querySelector(`.go-fund[data-key="${CSS.escape(key)}"]`);
  if (fundBtn) fundBtn.click();
})();
