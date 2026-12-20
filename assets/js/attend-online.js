/* Watch Live page.
   Settings come from /api/live (saved by the CMS) or, if none, content/live.json.
   status "live" + a YouTube link  -> the video plays here; otherwise the page shows the next service.
   Chat, viewer count, prayer requests and testimonies use the /api/live/* and /api/forms endpoints. */
(function () {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
  };
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const fmtTime = (d) => d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" }).toUpperCase();
  const fmtDay = (d) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  let cfg = null;
  const list = $("[data-ao-messages]");
  let room = "lobby";

  /* ---------------- Tabs ---------------- */
  const tabs = $$("[data-ao-tab]");
  function showTab(name, focus) {
    if (!$(`[data-ao-panel="${name}"]`)) name = "chat";
    tabs.forEach((t) => {
      const on = t.dataset.aoTab === name;
      t.classList.toggle("is-active", on);
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    $$("[data-ao-panel]").forEach((p) => { p.hidden = p.dataset.aoPanel !== name; });
    if (location.hash.slice(1) !== name) history.replaceState(null, "", name === "chat" ? location.pathname : `#${name}`);
    if (name === "chat") scrollChat(true);
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showTab(t.dataset.aoTab));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) showTab(tabs[(i + d + tabs.length) % tabs.length].dataset.aoTab, true);
    });
  });
  showTab(location.hash.slice(1) || "chat");
  window.addEventListener("hashchange", () => showTab(location.hash.slice(1) || "chat"));

  /* ---------------- YouTube ---------------- */
  function youtubeId(link) {
    if (!link) return "";
    if (/^[\w-]{11}$/.test(link)) return link;
    try {
      const u = new URL(link);
      if (u.hostname.endsWith("youtu.be")) return u.pathname.slice(1, 12);
      if (u.searchParams.get("v")) return u.searchParams.get("v").slice(0, 11);
      const m = u.pathname.match(/\/(?:live|embed|shorts|v)\/([\w-]{11})/);
      return m ? m[1] : "";
    } catch { return ""; }
  }

  const video = $("[data-ao-video]");
  const player = $("[data-ao-player]");
  const unmute = $("[data-ao-unmute]");
  let playingId = "";

  const badges = $(".ao-badges");
  function setLive(on, id) {
    video.classList.toggle("is-live", on);
    if (on) $(".ao-titlebar__text").prepend(badges);
    else video.insertBefore(badges, $(".ao-caption", video));
    $("[data-ao-live]").hidden = !on;
    $("[data-ao-offair]").hidden = on;
    $("[data-ao-offline]").hidden = on;
    player.hidden = !on;
    if (!on) {
      player.innerHTML = ""; playingId = ""; unmute.hidden = true;
      $("[data-ao-watching]").hidden = true;
      return;
    }
    if (id === playingId) return;
    playingId = id;
    const src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    player.innerHTML = `<iframe src="${src}" title="Live service video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    unmute.hidden = false;
  }
  unmute.addEventListener("click", () => {
    const f = $("iframe", player);
    if (f) {
      ["unMute", "playVideo"].forEach((func) => f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"));
      f.contentWindow.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [100] }), "*");
    }
    unmute.hidden = true;
  });

  /* ---------------- Settings ---------------- */
  async function loadConfig() {
    let c = null;
    try {
      const r = await fetch("/api/live", { cache: "no-store" });
      if (r.ok) c = (await r.json()).config;
    } catch { /* no backend */ }
    if (!c) {
      try { c = await (await fetch(`content/live.json?t=${Date.now()}`, { cache: "no-store" })).json(); } catch { c = {}; }
    }
    return c || {};
  }

  function apply(c) {
    cfg = c;
    const id = youtubeId(c.youtube);
    const live = c.status === "live" && Boolean(id);
    const newRoom = live ? id.replace(/[^\w-]/g, "") : "lobby";
    if (c.eyebrow) $("[data-ao-eyebrow]").textContent = c.eyebrow;
    if (c.headline) $("[data-ao-headline]").textContent = c.headline;
    if (c.title) $("[data-ao-title]").textContent = [c.title, c.location].filter(Boolean).join(" · ");
    const yt = $("[data-ao-yt]");
    yt.href = live ? `https://www.youtube.com/watch?v=${id}` : c.replay || "https://youtube.com/@bpkaofficial";
    if (c.replay) $("[data-ao-replay]").href = c.replay;
    setLive(live, id);
    document.title = `${live ? "LIVE: " : ""}${c.title || "Watch Live"} | Kingdom Alignment Church`;
    renderNotes(c.notes || {});
    renderSchedule();
    if (newRoom !== room) { room = newRoom; resetChat(); }
  }

  /* ---------------- Schedule ---------------- */
  function upcoming(now = new Date()) {
    const out = [];
    (cfg.recurring || []).forEach((r) => {
      const [h, m] = String(r.time || "0:0").split(":").map(Number);
      for (let i = 0; i < 8; i++) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i, h, m));
        const ok = r.days === "daily" || (Array.isArray(r.days) && r.days.includes(DAYS[d.getUTCDay()]));
        if (ok && d > now) out.push({ name: r.name, where: r.where, start: d });
      }
    });
    (cfg.events || []).forEach((e) => {
      const d = new Date(e.start);
      if (!isNaN(d) && d > now) out.push({ name: e.name, where: e.where, start: d });
    });
    return out.sort((a, b) => a.start - b.start);
  }

  function renderSchedule() {
    const list = upcoming();
    const next = list[0];
    const box = $("[data-ao-upcoming]");
    box.innerHTML = "";
    if (next) {
      $("[data-ao-next-time]").textContent = `${fmtTime(next.start)} GMT`;
      $("[data-ao-next-title]").textContent = next.name;
      $("[data-ao-next-date]").textContent = [fmtDay(next.start), next.where].filter(Boolean).join(" · ");
      $("[data-ao-next-name]").textContent = next.name;
    }
    let lastDay = "";
    list.slice(1, 9).forEach((ev) => {
      const day = fmtDay(ev.start);
      if (day !== lastDay) {
        const h = document.createElement("p");
        h.className = "ao-sched__day";
        h.textContent = day;
        box.append(h);
        lastDay = day;
      }
      const row = document.createElement("div");
      row.className = "ao-sched__row";
      row.innerHTML = "<time></time><span></span>";
      row.firstChild.textContent = fmtTime(ev.start);
      row.lastChild.textContent = ev.name;
      box.append(row);
    });
  }

  const countdown = $("[data-ao-countdown]");
  setInterval(tick, 1000);
  function tick() {
    if (!cfg) return;
    const next = upcoming()[0];
    if (!next) { countdown.textContent = ""; return; }
    let s = Math.max(0, Math.floor((next.start - Date.now()) / 1000));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    const pad = (n) => String(n).padStart(2, "0");
    countdown.textContent = `${d ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  /* ---------------- Notes ---------------- */
  function renderNotes(n) {
    const points = (n.points || []).filter(Boolean);
    $("[data-ao-notes-title]").textContent = n.title || "Today’s Message";
    $("[data-ao-notes-meta]").textContent = [n.speaker, n.scripture].filter(Boolean).join(" · ");
    const ol = $("[data-ao-notes-list]");
    ol.innerHTML = "";
    points.forEach((p) => { const li = document.createElement("li"); li.textContent = p; ol.append(li); });
    $("[data-ao-notes-empty]").hidden = points.length > 0;
    $("[data-ao-notes-copy]").hidden = points.length === 0;
  }
  $("[data-ao-notes-copy]").addEventListener("click", async (e) => {
    const n = cfg.notes || {};
    const text = [n.title, [n.speaker, n.scripture].filter(Boolean).join(" · "), "", ...(n.points || []).map((p, i) => `${i + 1}. ${p}`)].join("\n");
    try { await navigator.clipboard.writeText(text.trim()); e.target.textContent = "Copied"; setTimeout(() => { e.target.textContent = "Copy Notes"; }, 1800); } catch { /* ignore */ }
  });

  /* ---------------- Chat ---------------- */
  const chatForm = $("[data-ao-chat]");
  const nameForm = $("[data-ao-name]");
  const note = $("[data-ao-chat-note]");
  const me = $("[data-ao-me]");
  const seen = new Set();
  let pending = null; // message typed before the visitor gave a name
  let chatOk = true;

  const myName = () => store.get("kac_chat_name");
  function showMe() {
    const n = myName();
    me.hidden = !n;
    if (n) $("[data-ao-me-name]").textContent = n;
    $$("[data-ao-remember-name]").forEach((i) => { if (!i.value) i.value = n; });
  }
  showMe();

  function scrollChat(force) {
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 120;
    if (force || near) list.scrollTop = list.scrollHeight;
  }

  function addMessage(m) {
    if (!m || seen.has(m.id)) return;
    seen.add(m.id);
    const li = document.createElement("li");
    li.className = "ao-msg";
    li.dataset.id = m.id;
    const initial = (m.name || "?").trim().charAt(0).toUpperCase();
    li.innerHTML = `<span class="ao-avatar${m.host ? " ao-avatar--host" : ""}" aria-hidden="true"></span><div class="ao-msg__body"><div class="ao-msg__head"><span class="ao-msg__name"></span></div></div>`;
    li.querySelector(".ao-avatar").textContent = initial;
    li.querySelector(".ao-msg__name").textContent = m.name;
    const head = li.querySelector(".ao-msg__head");
    if (m.host) head.insertAdjacentHTML("beforeend", '<span class="ao-host">Host</span>');
    if (m.type === "join") {
      head.insertAdjacentHTML("beforeend", '<span class="ao-msg__joined">joined</span>');
    } else {
      const p = document.createElement("p");
      p.className = "ao-msg__text";
      p.textContent = m.text;
      li.querySelector(".ao-msg__body").append(p);
    }
    list.append(li);
    while (list.children.length > 160) list.children[1].remove(); // keep the welcome line
  }

  function setNote(text) { note.textContent = text || ""; note.hidden = !text; }

  function resetChat() {
    seen.clear();
    $$(".ao-msg:not(.ao-msg--welcome)", list).forEach((li) => li.remove());
    poll(true);
  }

  let pollTimer;
  async function poll(force) {
    clearTimeout(pollTimer);
    try {
      const r = await fetch(`/api/live/chat?room=${encodeURIComponent(room)}`);
      if ([404, 405, 501].includes(r.status)) { chatOk = false; setNote("Live chat opens when we go live on our new website."); return; }
      const d = await r.json();
      if (!r.ok) { chatOk = r.status !== 503 ? chatOk : false; setNote(d.error); }
      else {
        chatOk = true; setNote("");
        const before = list.children.length;
        (d.deleted || []).forEach((id) => { seen.add(id); list.querySelector(`[data-id="${CSS.escape(id)}"]`)?.remove(); });
        (d.messages || []).forEach(addMessage);
        if (force || list.children.length !== before) scrollChat(force);
      }
    } catch { /* offline: try again */ }
    pollTimer = setTimeout(poll, document.hidden ? 15000 : (video.classList.contains("is-live") ? 3000 : 8000));
  }

  async function send(payload) {
    const r = await fetch("/api/live/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ room, name: myName(), ...payload }),
    }).catch(() => null);
    if (!r) return { error: "No connection. Please try again." };
    if ([404, 405, 501].includes(r.status)) return { error: "Live chat opens when we go live on our new website." };
    const d = await r.json().catch(() => ({}));
    return r.ok ? d : { error: d.error || "Your message didn't send." };
  }

  async function sendText(text) {
    const btn = $(".ao-send", chatForm);
    btn.disabled = true;
    const d = await send({ text });
    btn.disabled = false;
    if (d.error) { setNote(d.error); return false; }
    setNote("");
    addMessage(d.message);
    scrollChat(true);
    return true;
  }

  function askName() {
    nameForm.hidden = false;
    chatForm.hidden = true;
    me.hidden = true;
    const i = $("input", nameForm);
    i.value = myName();
    i.focus();
  }
  function closeName() {
    nameForm.hidden = true;
    chatForm.hidden = false;
    showMe();
  }

  chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = chatForm.elements.message;
    const text = input.value.trim();
    if (!text) return;
    if (!myName()) { pending = text; askName(); return; }
    if (await sendText(text)) input.value = "";
  });

  nameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("input", nameForm).value.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!name) return;
    const first = !myName();
    store.set("kac_chat_name", name);
    closeName();
    if (first && chatOk) {
      const d = await send({ type: "join" });
      if (d.message) addMessage(d.message);
    }
    if (pending) {
      const ok = await sendText(pending);
      if (ok) chatForm.elements.message.value = "";
      pending = null;
    }
    chatForm.elements.message.focus();
  });
  $("[data-ao-name-cancel]").addEventListener("click", () => { pending = null; closeName(); });
  $("[data-ao-rename]").addEventListener("click", askName);

  $("[data-ao-heart]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.classList.add("is-active");
    setTimeout(() => btn.classList.remove("is-active"), 600);
    if (!myName()) { pending = "Amen 🙏"; askName(); return; }
    sendText("Amen 🙏");
  });

  $("[data-ao-share]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const data = { title: "Kingdom Alignment Church Live", url: location.origin + location.pathname };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(data.url);
      btn.textContent = "Link copied";
      setTimeout(() => { btn.textContent = "Share"; }, 1800);
    } catch { /* cancelled */ }
  });

  /* ---------------- Viewer count ---------------- */
  let viewerId = store.get("kac_viewer");
  if (!viewerId) { viewerId = `v${Math.random().toString(36).slice(2, 12)}`; store.set("kac_viewer", viewerId); }
  async function presence() {
    if (video.classList.contains("is-live") && !document.hidden) {
      try {
        const r = await fetch("/api/live/presence", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ room, id: viewerId }) });
        const d = await r.json();
        if (r.ok && d.count) {
          $("[data-ao-count]").textContent = `${d.count.toLocaleString()} watching`;
          $("[data-ao-watching]").hidden = false;
        }
      } catch { /* ignore */ }
    }
    setTimeout(presence, 30000);
  }

  /* ---------------- Prayer + testimony forms ---------------- */
  $$("[data-ao-form]").forEach((form) => {
    const msg = $(".ao-form__msg", form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const btn = $(".ao-submit", form);
      const label = btn.textContent;
      btn.disabled = true; btn.textContent = "Sending…";
      const fields = {};
      new FormData(form).forEach((v, k) => { fields[k] = v; });
      if (fields.name) store.set("kac_chat_name", myName() || String(fields.name).slice(0, 40));
      if (fields.anonymous) delete fields.name; // asked to stay anonymous: don't send the name at all
      fields.source = cfg && cfg.status === "live" ? `Live: ${cfg.title || "service"}` : "Watch Live page";
      const r = window.KACForms ? await window.KACForms.send(form.dataset.aoForm, fields) : { ok: false, error: "Please try again." };
      btn.disabled = false; btn.textContent = label;
      msg.hidden = false;
      if (r.ok && !r.offline) {
        msg.className = "ao-form__msg is-ok";
        msg.textContent = form.dataset.aoDone;
        form.reset();
        showMe();
      } else {
        msg.className = "ao-form__msg is-error";
        msg.textContent = r.offline ? "This form opens when we go live on our new website." : r.error;
      }
    });
  });

  /* ---------------- Start ---------------- */
  (async function start() {
    apply(await loadConfig());
    tick();
    poll(true);
    presence();
    setInterval(async () => apply(await loadConfig()), 45000); // pick up "we're live" without a reload
  })();
})();
