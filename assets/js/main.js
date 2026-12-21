/* Kingdom Alignment Church — shared behaviour */
(function () {
  "use strict";

  /* ---- Menu overlay ---- */
  const body = document.body;
  const menuBtn = document.querySelector("[data-menu-toggle]");
  if (menuBtn) {
    menuBtn.addEventListener("click", () => {
      const open = body.classList.toggle("menu-open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && body.classList.contains("menu-open")) {
        body.classList.remove("menu-open");
        menuBtn.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---- Current page in nav ---- */
  const here = location.pathname.split("/").pop() || "index.html";
  /* Sub-pages that belong under a main menu item */
  const parent = { "give-online.html": "give.html" }[here] || here;
  document.querySelectorAll(".site-nav a").forEach((a) => {
    if (a.getAttribute("href") === parent) a.setAttribute("aria-current", "page");
  });

  /* ---- Square-grid corner pattern ----
     <div class="sq-pattern sq-pattern--tr" data-w="312" data-h="400" data-ink="#2A2016" data-lo=".03" data-hi=".13" data-seed="7"></div>
     11px squares on a 24px pitch, fading out from the named corner with seeded random dropout. */
  document.querySelectorAll(".sq-pattern").forEach((el, i) => {
    const w = +el.dataset.w || 312, h = +el.dataset.h || 400;
    const ink = el.dataset.ink || "#2A2016";
    const lo = el.dataset.lo != null ? +el.dataset.lo : 0.03;
    const hi = el.dataset.hi != null ? +el.dataset.hi : 0.13;
    let seed = +el.dataset.seed || 7 + i * 13;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const corner = (el.className.match(/sq-pattern--(tr|tl|br|bl)/) || [, "tr"])[1];
    const cols = Math.floor(w / 24), rows = Math.floor(h / 24);
    const cx = corner.includes("r") ? cols - 1 : 0, cy = corner.includes("b") ? rows - 1 : 0;
    const maxD = Math.hypot(cols, rows);
    let rects = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const keep = 1 - (Math.hypot(c - cx, r - cy) / maxD) * 1.25;
      if (keep <= 0 || rnd() > keep * 0.95) continue;
      const op = (lo + (hi - lo) * keep).toFixed(3);
      rects += `<rect x="${c * 24 + 6}" y="${r * 24 + 6}" width="11" height="11" rx="2" fill="${ink}" fill-opacity="${op}"/>`;
    }
    el.style.width = w + "px"; el.style.height = h + "px";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
  });

  /* ---- Single-choice groups (amount chips, tabs, filters) ----
     <div data-choice> <button data-choice-item class="is-active">…</button> … </div> */
  document.querySelectorAll("[data-choice]").forEach((group) => {
    group.addEventListener("click", (e) => {
      const item = e.target.closest("[data-choice-item]");
      if (!item || !group.contains(item)) return;
      group.querySelectorAll("[data-choice-item]").forEach((b) => {
        b.classList.toggle("is-active", b === item);
        b.setAttribute("aria-pressed", String(b === item));
      });
      group.dispatchEvent(new CustomEvent("choice", { detail: item }));
    });
  });

  /* ---- Tab panels ----
     <div data-tabs> <button data-tab="a">…</button> … <div data-panel="a">…</div> */
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const tabs = root.querySelectorAll("[data-tab]");
    const show = (id) => {
      tabs.forEach((t) => t.classList.toggle("is-active", t.dataset.tab === id));
      root.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== id));
    };
    tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.tab)));
  });

  /* ---- Horizontal carousels ----
     <div data-carousel> <button data-prev> <div data-track>…</div> <button data-next> */
  document.querySelectorAll("[data-carousel]").forEach((root) => {
    const track = root.querySelector("[data-track]");
    if (!track) return;
    const step = () => (track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width + 20 : 400);
    root.querySelectorAll("[data-prev]").forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" })));
    root.querySelectorAll("[data-next]").forEach((b) => b.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" })));
  });

  /* ---- Forms: go to the thank-you page (no backend yet) ---- */
  /* ---- Site forms: send to /api/forms (Vercel backend), then go to the thank-you page ----
     <form data-thanks="thank-you.html" data-form="contact-message"> … </form>
     If the site is served without the backend (404/405/501), it falls back to just showing the thank-you page. */
  const formFields = (f) => {
    const out = {};
    new FormData(f).forEach((v, k) => {
      if (typeof v !== "string") return;
      out[k] = k in out ? [].concat(out[k], v) : v;
    });
    f.querySelectorAll("[data-choice]").forEach((g) => {
      const key = g.dataset.field || g.getAttribute("aria-label") || "choice";
      const on = g.querySelector("[data-choice-item].is-active");
      if (on && !(key in out)) out[key] = on.dataset.value || on.textContent.trim();
    });
    return out;
  };
  window.KACForms = {
    send: async (form, fields) => {
      const res = await fetch("/api/forms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ form, page: location.pathname.split("/").pop(), fields }),
      }).catch(() => null);
      if (!res) return { ok: false, error: "No connection. Please check your internet and try again." };
      if ([404, 405, 501].includes(res.status)) return { ok: true, offline: true };
      const data = await res.json().catch(() => ({}));
      return res.ok ? { ok: true } : { ok: false, error: data.error || "Something went wrong. Please try again." };
    },
  };
  document.querySelectorAll("form[data-thanks]").forEach((f) => {
    const trap = document.createElement("input"); // honeypot for bots
    Object.assign(trap, { type: "text", name: "website", tabIndex: -1, autocomplete: "off" });
    trap.setAttribute("aria-hidden", "true");
    trap.style.cssText = "position:absolute;left:-9999px;width:1px;height:1px;opacity:0";
    f.append(trap);
    const msg = document.createElement("p");
    msg.className = "form-error";
    msg.setAttribute("role", "alert");
    msg.hidden = true;
    f.append(msg);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!f.reportValidity()) return;
      const btn = f.querySelector('[type="submit"]');
      const label = btn && btn.textContent;
      if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
      msg.hidden = true;
      const r = await window.KACForms.send(f.dataset.form || "contact-message", formFields(f));
      if (r.ok) { const to = new URL(f.dataset.thanks || "thank-you.html", location.href); if (f.dataset.form) to.searchParams.set("from", f.dataset.form); location.href = to.href; return; }
      if (btn) { btn.disabled = false; btn.textContent = label; }
      msg.textContent = r.error;
      msg.hidden = false;
    });
  });

  /* ---- Live now: blinking red dot next to "Events" in the menus while the CMS says we're live ---- */
  const eventLinks = [...document.querySelectorAll('.site-header a[href="events.html"], .menu-overlay a[href="events.html"], header a[href="events.html"]')];
  if (eventLinks.length) {
    const checkLive = async () => {
      let c = null;
      try { const r = await fetch("/api/live"); if (r.ok) c = (await r.json()).config; } catch { /* static host */ }
      if (!c) { try { c = await (await fetch("content/live.json", { cache: "no-store" })).json(); } catch { c = {}; } }
      const endsAt = String(c.endsAt || "").trim();
      const endT = endsAt ? Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(endsAt) ? endsAt : `${endsAt}Z`) + 180000 : NaN;
      const live = c.status === "live" && String(c[c.source || "youtube"] || "").trim() !== "" && !(endT <= Date.now());
      eventLinks.forEach((a) => {
        let dot = a.querySelector(".live-dot");
        if (live && !dot) {
          dot = document.createElement("span");
          dot.className = "live-dot";
          dot.setAttribute("role", "img");
          dot.setAttribute("aria-label", "Live now");
          (a.querySelector("strong") || a).append(dot);
        } else if (!live && dot) dot.remove();
      });
    };
    checkLive();
    setInterval(checkLive, 60000);
  }

  /* ---- Reveal on scroll ---- */
  const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px" }) : null;
  document.querySelectorAll(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("is-visible")));

  /* ---- Service-time buttons: clickable only while the online service is on (times in GMT) ---- */
  const liveBtns = document.querySelectorAll("[data-live-btn]");
  if (liveBtns.length) {
    const mins = (hm) => { const [h, m] = hm.split(":").map(Number); return h * 60 + (m || 0); };
    const refresh = () => {
      const now = new Date();
      const t = now.getUTCHours() * 60 + now.getUTCMinutes();
      liveBtns.forEach((btn) => {
        const start = mins(btn.dataset.liveStart || "17:00");
        const end = mins(btn.dataset.liveEnd || "19:00");
        const on = start <= end ? t >= start && t < end : t >= start || t < end;
        if (on) { btn.setAttribute("href", btn.dataset.href); btn.removeAttribute("aria-disabled"); }
        else { btn.removeAttribute("href"); btn.setAttribute("aria-disabled", "true"); }
        const note = btn.parentElement.querySelector("[data-live-note]");
        if (note) note.hidden = on;
      });
    };
    refresh();
    setInterval(refresh, 30000);
  }
})();

/* Gather With Us: full-screen toggle for the online church frame */
(function () {
  "use strict";
  document.querySelectorAll("[data-fs-card]").forEach((card) => {
  const btn = card.querySelector("[data-fs-toggle]");
  if (!btn) return;
  const label = btn.querySelector("[data-fs-label]");
  const native = !!(card.requestFullscreen && document.fullscreenEnabled);

  const setState = (on) => {
    card.classList.toggle("is-full", on);
    const host = (card.closest(".hm-events__inner") || card.closest("section"));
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
});
})();
