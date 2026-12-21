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
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
    location.reload();
  });

  /* ---------------- Sections ---------------- */
  let section = "live";
  function go(name, fromHistory) {
    const changed = section !== name;
    section = name;
    $$("[data-adm-nav]").forEach((b) => b.classList.toggle("is-active", b.dataset.admNav === name));
    $$("[data-adm-sec]").forEach((s) => { s.hidden = s.dataset.admSec !== name; });
    if (!fromHistory) {
      if (changed && location.hash.slice(1) !== name && location.hash) history.pushState(null, "", `#${name}`);
      else history.replaceState(null, "", `#${name}`);
    }
    if (name === "chat" || name === "live") pollChat();
    if (name === "inbox") loadInbox();
    document.dispatchEvent(new CustomEvent("adm:section", { detail: name }));
    window.scrollTo(0, 0);
  }
  $$("[data-adm-nav]").forEach((b) => b.addEventListener("click", () => go(b.dataset.admNav)));
  /* Browser Back and Forward move between admin sections. */
  window.addEventListener("popstate", () => {
    const name = location.hash.slice(1);
    if (name && $(`[data-adm-sec="${name}"]`)) go(name, true);
  });
  $$("[data-adm-goto]").forEach((b) => b.addEventListener("click", () => go(b.dataset.admGoto)));

  /* Side lists jump to each block in the middle column; Enter sends a chat message. */
  $$("[data-jump]").forEach((b) => b.addEventListener("click", () => {
    const el = document.getElementById(b.dataset.jump);
    const box = b.closest(".adm-mail").querySelector("[data-scroll]");
    if (el && box && box.contains(el) && window.innerWidth > 1100) box.scrollTo({ top: el.offsetTop - box.offsetTop - 8, behavior: "smooth" });
    else if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    $$("[data-jump]", b.parentElement).forEach((i) => i.classList.toggle("is-active", i === b));
  }));
  $$("[data-adm-chat-form] textarea").forEach((t) => t.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); t.form.requestSubmit(); }
  }));

  /* ---------------- Live settings ---------------- */
  let cfg = {};
  let savedJson = "";
  const DEFAULTS = { status: "offline", source: "youtube", youtube: "", facebook: "", camera: "", zoom: "", forceaudio: "", endsAt: "", offImage: "", offLabel: "", offBadge: "", replayText: "", meta: "", title: "", location: "", eyebrow: "", headline: "", replay: "", notes: { title: "", speaker: "", scripture: "", points: [] }, recurring: [], events: [] };

  const get = (path) => path.split(".").reduce((o, k) => (o ? o[k] : undefined), cfg);
  const set = (path, v) => { const ks = path.split("."); const last = ks.pop(); ks.reduce((o, k) => (o[k] ||= {}), cfg)[last] = v; };

  const youtubeId = (l) => KACStream.youtubeId(l);
  const streamOf = (c) => KACStream.resolve(c);
  let previewTry = false, previewKey = "";

  async function loadConfig() {
    let c = null;
    try { c = (await api("/api/live")).config; } catch { /* fall back */ }
    if (!c) { try { c = await (await fetch(`content/live.json?t=${Date.now()}`)).json(); } catch { c = {}; } }
    cfg = { ...structuredClone(DEFAULTS), ...c, notes: { ...DEFAULTS.notes, ...(c.notes || {}) } };
    savedJson = JSON.stringify(cfg);
    fillForm();
    navLive();
    checkEnded();
  }
  /* Past "Live ends at" + 3 minutes: the website already shows off air, so switch the admin to Off Air too. */
  function checkEnded() {
    if (cfg.status !== "live" || !KACStream.ended(savedCfg())) return;
    cfg.status = "offline";
    fillForm();
    publish(true);
  }
  setInterval(checkEnded, 30000);
  function navLive() {
    const c = savedCfg();
    const live = KACStream.isLive(c);
    $("[data-adm-nav-live]").hidden = !live;
    $$("[data-adm-end-live]").forEach((b) => { b.hidden = !live; });
  }

  /* End Live: switch the published settings to Off air straight away (other unsaved edits stay unsaved). */
  $$("[data-adm-end-live]").forEach((btn) => btn.addEventListener("click", async () => {
    if (!confirm("End the live stream on the website now? Viewers will see the off air screen within about 45 seconds.")) return;
    const out = { ...savedCfg(), status: "offline" };
    $$("[data-adm-end-live]").forEach((b) => { b.disabled = true; });
    try {
      await api("/api/live", { method: "PUT", body: JSON.stringify(out) });
      const wasDirty = dirty();
      savedJson = JSON.stringify(out);
      if (wasDirty) cfg.status = "offline"; else cfg = structuredClone(out);
      fillForm();
      navLive();
      toast("Live ended. The website is now off air.");
    } catch (ex) { toast(ex.message, true); }
    $$("[data-adm-end-live]").forEach((b) => { b.disabled = false; });
  }));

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
    updatePreviews();
    markDirty();
  }

  $$("[data-cfg]").forEach((el) => {
    el.addEventListener(el.type === "radio" ? "change" : "input", () => {
      set(el.dataset.cfg, el.type === "radio" ? el.value : el.value);
      if (["source", "youtube", "facebook", "camera", "zoom", "forceaudio"].includes(el.dataset.cfg)) updateYt();
      if (el.dataset.cfg === "status") updateStatus();
      updatePreviews();
      if (el.dataset.cfg === "status") publish(true); else markDirty();
    });
  });

  function updateStatus() {
    const live = cfg.status === "live";
    const pill = $("[data-adm-status]");
    pill.textContent = live ? "Live" : "Off air";
    pill.classList.toggle("is-live", live);
  }

  const SRC_NOTES = {
    youtube: "In YouTube Studio, open your stream and copy its share link.",
    facebook: "Open the live video on Facebook, click Share, then Copy link. The video must be public so everyone can watch it on the website.",
    camera: "The playback link from your camera or streaming encoder, usually ending in .m3u8 (HLS) or .mp4. It plays inside the website.",
    zoom: "Zoom can’t play inside the website. Viewers see a Join on Zoom button that opens your meeting or webinar. The live chat still works on the website.",
    forceaudio: "Plays inside the website: Audio Live, Video Live, YouTube, Facebook, Twitch and Owncast. Paste one of these. Live link: on the ForceAudio live screen press Website link (computer) or </> (phone). Radio link: Website link on the radio console; it never changes. Player code: Admin panel, Share your page, Live player for your website; it plays every live you start, and your radio in between.",
  };
  function updateYt() {
    const src = KACStream.SOURCES[cfg.source] ? cfg.source : "youtube";
    $$("[data-src-field]").forEach((f) => { f.hidden = f.dataset.srcField !== src; });
    $("[data-src-note]").textContent = SRC_NOTES[src];
    const link = String(cfg[src] || "").trim();
    const chk = KACStream.check(src, link);
    const bad = $("[data-adm-yt-bad]");
    bad.textContent = chk.error || ""; bad.hidden = chk.ok || !link;
    const id = src === "youtube" && chk.ok ? youtubeId(link) : "";
    $("[data-adm-yt]").hidden = !id;
    if (id) {
      $("[data-adm-yt-thumb]").src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
      $("[data-adm-yt-id]").textContent = id;
      $("[data-adm-yt-open]").href = `https://www.youtube.com/watch?v=${id}`;
    }
    $("[data-src-ok]").hidden = !(chk.ok && src !== "youtube");
    if (chk.ok && src !== "youtube") $("[data-src-open]").href = (KACStream.resolve({ source: src, [src]: link }) || {}).url || link;
  }

  /* Live previews: what viewers see, notes tab, coming up */
  function updatePreviews() {
    const st = streamOf(cfg);
    const live = cfg.status === "live";
    const box = $("[data-adm-preview]");
    box.classList.toggle("is-live", live);
    box.classList.toggle("is-off", !live);
    $("[data-adm-preview-img]").src = live && st && st.thumb ? st.thumb : (!live && cfg.offImage) || "assets/img/pages/attend-online/stage.jpg";
    // Streams without a thumbnail (ForceAudio, Facebook, camera, Zoom) show their real player: always when Live, or on request while Off Air.
    if (!st) previewTry = false;
    const showPlayer = Boolean(st && !st.thumb && (live || previewTry));
    setPreviewPlayer(showPlayer ? st : null);
    box.classList.toggle("has-player", showPlayer);
    const tryBtn = $("[data-adm-preview-try]");
    tryBtn.hidden = !st || live || Boolean(st.thumb);
    tryBtn.textContent = previewTry ? "Hide preview" : "Preview stream";
    $("[data-adm-preview-badge]").textContent = live ? (st ? `Live · ${st.name}` : "Live") : showPlayer ? "Preview · not live yet" : cfg.offBadge || "Off Air";
    $("[data-adm-offimg-thumb]").src = cfg.offImage || "assets/img/pages/attend-online/stage.jpg";
    $("[data-adm-offimg-note]").textContent = cfg.offImage ? "Using your uploaded picture." : "Using the default stage picture.";
    $("[data-adm-offimg-reset]").hidden = !cfg.offImage;
    $("[data-adm-preview-off]").hidden = live;
    $("[data-adm-preview-eyebrow]").textContent = cfg.eyebrow || "Prophetic Worship";
    $("[data-adm-preview-headline]").textContent = cfg.headline || "Carrying Heaven’s Presence.";
    $("[data-adm-preview-title]").textContent = [cfg.title || "Sunday Service", cfg.location].filter(Boolean).join(" · ");
    const n = cfg.notes || {};
    const pts = (n.points || []).map((x) => x.trim()).filter(Boolean);
    $("[data-adm-notes-preview]").innerHTML = (n.title || pts.length)
      ? `<h3>${esc(n.title || "Today’s Message")}</h3><p class="adm-notes-prev__meta">${esc([n.speaker, n.scripture].filter(Boolean).join(" · "))}</p>
         ${pts.length ? `<ol>${pts.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : '<p class="adm-notes-prev__empty" style="margin-top:18px">Key points will appear here.</p>'}`
      : '<p class="adm-notes-prev__empty">No notes yet. Viewers see “Notes will appear here during the service”.</p>';
    renderUpcoming();
  }

  function setPreviewPlayer(st) {
    const el = $("[data-adm-preview-player]");
    const key = st ? `${st.source}:${st.src || st.url}` : "";
    el.hidden = !st;
    if (key === previewKey) return;
    previewKey = key;
    el.innerHTML = st ? KACStream.html(st) : "";
    if (st) KACStream.mount(el);
  }
  $("[data-adm-preview-try]").addEventListener("click", () => { previewTry = !previewTry; updatePreviews(); });

  function renderUpcoming() {
    const now = new Date();
    const out = [];
    (cfg.recurring || []).forEach((r) => {
      if (!r.name || !r.time) return;
      const [h, m] = String(r.time).split(":").map(Number);
      for (let i = 0; i < 8; i++) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i, h, m));
        const day = DAYS[d.getUTCDay()][0];
        if ((r.days === "daily" || (Array.isArray(r.days) && r.days.includes(day))) && d > now) out.push({ name: r.name, where: r.where, start: d });
      }
    });
    (cfg.events || []).forEach((e) => { const d = new Date(e.start); if (e.name && !isNaN(d) && d > now) out.push({ name: e.name, where: e.where, start: d, special: true }); });
    out.sort((a, b) => a.start - b.start);
    const opt = { timeZone: "UTC" };
    $("[data-adm-upcoming]").innerHTML = out.slice(0, 7).map((x) => `<li>
        <span class="adm-chip"><b>${x.start.toLocaleDateString("en-GB", { ...opt, month: "short" })}</b><strong>${x.start.getUTCDate()}</strong></span>
        <div><p>${esc(x.name)}${x.special ? ' <span class="adm-tag" style="display:inline;margin-left:4px">Special</span>' : ""}</p>
        <span>${x.start.toLocaleDateString("en-GB", { ...opt, weekday: "long" })}, ${x.start.toLocaleTimeString("en-GB", { ...opt, hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase()} GMT${x.where ? ` · ${esc(x.where)}` : ""}</span></div>
      </li>`).join("") || '<li class="adm-hint">Nothing scheduled. The live boxes will show “No Live Event”.</li>';
  }

  /* No Save button: edits save by themselves a moment after you stop typing; Go Live and Off Air save at once. */
  const dirty = () => JSON.stringify(cfg) !== savedJson;
  let publishing = false, again = false, saveTimer = 0;
  function saveNote(text, error) {
    $$("[data-adm-autosave]").forEach((n) => { n.textContent = text; n.classList.toggle("is-error", Boolean(error)); });
  }
  function markDirty() {
    if (!dirty()) return;
    saveNote("Saving…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => publish(false), 1200);
  }
  window.addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });

  async function publish(statusChange) {
    clearTimeout(saveTimer);
    if (publishing) { again = true; return; }
    if (statusChange && cfg.status === "live" && KACStream.ended(cfg)) { cfg.endsAt = ""; fillForm(); }
    if (cfg.status === "live" && !streamOf(cfg)) {
      const msg = `Add a valid ${KACStream.SOURCES[cfg.source || "youtube"].name} link before going live.`;
      if (statusChange) { cfg.status = "offline"; fillForm(); toast(msg, true); go("live"); }
      saveNote(statusChange ? "" : msg, !statusChange);
      return;
    }
    if (!dirty()) { saveNote("All changes saved"); return; }
    const snap = JSON.stringify(cfg);
    const out = JSON.parse(snap);
    out.notes.points = (out.notes.points || []).map((p) => p.trim()).filter(Boolean);
    out.recurring = (out.recurring || []).filter((r) => r.name && r.time);
    out.events = (out.events || []).filter((e) => e.name && e.start);
    publishing = true;
    saveNote("Saving…");
    try {
      await api("/api/live", { method: "PUT", body: JSON.stringify(out) });
      savedJson = snap;
      navLive();
      saveNote("All changes saved");
      if (statusChange) toast(out.status === "live" ? "You are live. The website shows the stream within about a minute." : "The website is now off air.");
    } catch (ex) {
      saveNote("Not saved. Check your connection.", true);
      toast(ex.message, true);
    }
    publishing = false;
    if (again) { again = false; if (dirty()) publish(false); }
  }

  /* Off air background picture: shrink it in the browser, store it, then save its link with the settings. */
  const offFile = $("[data-adm-offimg-file]");
  $("[data-adm-offimg-pick]").addEventListener("click", () => offFile.click());
  $("[data-adm-offimg-reset]").addEventListener("click", () => { cfg.offImage = ""; updatePreviews(); markDirty(); });
  offFile.addEventListener("change", async () => {
    const file = offFile.files[0]; offFile.value = "";
    if (!file) return;
    const btn = $("[data-adm-offimg-pick]");
    btn.disabled = true; btn.textContent = "Uploading…";
    try {
      const data = await shrinkImage(file, 1920, 0.82);
      const { url } = await api("/api/live?img=1", { method: "PUT", body: JSON.stringify({ data }) });
      cfg.offImage = url;
      updatePreviews(); markDirty();
      toast("Picture uploaded. Press Save & Publish to use it.");
    } catch (ex) { toast(ex.message || "That picture could not be uploaded.", true); }
    btn.disabled = false; btn.textContent = "Upload Picture";
  });
  function shrinkImage(file, max, q) {
    return new Promise((ok, fail) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        let out = c.toDataURL("image/jpeg", q);
        if (out.length > 880000) out = c.toDataURL("image/jpeg", 0.6);
        ok(out);
      };
      img.onerror = () => fail(new Error("That file is not a picture we can use."));
      img.src = URL.createObjectURL(file);
    });
  }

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
      </li>`).join("") || '<li class="adm-hint adm-points__empty" style="background:none;padding:0">No points yet.</li>';
    const pc = $("[data-adm-points-count]"); if (pc) pc.textContent = pts.length || "";
  }
  pointsEl.addEventListener("input", (e) => {
    if (e.target.matches("textarea")) { cfg.notes.points[e.target.dataset.i] = e.target.value; updatePreviews(); markDirty(); }
  });
  pointsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const pts = cfg.notes.points;
    const i = Number(b.dataset.i ?? b.dataset.del);
    if (b.dataset.del !== undefined) pts.splice(i, 1);
    else { const j = i + Number(b.dataset.move); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    renderPoints(); updatePreviews(); markDirty();
  });
  $("[data-adm-point-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = e.target.point.value.trim();
    if (!v) return;
    cfg.notes.points.push(v);
    e.target.reset();
    renderPoints(); updatePreviews(); markDirty();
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
    renderUpcoming();
    markDirty();
  });
  evEl.addEventListener("input", (e) => {
    const row = e.target.closest(".adm-row"); if (!row || !e.target.dataset.k) return;
    const ev = cfg.events[row.dataset.i];
    ev[e.target.dataset.k] = e.target.dataset.k === "start" ? (e.target.value ? `${e.target.value}:00Z` : "") : e.target.value;
    renderUpcoming();
    markDirty();
  });
  [recEl, evEl].forEach((box) => box.addEventListener("click", (e) => {
    if (!e.target.closest("[data-del]")) return;
    const list = box === recEl ? cfg.recurring : cfg.events;
    list.splice(e.target.closest(".adm-row").dataset.i, 1);
    renderSchedule(); updatePreviews(); markDirty();
  }));
  $("[data-adm-add-recurring]").addEventListener("click", () => {
    (cfg.recurring ||= []).push({ name: "", days: ["sun"], time: "10:00", where: "" });
    renderSchedule(); updatePreviews(); markDirty();
    $$("input[data-k=name]", recEl).pop().focus();
  });
  $("[data-adm-add-event]").addEventListener("click", () => {
    (cfg.events ||= []).push({ name: "", start: "", where: "" });
    renderSchedule(); updatePreviews(); markDirty();
    $$("input[data-k=name]", evEl).pop().focus();
  });

  /* ---------------- Chat (full page + mini panel on Live Service) ---------------- */
  const chatLists = $$("[data-adm-chat-list]");
  const savedCfg = () => JSON.parse(savedJson || "{}");
  const chatRoom = () => { const c = savedCfg(); const st = streamOf(c); return c.status === "live" && st ? st.room : "lobby"; };
  let chatTimer;
  const fmt = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  async function pollChat() {
    clearTimeout(chatTimer);
    if (section !== "chat" && section !== "live") return;
    const room = chatRoom();
    const roomEl = $("[data-adm-room]");
    roomEl.textContent = room === "lobby" ? "Lobby chat · off air" : "Chat for the live stream";
    roomEl.title = room === "lobby"
      ? "You are off air, so this is the lobby chat. When you go live, each stream gets its own fresh chat."
      : `Showing the chat for the stream that is live now (video ${room}).`;
    let html;
    try {
      const d = await api(`/api/live/chat?room=${encodeURIComponent(room)}&t=${Date.now()}`);
      const gone = new Set(d.deleted || []);
      const msgs = (d.messages || []).filter((m) => !gone.has(m.id));
      html = msgs.map((m) => `<li>
          <span class="adm-chat__av ${m.host ? "is-host" : ""}">${esc((m.name || "?").charAt(0).toUpperCase())}</span>
          <div class="adm-chat__body"><strong>${esc(m.name)}</strong>${m.host ? '<span class="adm-tag">Host</span> ' : ""}<time>${fmt(m.t)}</time>
            <p>${m.type === "join" ? "<em>joined</em>" : esc(m.text)}</p></div>
          <button class="adm-icon adm-icon--danger" type="button" data-del-msg="${esc(m.id)}" aria-label="Delete message">${ICON.del}</button>
        </li>`).join("") || '<li class="adm-chat__empty">No messages yet.</li>';
    } catch (ex) {
      html = `<li class="adm-chat__empty">${esc(ex.message)}</li>`;
    }
    chatLists.forEach((list) => {
      const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      list.innerHTML = html;
      if (near) list.scrollTop = list.scrollHeight;
    });
    chatTimer = setTimeout(pollChat, 3000);
  }
  chatLists.forEach((list) => list.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-del-msg]");
    if (!b) return;
    try {
      await api(`/api/live/chat?room=${encodeURIComponent(chatRoom())}&id=${encodeURIComponent(b.dataset.delMsg)}`, { method: "DELETE" });
      $$(`[data-del-msg="${CSS.escape(b.dataset.delMsg)}"]`).forEach((x) => x.closest("li").remove());
      toast("Message deleted.");
    } catch (ex) { toast(ex.message, true); }
  }));
  async function sendHost(text) {
    await api("/api/live/chat", { method: "POST", body: JSON.stringify({ room: chatRoom(), text }) });
    pollChat();
  }
  $$("[data-adm-chat-form]").forEach((form) => form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = form.text.value.trim();
    if (!text) return;
    try { await sendHost(text); form.reset(); } catch (ex) { toast(ex.message, true); }
  }));
  $("[data-adm-quick]").addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    b.disabled = true;
    try { await sendHost(b.textContent.trim()); toast("Sent to the chat."); } catch (ex) { toast(ex.message, true); }
    b.disabled = false;
  });

  /* ---------------- Inbox ---------------- */
  let items = [];
  let filter = "all";
  let readFilter = "all";
  let query = "";
  let current = "";
  /* Read state lives in this browser: messages from before the first visit count as read. */
  const baseline = () => Number(localStorage.getItem("kac_admin_seen") || 0);
  if (!localStorage.getItem("kac_admin_seen")) localStorage.setItem("kac_admin_seen", String(Date.now()));
  const readMap = () => { try { return JSON.parse(localStorage.getItem("kac_admin_read") || "{}"); } catch { return {}; } };
  const setRead = (id, v) => {
    const m = readMap(); m[id] = v ? 1 : 0;
    const ids = Object.keys(m); if (ids.length > 3000) ids.slice(0, ids.length - 3000).forEach((k) => delete m[k]);
    localStorage.setItem("kac_admin_read", JSON.stringify(m));
  };
  const isUnread = (x) => { const m = readMap(); return x.id in m ? m[x.id] === 0 : x.t > baseline(); };

  const SVG = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const FICON = {
    all: SVG('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>'),
    "prayer-request": SVG('<path d="M12 21s-7-4.4-9.3-9A5 5 0 0 1 12 6.1 5 5 0 0 1 21.3 12c-2.3 4.6-9.3 9-9.3 9z"/>'),
    testimony: SVG('<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>'),
    "contact-message": SVG('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    "im-new": SVG('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>'),
    serve: SVG('<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0"/>'),
    "school-enroll": SVG('<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>'),
    newsletter: SVG('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    "momo-gift": SVG('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8S10.5 3 7.5 4.5 9 8 12 8zm0 0s1.5-5 4.5-3.5S15 8 12 8z"/>'),
  };
  const TICON = {
    unread: SVG('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    trash: SVG('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    reply: SVG('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v4"/>'),
    wa: SVG('<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-.8.8a4 4 0 0 1-2-2l.8-.8-1-2z"/>'),
    page: SVG('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
  };
  const PRIMARY = ["all", "prayer-request", "testimony", "contact-message"];

  async function loadInbox(quiet) {
    try {
      items = (await api("/api/admin/submissions")).items || [];
    } catch (ex) { if (!quiet) toast(ex.message, true); return; }
    updateBadge();
    if (section === "inbox") renderInbox();
  }
  function updateBadge() {
    const n = items.filter(isUnread).length;
    const badge = $("[data-adm-inbox-count]");
    badge.textContent = n; badge.hidden = !n;
  }

  const whoOf = (x) => { const f = x.fields || {}; return f.Anonymous === "Yes" ? "Anonymous" : (f.Name || [f["First Name"], f["Last Name"]].filter(Boolean).join(" ") || f["Full Name"] || f.Email || "Someone"); };
  const mainOf = (x) => { const f = x.fields || {}; return f.Request || f.Testimony || f.Message || f["What It Is For"] || Object.values(f).find((v) => String(v).length > 20) || ""; };
  const subjectOf = (x) => { const f = x.fields || {}; return f.Subject || f.Category || f.Course || f.Team || FORMS[x.form] || x.form; };
  const emailOf = (x) => (x.fields || {}).Email || "";
  const phoneOf = (x) => { const f = x.fields || {}; return String(f.Phone || f["Phone / WhatsApp"] || f.WhatsApp || ""); };
  const pageName = (p) => String(p || "").replace(/^\/+/, "").replace(/\.html.*$/, "").replace(/-/g, " ") || "website";
  const initials = (n) => n === "Anonymous" || n === "Someone" ? "?" : n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  function ago(t) {
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return "just now";
    const m = s / 60, h = m / 60, d = h / 24;
    if (m < 60) return `${Math.floor(m)} min ago`;
    if (h < 24) return `${Math.floor(h)} hour${Math.floor(h) > 1 ? "s" : ""} ago`;
    if (d < 30) return `${Math.floor(d)} day${Math.floor(d) > 1 ? "s" : ""} ago`;
    return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  const visible = () => {
    const q = query.toLowerCase();
    return items.filter((x) => (filter === "all" || x.form === filter)
      && (readFilter === "all" || isUnread(x))
      && (!q || [whoOf(x), subjectOf(x), ...Object.values(x.fields || {})].join(" ").toLowerCase().includes(q)));
  };

  function renderFolders() {
    const counts = items.reduce((a, x) => ((a[x.form] = (a[x.form] || 0) + 1), a), {});
    const unread = items.filter(isUnread).length;
    const row = (k) => {
      const n = k === "all" ? unread : counts[k] || 0;
      const label = k === "all" ? "Inbox" : (FORMS[k] || k).replace(/(request|message)$/, "$1s").replace(/^Testimony$/, "Testimonies");
      return `<button type="button" data-filter="${k}" class="${k === filter ? "is-active" : ""}">${FICON[k] || FICON.all}<span>${esc(label)}</span>${n ? `<em>${n}</em>` : ""}</button>`;
    };
    $("[data-adm-folders]").innerHTML = PRIMARY.map(row).join("") + '<hr>' + Object.keys(FORMS).filter((k) => !PRIMARY.includes(k)).map(row).join("");
    $("[data-adm-folder-title]").textContent = filter === "all" ? "Inbox" : $(`[data-adm-folders] [data-filter="${filter}"] span`).textContent;
  }

  function renderInbox() {
    renderFolders();
    const shown = visible();
    if (!shown.some((x) => x.id === current)) current = window.innerWidth > 1100 ? shown[0]?.id || "" : "";
    $("[data-adm-inbox]").innerHTML = shown.map((x) => {
      const pg = pageName(x.page);
      return `<button type="button" class="adm-mitem${x.id === current ? " is-active" : ""}" data-open="${esc(x.id)}">
        <span class="adm-mitem__top"><strong>${esc(whoOf(x))}</strong>${isUnread(x) ? '<i class="adm-mitem__dot" aria-label="Unread"></i>' : ""}<time>${ago(x.t)}</time></span>
        <span class="adm-mitem__subj">${esc(subjectOf(x))}</span>
        <span class="adm-mitem__prev">${esc(mainOf(x))}</span>
        <span class="adm-mitem__tags"><b>${esc(FORMS[x.form] || x.form)}</b>${pg && pg.toLowerCase() !== String(FORMS[x.form] || "").toLowerCase() ? `<span>${esc(pg)}</span>` : ""}</span>
      </button>`;
    }).join("") || `<p class="adm-mail__empty">${items.length ? "No messages match." : "Nothing here yet. Prayer requests, testimonies and form messages from the website will appear here."}</p>`;
    renderDetail();
  }

  function renderDetail() {
    const box = $("[data-adm-detail]");
    const x = items.find((i) => i.id === current);
    box.classList.toggle("is-open", !!x);
    if (!x) { box.innerHTML = '<div class="adm-mail__none"><p>Select a message to read it.</p></div>'; return; }
    const f = x.fields || {};
    const main = mainOf(x), who = whoOf(x), email = emailOf(x), phone = phoneOf(x).replace(/\D/g, "");
    const extra = Object.entries(f).filter(([k, v]) => v !== main && !["Name", "First Name", "Last Name", "Full Name", "Email", "Subject"].includes(k));
    const both = email && phone;
    box.innerHTML = `<div class="adm-mail__bar">
        <button type="button" class="adm-mail__back" data-mail-back aria-label="Back to messages">${SVG('<path d="m15 18-6-6 6-6"/>')}</button>
        <button type="button" class="adm-ico" data-mail-unread title="Mark as unread" aria-label="Mark as unread">${TICON.unread}</button>
        <button type="button" class="adm-ico" data-del-item="${esc(x.id)}" title="Delete" aria-label="Delete">${TICON.trash}</button>
        <span class="adm-mail__sep"></span>
        ${x.page ? `<a class="adm-ico" href="${esc(x.page)}" target="_blank" rel="noopener" title="Open the page it was sent from" aria-label="Open the page it was sent from">${TICON.page}</a>` : ""}
        <span class="adm-mail__grow"></span>
        ${email ? `<a class="adm-ico" href="mailto:${esc(email)}?subject=${encodeURIComponent("Re: " + subjectOf(x))}" title="Reply by email" aria-label="Reply by email">${TICON.reply}</a>` : ""}
        ${phone ? `<a class="adm-ico" href="https://wa.me/${phone}" target="_blank" rel="noopener" title="Message on WhatsApp" aria-label="Message on WhatsApp">${TICON.wa}</a>` : ""}
      </div>
      <div class="adm-mail__meta">
        <span class="adm-mail__av" aria-hidden="true">${esc(initials(who))}</span>
        <div><strong>${esc(who)}</strong><span>${esc(subjectOf(x))}</span>${email ? `<span><b>Reply-To:</b> ${esc(email)}</span>` : phone ? `<span><b>Phone:</b> ${esc(phoneOf(x))}</span>` : ""}</div>
        <time>${new Date(x.t).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
      </div>
      <div class="adm-mail__body">
        ${main ? `<p class="adm-mail__text">${esc(main)}</p>` : ""}
        <dl>${extra.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}<dt>Form</dt><dd>${esc(FORMS[x.form] || x.form)}</dd><dt>Sent from</dt><dd>${esc(x.page || "")}</dd></dl>
      </div>
      ${email || phone ? `<form class="adm-mail__reply" data-mail-reply>
        <textarea name="text" rows="3" placeholder="Reply ${esc(who === "Anonymous" ? "" : who.split(" ")[0])}..."></textarea>
        <div class="adm-mail__reply-row">
          ${both ? `<label class="adm-switch"><input type="checkbox" name="wa"><span></span>Send on WhatsApp</label>` : `<span class="adm-hint">Opens ${email ? "your email app" : "WhatsApp"} with your reply.</span>`}
          <button class="adm-btn adm-btn--dark" type="submit">Send</button>
        </div>
      </form>` : `<p class="adm-mail__noreply">No email or phone number was given, so this can’t be answered directly.</p>`}`;
  }

  $("[data-adm-folders]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filter]"); if (!b) return;
    filter = b.dataset.filter; current = ""; renderInbox();
  });
  $("[data-adm-readfilter]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rf]"); if (!b) return;
    readFilter = b.dataset.rf;
    $$("[data-rf]").forEach((i) => i.classList.toggle("is-active", i === b));
    renderInbox();
  });
  $("[data-adm-search]").addEventListener("input", (e) => { query = e.target.value.trim(); renderInbox(); });
  $("[data-adm-inbox]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-open]"); if (!b) return;
    current = b.dataset.open;
    setRead(current, true); updateBadge();
    renderInbox();
    if (window.innerWidth <= 1100) window.scrollTo(0, 0);
  });
  $("[data-adm-detail]").addEventListener("click", async (e) => {
    if (e.target.closest("[data-mail-back]")) { current = ""; renderInbox(); return; }
    if (e.target.closest("[data-mail-unread]")) {
      setRead(current, false); updateBadge();
      const keep = current; current = ""; renderFolders();
      $$(".adm-mitem").forEach((i) => { if (i.dataset.open === keep) { i.classList.remove("is-active"); if (!i.querySelector(".adm-mitem__dot")) i.querySelector("strong").insertAdjacentHTML("afterend", '<i class="adm-mitem__dot" aria-label="Unread"></i>'); } });
      renderDetail(); toast("Marked as unread.");
      return;
    }
    const b = e.target.closest("[data-del-item]"); if (!b) return;
    if (!confirm("Delete this message? This cannot be undone.")) return;
    try {
      await api(`/api/admin/submissions?id=${encodeURIComponent(b.dataset.delItem)}`, { method: "DELETE" });
      items = items.filter((x) => x.id !== b.dataset.delItem);
      current = "";
      updateBadge(); renderInbox(); toast("Deleted.");
    } catch (ex) { toast(ex.message, true); }
  });
  $("[data-adm-detail]").addEventListener("submit", (e) => {
    const form = e.target.closest("[data-mail-reply]"); if (!form) return;
    e.preventDefault();
    const x = items.find((i) => i.id === current); if (!x) return;
    const text = form.text.value.trim();
    const email = emailOf(x), phone = phoneOf(x).replace(/\D/g, "");
    const useWa = phone && (!email || (form.wa && form.wa.checked));
    if (useWa) window.open(`https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ""}`, "_blank", "noopener");
    else location.href = `mailto:${email}?subject=${encodeURIComponent("Re: " + subjectOf(x))}${text ? `&body=${encodeURIComponent(text)}` : ""}`;
  });
  $("[data-adm-inbox-refresh]").addEventListener("click", () => loadInbox().then(() => toast("Inbox updated.")));
  $("[data-adm-inbox-export]").addEventListener("click", () => {
    const shown = visible();
    const keys = [...new Set(shown.flatMap((x) => Object.keys(x.fields || {})))];
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["Date", "Form", "Page", ...keys].map(cell).join(",")]
      .concat(shown.map((x) => [new Date(x.t).toISOString(), FORMS[x.form] || x.form, x.page, ...keys.map((k) => (x.fields || {})[k])].map(cell).join(",")));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.join("\n")], { type: "text/csv" }));
    a.download = `kac-inbox-${filter}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  });

  window.KACAdmin = { api, toast, go, esc };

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
    window.KACAdmin.session = s;
    loginEl.hidden = true; appEl.hidden = false;
    $("[data-adm-storage-warn]").hidden = s.storage;
    await loadConfig();
    go((location.hash.slice(1) && $(`[data-adm-sec="${location.hash.slice(1)}"]`)) ? location.hash.slice(1) : "live");
    loadInbox(true);
    setInterval(() => loadInbox(true), 60000);
  }
  start();
})();
