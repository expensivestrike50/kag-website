/* Website admin (CMS).
   Live settings: GET /api/live (falls back to content/live.json) and PUT /api/live to publish.
   Chat: /api/live/chat (GET, POST as Host, DELETE). Inbox: /api/admin/submissions. Sign-in: /api/admin/*. */
(function () {
  "use strict";

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAYS = [["sun", "S"], ["mon", "M"], ["tue", "T"], ["wed", "W"], ["thu", "T"], ["fri", "F"], ["sat", "S"]];
  const FORMS = {
    "prayer-request": "Prayer request", testimony: "Testimony", "contact-message": "Contact message", "im-new": "I’m New",
    serve: "Serve", "school-enroll": "School of Alignment", newsletter: "Newsletter", "momo-gift": "MoMo gift",
  };
  const ICON = {
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  };

  const api = async (url, opts = {}) => {
    const res = await fetch(url, {
      ...opts,
      credentials: "same-origin",
      headers: { "content-type": "application/json", ...(opts.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !url.includes("/login")) { showLogin(); throw new Error("Please sign in again."); }
    if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
    return data;
  };

  const toastEl = $("[data-adm-toast]");
  let toastTimer;
  function toast(text, error) {
    toastEl.textContent = text;
    toastEl.classList.toggle("is-error", Boolean(error));
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 3200);
  }

  /* ---------------- Sign in ---------------- */
  const loginEl = $("[data-adm-login]");
  const appEl = $("[data-adm-app]");
  function showLogin() { loginEl.hidden = false; appEl.hidden = true; $("input", loginEl).focus(); }

  $("[data-adm-login-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("[data-adm-login-error]");
    const btn = $("button", e.target);
    err.hidden = true; btn.disabled = true;
    try {
      await api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: e.target.password.value }) });
      e.target.reset();
      start();
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    }
    btn.disabled = false;
  });

  $("[data-adm-logout]").addEventListener("click", async () => {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => {});
    location.reload();
  });

  /* ---------------- Sections ---------------- */
  let section = "live";
  function go(name) {
    section = name;
    $$("[data-adm-nav]").forEach((b) => b.classList.toggle("is-active", b.dataset.admNav === name));
    $$("[data-adm-sec]").forEach((s) => { s.hidden = s.dataset.admSec !== name; });
    $("[data-adm-save]").hidden = !["live", "notes", "schedule"].includes(name);
    history.replaceState(null, "", `#${name}`);
    if (name === "chat") pollChat();
    if (name === "inbox") loadInbox();
    window.scrollTo(0, 0);
  }
  $$("[data-adm-nav]").forEach((b) => b.addEventListener("click", () => go(b.dataset.admNav)));

  /* ---------------- Live settings ---------------- */
  let cfg = {};
  let savedJson = "";
  const DEFAULTS = { status: "offline", youtube: "", title: "", location: "", eyebrow: "", headline: "", replay: "", notes: { title: "", speaker: "", scripture: "", points: [] }, recurring: [], events: [] };

  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), cfg);
  const set = (path, v) => { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => (o[k] ||= {}), cfg)[last] = v; };

  function youtubeId(link) {
    link = String(link || "").trim();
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

  async function loadConfig() {
    let c = null;
    try { c = (await api("/api/live")).config; } catch { /* fall back */ }
    if (!c) { try { c = await (await fetch(`content/live.json?t=${Date.now()}`)).json(); } catch { c = {}; } }
    cfg = { ...structuredClone(DEFAULTS), ...c, notes: { ...DEFAULTS.notes, ...(c.notes || {}) } };
    savedJson = JSON.stringify(cfg);
    fillForm();
  }

  function fillForm() {
    $$("[data-cfg]").forEach((el) => {
      const v = get(el.dataset.cfg);
      if (el.type === "radio") el.checked = el.value === (v || "offline");
      else el.value = v ?? "";
    });
    renderPoints();
    renderSchedule();
    updateStatus();
    updateYt();
    markDirty();
  }

  $$("[data-cfg]").forEach((el) => {
    el.addEventListener(el.type === "radio" ? "change" : "input", () => {
      set(el.dataset.cfg, el.type === "radio" ? el.value : el.value);
      if (el.dataset.cfg === "youtube") updateYt();
      if (el.dataset.cfg === "status") updateStatus();
      markDirty();
    });
  });

  function updateStatus() {
    const live = cfg.status === "live";
    const pill = $("[data-adm-status]");
    pill.textContent = live ? "Live" : "Off air";
    pill.classList.toggle("is-live", live);
  }

  function updateYt() {
    const id = youtubeId(cfg.youtube);
    $("[data-adm-yt]").hidden = !id;
    $("[data-adm-yt-bad]").hidden = Boolean(id) || !String(cfg.youtube || "").trim();
    if (id) {
      $("[data-adm-yt-thumb]").src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      $("[data-adm-yt-id]").textContent = id;
      $("[data-adm-yt-open]").href = `https://www.youtube.com/watch?v=${id}`;
    }
  }

  const saveBar = $("[data-adm-save]");
  const publishBtn = $("[data-adm-publish]");
  const dirty = () => JSON.stringify(cfg) !== savedJson;
  function markDirty() {
    const d = dirty();
    saveBar.classList.toggle("is-dirty", d);
    publishBtn.disabled = !d;
    $("[data-adm-save-text]").textContent = d ? "You have unpublished changes." : "All changes published.";
  }
  window.addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });

  publishBtn.addEventListener("click", async () => {
    if (cfg.status === "live" && !youtubeId(cfg.youtube)) {
      toast("Add a valid YouTube link before going live.", true);
      go("live");
      return;
    }
    const out = structuredClone(cfg);
    out.notes.points = (out.notes.points || []).map((p) => p.trim()).filter(Boolean);
    out.recurring = (out.recurring || []).filter((r) => r.name && r.time);
    out.events = (out.events || []).filter((e) => e.name && e.start);
    publishBtn.disabled = true;
    try {
      await api("/api/live", { method: "PUT", body: JSON.stringify(out) });
      cfg = out;
      savedJson = JSON.stringify(cfg);
      fillForm();
      toast(cfg.status === "live" ? "Published. The website is now LIVE." : "Published.");
    } catch (ex) {
      toast(ex.message, true);
      markDirty();
    }
  });

  /* ---------------- Notes ---------------- */
  const pointsEl = $("[data-adm-points]");
  function renderPoints() {
    const pts = cfg.notes.points || (cfg.notes.points = []);
    pointsEl.innerHTML = pts.map((p, i) => `
      <li>
        <textarea rows="1" data-i="${i}" aria-label="Point ${i + 1}">${esc(p)}</textarea>
        <button class="adm-icon" type="button" data-move="-1" data-i="${i}" aria-label="Move up" ${i === 0 ? "disabled" : ""}>${ICON.up}</button>
        <button class="adm-icon" type="button" data-move="1" data-i="${i}" aria-label="Move down" ${i === pts.length - 1 ? "disabled" : ""}>${ICON.down}</button>
        <button class="adm-icon adm-icon--danger" type="button" data-del="${i}" aria-label="Delete point">${ICON.del}</button>
      </li>`).join("") || '<li class="adm-hint" style="background:none;padding:0">No points yet.</li>';
  }
  pointsEl.addEventListener("input", (e) => {
    if (e.target.matches("textarea")) { cfg.notes.points[e.target.dataset.i] = e.target.value; markDirty(); }
  });
  pointsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const pts = cfg.notes.points;
    const i = Number(b.dataset.i ?? b.dataset.del);
    if (b.dataset.del !== undefined) pts.splice(i, 1);
    else { const j = i + Number(b.dataset.move); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    renderPoints(); markDirty();
  });
  $("[data-adm-point-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = e.target.point.value.trim();
    if (!v) return;
    cfg.notes.points.push(v);
    e.target.reset();
    renderPoints(); markDirty();
  });
  $("[data-adm-clear-notes]").addEventListener("click", () => {
    if (!confirm("Clear the message title, scripture and all key points?")) return;
    cfg.notes = { ...cfg.notes, title: "", scripture: "", points: [] };
    fillForm();
  });

  /* ---------------- Schedule ---------------- */
  const recEl = $("[data-adm-recurring]");
  const evEl = $("[data-adm-events]");
  const toLocalInput = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toISOString().slice(0, 16); };

  function renderSchedule() {
    recEl.innerHTML = (cfg.recurring || []).map((r, i) => {
      const daily = r.days === "daily";
      const days = daily ? DAYS.map((d) => d[0]) : r.days || [];
      return `<div class="adm-row" data-i="${i}">
        <input type="text" data-k="name" value="${esc(r.name)}" placeholder="Name, e.g. Online Service" aria-label="Name">
        <div class="adm-days" aria-label="Days">${DAYS.map(([k, l]) => `<label title="${k}"><input type="checkbox" data-day="${k}" ${days.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</div>
        <input type="time" data-k="time" value="${esc(r.time)}" aria-label="Time (GMT)">
        <input type="text" data-k="where" value="${esc(r.where || "")}" placeholder="Where (optional)" aria-label="Where">
        <button class="adm-icon adm-icon--danger" type="button" data-del aria-label="Remove">${ICON.del}</button>
      </div>`;
    }).join("") || '<p class="adm-hint">No regular times.</p>';
    evEl.innerHTML = (cfg.events || []).map((ev, i) => `<div class="adm-row adm-row--event" data-i="${i}">
        <input type="text" data-k="name" value="${esc(ev.name)}" placeholder="Event name" aria-label="Event name">
        <input type="datetime-local" data-k="start" value="${toLocalInput(ev.start)}" aria-label="Date and time (GMT)">
        <input type="text" data-k="where" value="${esc(ev.where || "")}" placeholder="Where (optional)" aria-label="Where">
        <button class="adm-icon adm-icon--danger" type="button" data-del aria-label="Remove">${ICON.del}</button>
      </div>`).join("") || '<p class="adm-hint">No special events.</p>';
  }

  recEl.addEventListener("input", (e) => {
    const row = e.target.closest(".adm-row"); if (!row) return;
    const r = cfg.recurring[row.dataset.i];
    if (e.target.dataset.k) r[e.target.dataset.k] = e.target.value;
    if (e.target.dataset.day) {
      const days = $$("[data-day]", row).filter((c) => c.checked).map((c) => c.dataset.day);
      r.days = days.length === 7 ? "daily" : days;
    }
    markDirty();
  });
  evEl.addEventListener("input", (e) => {
    const row = e.target.closest(".adm-row"); if (!row || !e.target.dataset.k) return;
    const ev = cfg.events[row.dataset.i];
    ev[e.target.dataset.k] = e.target.dataset.k === "start" ? (e.target.value ? `${e.target.value}:00Z` : "") : e.target.value;
    markDirty();
  });
  [recEl, evEl].forEach((box) => box.addEventListener("click", (e) => {
    if (!e.target.closest("[data-del]")) return;
    const list = box === recEl ? cfg.recurring : cfg.events;
    list.splice(e.target.closest(".adm-row").dataset.i, 1);
    renderSchedule(); markDirty();
  }));
  $("[data-adm-add-recurring]").addEventListener("click", () => {
    (cfg.recurring ||= []).push({ name: "", days: ["sun"], time: "10:00", where: "" });
    renderSchedule(); markDirty();
    $$("input[data-k=name]", recEl).pop().focus();
  });
  $("[data-adm-add-event]").addEventListener("click", () => {
    (cfg.events ||= []).push({ name: "", start: "", where: "" });
    renderSchedule(); markDirty();
    $$("input[data-k=name]", evEl).pop().focus();
  });

  /* ---------------- Chat ---------------- */
  const chatList = $("[data-adm-chat-list]");
  const savedCfg = () => JSON.parse(savedJson || "{}");
  const chatRoom = () => { const c = savedCfg(); const id = youtubeId(c.youtube); return c.status === "live" && id ? id : "lobby"; };
  let chatTimer;
  const fmt = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  async function pollChat() {
    clearTimeout(chatTimer);
    if (section !== "chat") return;
    const room = chatRoom();
    $("[data-adm-room]").textContent = room === "lobby" ? "Off air chat (lobby)" : `Chat for video ${room}`;
    try {
      const d = await api(`/api/live/chat?room=${encodeURIComponent(room)}&t=${Date.now()}`);
      const near = chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 80;
      const gone = new Set(d.deleted || []);
      const msgs = (d.messages || []).filter((m) => !gone.has(m.id));
      chatList.innerHTML = msgs.map((m) => `<li>
          <span class="adm-chat__av ${m.host ? "is-host" : ""}">${esc((m.name || "?").charAt(0).toUpperCase())}</span>
          <div class="adm-chat__body"><strong>${esc(m.name)}</strong>${m.host ? '<span class="adm-tag">Host</span> ' : ""}<time>${fmt(m.t)}</time>
            <p>${m.type === "join" ? "<em>joined</em>" : esc(m.text)}</p></div>
          <button class="adm-icon adm-icon--danger" type="button" data-del-msg="${esc(m.id)}" aria-label="Delete message">${ICON.del}</button>
        </li>`).join("") || '<li class="adm-chat__empty">No messages yet.</li>';
      if (near) chatList.scrollTop = chatList.scrollHeight;
    } catch (ex) {
      chatList.innerHTML = `<li class="adm-chat__empty">${esc(ex.message)}</li>`;
    }
    chatTimer = setTimeout(pollChat, 3000);
  }
  chatList.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del-msg]");
    if (!b) return;
    try {
      await api(`/api/live/chat?room=${encodeURIComponent(chatRoom())}&id=${encodeURIComponent(b.dataset.delMsg)}`, { method: "DELETE" });
      b.closest("li").remove();
      toast("Message deleted.");
    } catch (ex) { toast(ex.message, true); }
  });
  $("[data-adm-chat-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = e.target.text.value.trim();
    if (!text) return;
    try {
      await api("/api/live/chat", { method: "POST", body: JSON.stringify({ room: chatRoom(), text }) });
      e.target.reset();
      pollChat();
    } catch (ex) { toast(ex.message, true); }
  });

  /* ---------------- Inbox ---------------- */
  let items = [];
  let filter = "all";
  const lastSeen = () => Number(localStorage.getItem("kac_admin_seen") || 0);

  async function loadInbox(quiet) {
    try {
      items = (await api("/api/admin/submissions")).items || [];
    } catch (ex) { if (!quiet) toast(ex.message, true); return; }
    const unseen = items.filter((x) => x.t > lastSeen()).length;
    const badge = $("[data-adm-inbox-count]");
    badge.textContent = unseen; badge.hidden = !unseen;
    if (section === "inbox") {
      renderInbox();
      localStorage.setItem("kac_admin_seen", String(Date.now()));
      badge.hidden = true;
    }
  }

  function renderInbox() {
    const counts = items.reduce((a, x) => ((a[x.form] = (a[x.form] || 0) + 1), a), {});
    const forms = Object.keys(FORMS).filter((f) => counts[f]);
    $("[data-adm-filters]").innerHTML = [["all", `All (${items.length})`], ...forms.map((f) => [f, `${FORMS[f]} (${counts[f]})`])]
      .map(([k, l]) => `<button type="button" data-filter="${k}" class="${k === filter ? "is-active" : ""}">${esc(l)}</button>`).join("");
    const shown = items.filter((x) => filter === "all" || x.form === filter);
    const seen = lastSeen();
    $("[data-adm-inbox]").innerHTML = shown.map((x) => {
      const f = x.fields || {};
      const who = f.Name || f["First Name"] || f.Email || "Someone";
      const main = f.Request || f.Testimony || f.Message || f["What It Is For"] || Object.values(f).find((v) => String(v).length > 20) || "";
      const anon = f.Anonymous === "Yes";
      return `<details class="adm-item">
        <summary>
          <span class="adm-tag adm-tag--${esc(x.form)}">${esc(FORMS[x.form] || x.form)}</span>
          <span class="adm-item__who">${esc(anon ? "Anonymous" : who)}${x.t > seen ? ' <span class="adm-badge">New</span>' : ""}</span>
          <span class="adm-item__preview">${esc(main)}</span>
          <time class="adm-item__time">${fmt(x.t)}</time>
        </summary>
        <div class="adm-item__body">
          <dl>${Object.entries(f).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}<dt>Page</dt><dd>${esc(x.page || "")}</dd></dl>
          <div class="adm-item__actions">${f.Email ? `<a class="adm-link" href="mailto:${esc(f.Email)}">Reply by email</a>` : ""}<button class="adm-link" type="button" data-del-item="${esc(x.id)}">Delete</button></div>
        </div>
      </details>`;
    }).join("") || '<p class="adm-empty">Nothing here yet. Prayer requests, testimonies and form messages from the website will appear here.</p>';
  }
  $("[data-adm-filters]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filter]"); if (!b) return;
    filter = b.dataset.filter; renderInbox();
  });
  $("[data-adm-inbox]").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del-item]"); if (!b) return;
    if (!confirm("Delete this submission? This cannot be undone.")) return;
    try {
      await api(`/api/admin/submissions?id=${encodeURIComponent(b.dataset.delItem)}`, { method: "DELETE" });
      items = items.filter((x) => x.id !== b.dataset.delItem);
      renderInbox(); toast("Deleted.");
    } catch (ex) { toast(ex.message, true); }
  });
  $("[data-adm-inbox-refresh]").addEventListener("click", () => loadInbox());
  $("[data-adm-inbox-export]").addEventListener("click", () => {
    const shown = items.filter((x) => filter === "all" || x.form === filter);
    const keys = [...new Set(shown.flatMap((x) => Object.keys(x.fields || {})))];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Date", "Form", "Page", ...keys].map(cell).join(",")]
      .concat(shown.map((x) => [new Date(x.t).toISOString(), FORMS[x.form] || x.form, x.page, ...keys.map((k) => (x.fields || {})[k])].map(cell).join(",")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.join("\n")], { type: "text/csv" }));
    a.download = `kac-inbox-${filter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  });

  /* ---------------- Start ---------------- */
  async function start() {
    let s;
    try { s = await api("/api/admin/session"); } catch { s = null; }
    if (!s) { showLogin(); $("[data-adm-login-error]").textContent = "The admin needs the website backend (Vercel)."; $("[data-adm-login-error]").hidden = false; return; }
    if (!s.admin) {
      showLogin();
      if (!s.configured) { $("[data-adm-login-error]").textContent = "ADMIN_TOKEN is not set in Vercel yet."; $("[data-adm-login-error]").hidden = false; }
      return;
    }
    loginEl.hidden = true; appEl.hidden = false;
    $("[data-adm-storage-warn]").hidden = s.storage;
    await loadConfig();
    go((location.hash.slice(1) && $(`[data-adm-sec="${location.hash.slice(1)}"]`)) ? location.hash.slice(1) : "live");
    loadInbox(true);
    setInterval(() => loadInbox(true), 60000);
  }
  start();
})();
