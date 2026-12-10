/* Media page: dim the carousel arrow that cannot scroll further. */
(function () {
  "use strict";
  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const track = root.querySelector("[data-track]");
    if (!track) return;
    const prev = root.querySelector("[data-prev]");
    const next = root.querySelector("[data-next]");
    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.classList.toggle("is-disabled", track.scrollLeft <= 2);
      if (next) next.classList.toggle("is-disabled", track.scrollLeft >= max);
    };
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });
})();
