/* Homepage: flyer carousel dots + arrow state (scrolling itself is handled by main.js [data-carousel]) */
(function () {
  "use strict";
  const root = document.querySelector(".hm-flyers");
  if (!root) return;
  const track = root.querySelector("[data-track]");
  const cards = Array.from(track.children);
  const dots = Array.from(root.querySelectorAll(".hm-flyers__dots button"));
  const prev = root.querySelector("[data-prev]");
  const next = root.querySelector("[data-next]");

  const update = () => {
    const box = track.getBoundingClientRect();
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      const visible = Math.min(r.right, box.right) - Math.max(r.left, box.left);
      const on = visible >= r.width * 0.5;
      if (dots[i]) {
        dots[i].classList.toggle("is-active", on);
        dots[i].setAttribute("aria-current", on ? "true" : "false");
      }
    });
    const max = track.scrollWidth - track.clientWidth - 2;
    if (prev) prev.disabled = track.scrollLeft <= 2;
    if (next) next.disabled = track.scrollLeft >= max;
  };

  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => {
      const card = cards[i];
      if (!card) return;
      const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      track.scrollTo({ left: card.offsetLeft - track.offsetLeft - pad, behavior: "smooth" });
    });
  });

  let raf = 0;
  track.addEventListener("scroll", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(update);
  }, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("load", update);
  update();
})();

/* Gather With Us: full-screen toggle for the online church frame */
(function () {
  "use strict";
  const card = document.querySelector("[data-fs-card]");
  const btn = card && card.querySelector("[data-fs-toggle]");
  if (!btn) return;
  const label = btn.querySelector("[data-fs-label]");
  const native = !!(card.requestFullscreen && document.fullscreenEnabled);

  const setState = (on) => {
    card.classList.toggle("is-full", on);
    const host = card.closest(".hm-events__inner");
    if (host) host.classList.toggle("hm-fs-host", on);
    document.documentElement.classList.toggle("hm-fs-lock", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    if (label) label.textContent = on ? "Exit full screen" : "Full screen";
  };

  btn.addEventListener("click", () => {
    const on = !card.classList.contains("is-full");
    if (native) {
      if (on) card.requestFullscreen().catch(() => setState(true));
      else if (document.fullscreenElement) document.exitFullscreen();
      else setState(false);
    } else {
      setState(on);
    }
  });

  document.addEventListener("fullscreenchange", () => setState(document.fullscreenElement === card));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && card.classList.contains("is-full") && !document.fullscreenElement) setState(false);
  });
})();
