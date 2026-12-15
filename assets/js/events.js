/* Events page: client-side filtering of the event list
   (title search, location, month picker, upcoming only). */
(function () {
  "use strict";
  const root = document.querySelector("[data-events]");
  if (!root) return;

  const cards = Array.from(root.querySelectorAll("[data-event]"));
  const search = root.querySelector("[data-event-search]");
  const loc = root.querySelector("[data-event-location]");
  const upcoming = root.querySelector("[data-event-upcoming]");
  const empty = root.querySelector("[data-event-empty]");
  const label = root.querySelector("[data-month-label]");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Month shown first: the month of the first listed event (December 2026).
  const first = cards.length ? cards[0].dataset.date.split("-").map(Number) : [2026, 12];
  let year = first[0], month = first[1] - 1;
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  function apply() {
    const q = (search.value || "").trim().toLowerCase();
    const where = loc.value;
    const ym = `${year}-${String(month + 1).padStart(2, "0")}`;
    const today = todayISO();
    let shown = 0;
    cards.forEach((c) => {
      const title = c.querySelector("[data-event-title]").textContent.toLowerCase();
      const ok = (!q || title.includes(q))
        && (!where || c.dataset.location === where)
        && (c.dataset.recurring || c.dataset.date.startsWith(ym))
        && (c.dataset.recurring || !upcoming.checked || c.dataset.date >= today);
      c.hidden = !ok;
      if (ok) shown++;
    });
    empty.hidden = shown > 0;
    label.textContent = `${MONTHS[month]} ${year}`;
  }

  const shift = (n) => { month += n; if (month < 0) { month = 11; year--; } if (month > 11) { month = 0; year++; } apply(); };
  root.querySelector("[data-month-prev]").addEventListener("click", () => shift(-1));
  root.querySelector("[data-month-next]").addEventListener("click", () => shift(1));
  root.querySelector("[data-month-today]").addEventListener("click", () => {
    const d = new Date(); year = d.getFullYear(); month = d.getMonth(); apply();
  });
  root.querySelector("[data-event-refresh]").addEventListener("click", () => {
    search.value = ""; loc.value = ""; upcoming.checked = true;
    year = first[0]; month = first[1] - 1; apply();
  });
  search.addEventListener("input", apply);
  loc.addEventListener("change", apply);
  upcoming.addEventListener("change", apply);
  apply();
})();
