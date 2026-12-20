/* Thank-you page: after Paystack sends the giver back (?reference=...), confirm the gift with the backend. */
(function () {
  "use strict";
  const ref = new URLSearchParams(location.search).get("reference");
  if (!ref) return;
  const title = document.querySelector("[data-thanks-title]");
  const text = document.querySelector("[data-thanks-text]");
  const set = (h, p) => { if (title) title.innerHTML = h; if (text) text.textContent = p; };
  set('Confirming<br><span class="accent">Your Gift…</span>', "One moment while we confirm your payment with Paystack.");
  fetch(`/api/give/verify?reference=${encodeURIComponent(ref)}`)
    .then((r) => r.json())
    .then((d) => {
      if (d.status === "success") {
        const amount = `${d.currency || "GHS"} ${Number(d.amount).toLocaleString("en-GH")}`;
        const monthly = d.frequency === "Monthly Partner";
        set(
          'Gift Received.<br><span class="accent">God Bless You!</span>',
          `Thank you for your ${monthly ? "monthly " : ""}gift of ${amount}${d.fund ? ` to the ${d.fund}` : ""}. ` +
            (monthly ? "You are now a monthly Kingdom Partner. " : "") +
            "Paystack has emailed your receipt."
        );
      } else {
        set(
          'Payment Not<br><span class="accent">Completed.</span>',
          "Your payment was not completed, so nothing was charged. You can try again from the Give page, or give with MoMo."
        );
      }
    })
    .catch(() => set('Thank You.<br><span class="accent">God Bless You!</span>', "We couldn't confirm your payment just now. Paystack will email your receipt once it goes through."));
})();
