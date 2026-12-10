/* Our Beliefs: Discipleship Pathway carousel (next button wraps, dots track position) */
(function () {
  "use strict";
  document.querySelectorAll("[data-ob-carousel]").forEach((root) => {
    const track = root.querySelector("[data-track]");
    const dots = Array.from(root.querySelectorAll(".ob-carousel__dots button"));
    const slides = Array.from(track.children);
    const current = () => Math.round(track.scrollLeft / track.clientWidth);
    const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
    root.querySelector("[data-next]").addEventListener("click", () => go((current() + 1) % slides.length));
    dots.forEach((d, i) => d.addEventListener("click", () => go(i)));
    track.addEventListener("scroll", () => {
      const i = current();
      dots.forEach((d, j) => { d.classList.toggle("is-active", i === j); d.setAttribute("aria-selected", String(i === j)); });
    }, { passive: true });
  });
})();
