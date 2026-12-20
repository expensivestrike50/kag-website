/* Thank-you page.
   ?from=<form>      : forms land here (main.js adds it); show a message for that form.
   ?reference=<ref>  : Paystack sends givers back here; confirm the gift with the backend and show a receipt. */
(function () {
  "use strict";
  const q = new URLSearchParams(location.search);
  const $ = (s) => document.querySelector(s);
  const icon = $("[data-thanks-icon]");
  const primary = $("[data-thanks-primary]");
  const set = (eyebrow, title, accent, text) => {
    $("[data-thanks-eyebrow]").textContent = eyebrow;
    $("[data-thanks-title]").innerHTML = `${title}<br><span class="accent">${accent}</span>`;
    $("[data-thanks-text]").textContent = text;
    document.title = `${title} ${accent}`.replace(/…/g, "") + " | Kingdom Alignment Church";
  };

  const MESSAGES = {
    "contact-message": ["Message sent", "Message Received.", "God Bless You!", "Thank you for reaching out. A member of our team will get back to you within 24 to 48 hours. Until then, you are always welcome to worship with us online."],
    "prayer-request": ["Prayer request", "We Are Praying", "With You.", "Your request has reached our prayer team, and we are standing with you in faith. Be anxious for nothing. God hears you, and He is faithful."],
    "im-new": ["Welcome", "Welcome to", "the Family!", "We are so glad you are here. Someone from our team will reach out soon to help you take your next step and find your place at Kingdom Alignment Church."],
    "serve": ["Serve Squad", "Thank You for", "Saying Yes.", "Your heart to serve means so much. Our team will review your details and contact you with the next steps for the team you chose."],
    "school-enroll": ["School of Alignment", "You Are", "Enrolled!", "Welcome to the School of Alignment. Watch your email for your course details and how to begin your first lesson."],
    "newsletter": ["Subscribed", "You Are", "Subscribed!", "Thank you for joining our list. You will receive updates on services, events and what God is doing across Kingdom Alignment Church."],
  };
  const from = q.get("from");
  if (MESSAGES[from]) set(...MESSAGES[from]);

  const ref = q.get("reference") || q.get("trxref");
  if (!ref) return;

  const receipt = $("[data-thanks-receipt]");
  const fill = (k, v) => { const el = receipt.querySelector(`[data-r="${k}"]`); if (el) el.textContent = v || ""; };
  primary.textContent = "Give Again";
  primary.href = "give-online.html";
  icon.classList.add("is-pending");
  const tick = icon.innerHTML;
  icon.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.56"/></svg>';
  set("Giving", "Confirming", "Your Gift…", "One moment while we confirm your payment with Paystack.");

  fetch(`/api/give/verify?reference=${encodeURIComponent(ref)}`)
    .then((r) => r.json())
    .then((d) => {
      icon.classList.remove("is-pending");
      icon.innerHTML = tick;
      if (d.status === "success") {
        const monthly = d.frequency === "Monthly Partner";
        set("Gift received", "Gift Received.", "God Bless You!",
          (monthly ? "Thank you for becoming a monthly Kingdom Partner. " : "Thank you for sowing into the Kingdom. ") +
          "Your generosity fuels worship, discipleship and outreach. Paystack has emailed your receipt.");
        fill("amount", `${d.currency || "GHS"} ${Number(d.amount).toLocaleString("en-GH")}`);
        fill("fund", d.fund);
        fill("type", monthly ? "Monthly Partner" : "One-Time Gift");
        fill("reference", ref);
        receipt.hidden = false;
      } else {
        icon.classList.add("is-failed");
        icon.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>';
        set("Giving", "Payment Not", "Completed.", "Your payment was not completed, so nothing was charged. You can try again, or give directly with MoMo from the Payment page.");
        primary.textContent = "Try Again";
      }
    })
    .catch(() => {
      icon.classList.remove("is-pending");
      icon.innerHTML = tick;
      set("Giving", "Thank You.", "God Bless You!", "We could not confirm your payment just now. Paystack will email your receipt once it goes through.");
    });
})();
