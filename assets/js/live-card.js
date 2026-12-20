/* "Gather With Us" live boxes (homepage, Media, Events): follow the CMS live settings.
   Live: play the YouTube stream (muted, "Tap for sound"), show LIVE in the title bar and the real latest chat.
   Off air: show when the next service starts. Settings: /api/live, falling back to content/live.json. */
(function () {
  "use strict";
  const cards = [...document.querySelectorAll(".hm-live-card")];
  if (!cards.length) return;

  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function youtubeId(link) {
    link = String(link || "").trim();
    if (/^[\w-]{11}$/.test(link)) return link;
    try {
      const u = new URL(link);
      if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12);
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(?:live|embed|shorts|v)\/([\w-]{11})/);
      return m ? m[1] : "";
    } catch { return ""; }
  }

  function nextService(cfg, now = new Date()) {
    const soon = new Date(now - 30 * 60 * 1000); // a service that began < 30 min ago shows "Starting Now"
    const out = [];
    (cfg.recurring || []).forEach((r) => {
      const [h, m] = String(r.time || "0:0").split(":").map(Number);
      for (let i = -1; i < 8; i++) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i, h, m));
        if ((r.days === "daily" || (Array.isArray(r.days) && r.days.includes(DAYS[d.getUTCDay()]))) && d > soon) out.push({ name: r.name, start: d });
      }
    });
    (cfg.events || []).forEach((e) => { const d = new Date(e.start); if (!isNaN(d) && d > soon) out.push({ name: e.name, start: d }); });
    return out.sort((a, b) => a.start - b.start)[0];
  }
  const when = (d) => {
    const today = new Date();
    const day = d.toISOString().slice(0, 10) === today.toISOString().slice(0, 10) ? "Today"
      : d.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
    return `${day} at ${d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" }).toUpperCase()} GMT`;
  };

  async function loadConfig() {
    try { const r = await fetch("/api/live", { cache: "no-store" }); if (r.ok) { const c = (await r.json()).config; if (c) return c; } } catch { /* static host */ }
    try { return await (await fetch(`content/live.json?t=${Date.now()}`, { cache: "no-store" })).json(); } catch { return {}; }
  }

  // Remember each card's original pieces so we can switch back to off air.
  cards.forEach((card) => {
    const video = card.querySelector(".hm-live-card__video");
    card._off = { video, title: card.querySelector(".hm-live-card__titlebar p")?.textContent || "" };
    card._msgs = card.querySelector(".hm-side__msgs");
    card._sample = card._msgs ? card._msgs.innerHTML : "";
    card.querySelectorAll('.hm-side__tabs a').forEach((a) => {
      const t = a.textContent.trim().toLowerCase();
      if (t === "notes" || t === "testify") a.setAttribute("href", `attend-online.html#${t}`);
    });
  });

  let room = "";
  function apply(cfg) {
    const id = youtubeId(cfg.youtube);
    const live = cfg.status === "live" && Boolean(id);
    const label = [cfg.title, cfg.location].filter(Boolean).join(" · ");
    cards.forEach((card) => {
      const titleP = card.querySelector(".hm-live-card__titlebar p");
      card.classList.toggle("is-live", live);
      if (live) {
        if (card._liveId !== id) {
          const box = document.createElement("div");
          box.className = "hm-live-card__video hm-live-card__video--live";
          box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="Live service video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>
            <button class="hm-live-card__sound" type="button">Tap for sound</button>`;
          box.querySelector("button").addEventListener("click", (e) => {
            const w = box.querySelector("iframe").contentWindow;
            ["unMute", "playVideo"].forEach((func) => w.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"));
            e.currentTarget.remove();
          });
          card.querySelector(".hm-live-card__video").replaceWith(box);
          card._liveId = id;
        }
        if (titleP) titleP.innerHTML = `<span class="hm-live-card__dot">LIVE</span> ${esc(label || "We are live")}`;
      } else {
        if (card._liveId) { card.querySelector(".hm-live-card__video").replaceWith(card._off.video); card._liveId = ""; }
        const next = nextService(cfg);
        card._next = next;
        card.classList.toggle("has-countdown", Boolean(next));
        if (titleP) titleP.textContent = next ? `Next live: ${next.name}, ${when(next.start)}` : card._off.title;
        tick();
      }
    });
    const newRoom = live ? id : "";
    if (newRoom !== room) { room = newRoom; pollChat(); }
  }

  /* Real chat preview while live (the blurred sample stays while off air). */
  let chatTimer;
  async function pollChat() {
    clearTimeout(chatTimer);
    if (!room) { cards.forEach((c) => { if (c._msgs) c._msgs.innerHTML = c._sample; }); return; }
    try {
      const r = await fetch(`/api/live/chat?room=${encodeURIComponent(room)}`);
      if (r.ok) {
        const d = await r.json();
        const gone = new Set(d.deleted || []);
        const msgs = (d.messages || []).filter((m) => !gone.has(m.id) && m.type !== "join").slice(-8);
        const html = msgs.length
          ? msgs.map((m) => `<div class="hm-cmsg hm-cmsg--real"><span class="hm-cmsg__av${m.host ? " is-host" : ""}">${esc((m.name || "?").charAt(0).toUpperCase())}</span><div><p class="hm-cmsg__meta">${esc(m.name)}${m.host ? ' <span class="hm-cmsg__host">Host</span>' : ""}</p><p class="hm-cmsg__text">${esc(m.text)}</p></div></div>`).join("")
          : '<p class="hm-side__empty">The chat is open. Be the first to say hello!</p>';
        cards.forEach((c) => { if (c._msgs) c._msgs.innerHTML = html; });
      }
    } catch { /* try again */ }
    chatTimer = setTimeout(pollChat, document.hidden ? 20000 : 6000);
  }

  /* Off-air countdown in place of "No Live Event" (only when something is scheduled). */
  const pad = (n) => String(n).padStart(2, "0");
  function tick() {
    cards.forEach((card) => {
      if (card._liveId) return;
      const title = card.querySelector(".hm-live-card__off-title");
      const text = card.querySelector(".hm-live-card__off-text");
      if (!title || !text) return;
      card._offTitle ??= title.textContent;
      card._offText ??= text.textContent;
      const next = card._next;
      if (!next) { title.textContent = card._offTitle; text.textContent = card._offText; return; }
      let s = Math.floor((next.start - Date.now()) / 1000);
      if (s <= 0) {
        title.textContent = "Starting Now";
        text.textContent = `${next.name} is about to begin. Stay on this page.`;
        return;
      }
      const d = Math.floor(s / 86400); s %= 86400;
      const h = Math.floor(s / 3600); s %= 3600;
      const m = Math.floor(s / 60); s %= 60;
      title.innerHTML = `<span class="hm-cd__label">${esc(next.name)} starts in</span><span>${d ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s)}</span>`;
      text.textContent = when(next.start);
    });
  }
  setInterval(tick, 1000);

  async function refresh() { apply(await loadConfig()); }
  refresh();
  setInterval(refresh, 45000);
})();
