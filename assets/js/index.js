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

/* Homepage hero: crossfade the live player photos */
(function () {
  "use strict";
  const box = document.querySelector("[data-slides]");
  if (!box) return;
  const slides = Array.from(box.children);
  if (slides.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    slides[i].classList.remove("is-on");
    i = (i + 1) % slides.length;
    slides[i].classList.add("is-on");
  }, 5000);
})();
