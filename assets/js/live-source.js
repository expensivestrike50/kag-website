/* Live stream sources, shared by the Watch Live page, the live boxes, the menu dot and the admin.
   The CMS saves cfg.source (youtube | facebook | camera | zoom | forceaudio) and a link for each:
   cfg.youtube, cfg.facebook, cfg.camera, cfg.zoom, cfg.forceaudio.
   KACStream.resolve(cfg) -> null, or { source, name, kind: "iframe" | "video" | "link", src, url, room, action, thumb }
   KACStream.html(stream) -> the player markup; KACStream.mount(container) starts a camera stream (HLS) after it is inserted. */
(function () {
  "use strict";
  const SOURCES = {
    youtube: { name: "YouTube", action: "Watch on YouTube" },
    facebook: { name: "Facebook", action: "Watch on Facebook" },
    camera: { name: "Camera", action: "" },
    zoom: { name: "Zoom", action: "Join on Zoom" },
    forceaudio: { name: "ForceAudio", action: "Listen on ForceAudio" },
  };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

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
  function httpUrl(link) {
    try { const u = new URL(String(link || "").trim()); return /^https?:$/.test(u.protocol) ? u : null; } catch { return null; }
  }
  const host = (u, ...names) => names.some((n) => u.hostname === n || u.hostname.endsWith(`.${n}`));
  /* ForceAudio player address from what the admin pastes: a live link (…/embed/live/ID), a radio link (…/embed/radio/ID), the player code
     (<iframe src="…/embed/ORG">), a live room address (…/live/ID) or the organization page (…/organizations/ORG). */
  function forceaudioSrc(link) {
    link = String(link || "").trim();
    const m = link.match(/src\s*=\s*["']([^"']+)["']/i);
    if (m) link = m[1];
    let u = httpUrl(link);
    if (!u || !host(u, "useforceaudio.com")) return "";
    const next = u.searchParams.get("next");
    if (next && next.startsWith("/")) u = new URL(next, "https://useforceaudio.com");
    const path = u.pathname.replace(/\/+$/, "");
    const id = "([A-Za-z0-9_-]{4,})";
    let r;
    if ((r = path.match(new RegExp(`^/embed/live/${id}$`)))) return `https://useforceaudio.com/embed/live/${r[1]}`;
    if ((r = path.match(new RegExp(`^/embed/radio/${id}$`)))) return `https://useforceaudio.com/embed/radio/${r[1]}`;
    if ((r = path.match(new RegExp(`^/embed/${id}$`)))) return `https://useforceaudio.com/embed/${r[1]}`;
    if ((r = path.match(new RegExp(`/radio/${id}$`)))) return `https://useforceaudio.com/embed/radio/${r[1]}`;
    if ((r = path.match(new RegExp(`/live/${id}$`)))) return `https://useforceaudio.com/embed/live/${r[1]}`;
    if ((r = path.match(new RegExp(`^/organizations/${id}$`)))) return `https://useforceaudio.com/embed/${r[1]}`;
    return "";
  }
  // Short stable id for a link, so each stream gets its own chat room.
  function hash(s) { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); }

  /* Checks one source's link. Returns { ok, error } for the admin form. */
  function check(source, link) {
    link = String(link || "").trim();
    if (!link) return { ok: false, error: "" };
    if (source === "youtube") return youtubeId(link) ? { ok: true } : { ok: false, error: "That doesn’t look like a YouTube video link." };
    if (source === "forceaudio") return forceaudioSrc(link) ? { ok: true } : { ok: false, error: "Paste a ForceAudio live link, radio link or player code." };
    const u = httpUrl(link);
    if (!u) return { ok: false, error: "Paste a full link that starts with https://" };
    if (source === "facebook" && !host(u, "facebook.com", "fb.watch")) return { ok: false, error: "That doesn’t look like a Facebook video link." };
    if (source === "zoom" && !host(u, "zoom.us", "zoom.com")) return { ok: false, error: "That doesn’t look like a Zoom meeting or webinar link." };
    if (source === "camera" && u.protocol !== "https:") return { ok: false, error: "The camera stream link must start with https://" };
    return { ok: true };
  }

  function resolve(cfg) {
    cfg = cfg || {};
    const source = SOURCES[cfg.source] ? cfg.source : "youtube";
    const link = String(cfg[source] || "").trim();
    if (!check(source, link).ok) return null;
    const meta = SOURCES[source];
    const base = { source, name: meta.name, action: meta.action, url: link };
    if (source === "youtube") {
      const id = youtubeId(link);
      return { ...base, kind: "iframe", room: id, url: `https://www.youtube.com/watch?v=${id}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}` };
    }
    const room = `${source.slice(0, 2)}-${hash(link)}`;
    if (source === "facebook") return { ...base, kind: "iframe", room, src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(link)}&show_text=false&autoplay=true&mute=true&allowfullscreen=true` };
    if (source === "camera") return { ...base, kind: "video", room, src: link };
    if (source === "forceaudio") { const src = forceaudioSrc(link); return { ...base, kind: "iframe", room, src, url: src }; }
    return { ...base, kind: "link", room };
  }

  /* Player markup. Zoom can't be played inside the website, so viewers get a button that opens it. */
  function html(s) {
    if (!s) return "";
    if (s.kind === "iframe") return `<iframe src="${esc(s.src)}" title="${s.source === "forceaudio" ? "Our live on ForceAudio" : "Live service video"}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    if (s.kind === "video") return `<video data-kac-stream="${esc(s.src)}" autoplay muted playsinline controls></video>`;
    return `<div class="kac-stream-link"><p>We are live on ${esc(s.name)}</p><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.action)}</a></div>`;
  }

  let hlsLoad;
  function mount(root) {
    const v = root && root.querySelector("video[data-kac-stream]");
    if (!v) return;
    const src = v.dataset.kacStream;
    const isHls = /\.m3u8(\?|$)/i.test(src);
    if (!isHls || v.canPlayType("application/vnd.apple.mpegurl")) { v.src = src; v.play().catch(() => {}); return; }
    hlsLoad ||= new Promise((ok, fail) => {
      const sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js";
      sc.onload = () => ok(window.Hls); sc.onerror = fail;
      document.head.appendChild(sc);
    });
    hlsLoad.then((Hls) => {
      if (!Hls || !Hls.isSupported()) { v.src = src; return; }
      const h = new Hls(); h.loadSource(src); h.attachMedia(v);
      h.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
    }).catch(() => { v.src = src; });
  }

  /* Turn the sound on after a viewer taps (players start muted so they can autoplay). */
  function unmute(root, s) {
    if (!root || !s) return;
    const v = root.querySelector("video");
    if (v) { v.muted = false; v.play().catch(() => {}); return; }
    const f = root.querySelector("iframe");
    if (f && s.source === "youtube") {
      ["unMute", "playVideo"].forEach((func) => f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*"));
      f.contentWindow.postMessage(JSON.stringify({ event: "command", func: "setVolume", args: [100] }), "*");
    }
  }
  const canUnmute = (s) => Boolean(s) && (s.source === "youtube" || s.kind === "video");

  /* "Live ends at" (admin, GMT): the website shows the off air screen 3 minutes after it. */
  const END_GRACE = 3 * 60 * 1000;
  function endTime(c) {
    const v = String((c && c.endsAt) || "").trim();
    if (!v) return 0;
    const t = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(v) ? v : `${v}Z`);
    return Number.isNaN(t) ? 0 : t + END_GRACE;
  }
  const ended = (c, now = Date.now()) => { const t = endTime(c); return Boolean(t) && now >= t; };
  const isLive = (c) => Boolean(c) && c.status === "live" && !ended(c) && Boolean(resolve(c));
  window.KACStream = { SOURCES, resolve, check, html, mount, unmute, canUnmute, youtubeId, endTime, ended, isLive };
})();
