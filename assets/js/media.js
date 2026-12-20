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

/* Media page: filter Message Series by category.
   Markup contract (for the CMS):
     <div data-filter-group>
       <button data-filter="all">All</button>  <button data-filter="prayer">Prayer</button> …
       <a data-category="prayer faith">…</a> …           (one or more category slugs, space separated)
       <p data-filter-empty hidden>…</p>                  (shown when a category has no items)
     </div>
   A link like media.html?category=prayer opens with that category selected. */
(function () {
  "use strict";
  document.querySelectorAll("[data-filter-group]").forEach((root) => {
    const chipsNow = () => Array.from(root.querySelectorAll("[data-filter]"));
    const itemsNow = () => Array.from(root.querySelectorAll("[data-category]"));
    const empty = root.querySelector("[data-filter-empty]");
    const norm = (v) => (v || "").trim().toLowerCase();

    let current = "all";
    const apply = (slug) => {
      const chips = chipsNow(), items = itemsNow();
      slug = norm(slug) || "all";
      if (!chips.some((c) => norm(c.dataset.filter) === slug)) slug = "all";
      let shown = 0;
      items.forEach((it) => {
        const cats = norm(it.dataset.category).split(/[\s,]+/).filter(Boolean);
        const ok = slug === "all" || cats.includes(slug);
        it.hidden = !ok;
        if (ok) shown++;
      });
      chips.forEach((c) => {
        const on = norm(c.dataset.filter) === slug;
        c.classList.toggle("is-active", on);
        c.setAttribute("aria-pressed", String(on));
      });
      if (empty) empty.hidden = shown > 0;
      current = slug;
    };

    root.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-filter]");
      if (!chip || !root.contains(chip)) return;
      apply(chip.dataset.filter);
    });

    apply(new URLSearchParams(location.search).get("category"));
    // If the CMS adds or replaces messages after load, re-apply the current filter.
    if ("MutationObserver" in window) {
      new MutationObserver(() => apply(current)).observe(root, { childList: true, subtree: true });
    }
  });
})();
