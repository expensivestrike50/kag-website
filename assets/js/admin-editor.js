/* Website editor (admin > Components).
   Opens a page's content in a canvas where admins click to edit words, swap pictures,
   change section colours, widths and spacing, add ready-made components, and publish.
   Publishing goes through /api/admin/pages, which commits the page to GitHub so Vercel deploys it. */
(function () {
  "use strict";
  const A = window.KACAdmin;
  if (!A) return;
  const { api, toast, esc } = A;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------------- Component library ---------------- */
  const IMG = {
    worship: "assets/img/pages/index/hero-worship.jpg",
    stage: "assets/img/pages/attend-online/stage.jpg",
    prayer: "assets/img/pages/contact/prayer-bg.jpg",
    group: "assets/img/pages/index/flyer-group.jpg",
    music: "assets/img/pages/index/card-music.jpg",
    about: "assets/img/pages/index/card-about.jpg",
    expect: "assets/img/pages/index/card-what-to-expect.jpg",
  };
  const card = (img, t, p, b) => `<div class="kc-card"><img class="kc-img" src="${img}" alt=""><h3>${t}</h3><p>${p}</p>${b ? `<a class="btn btn--dark btn--sm" href="#">${b}</a>` : ""}</div>`;
  const BLOCKS = [
    { group: "Sections", key: "hero", name: "Hero", desc: "Big heading, text, buttons and a photo",
      html: `<section class="kc-section kc-hero kc-bg-cream kc-pattern-tr"><div class="container kc-hero__grid"><div class="kc-stack"><p class="kc-eyebrow">Welcome Home</p><h1 class="kc-title kc-title--xl">Carrying Heaven’s Presence. <span class="kc-accent">Establishing Kingdom Order.</span></h1><p class="kc-text">Write a short, warm welcome here. Tell people who this page is for and what they can do next.</p><div class="kc-actions"><a class="btn btn--dark" href="im-new.html">Plan Your Visit</a><a class="btn btn--outline" href="attend-online.html">Watch Online</a></div></div><div class="kc-hero__media"><img class="kc-img" src="${IMG.worship}" alt="Worship at Kingdom Alignment Church"></div></div></section>` },
    { group: "Sections", key: "banner", name: "Photo Banner", desc: "Title on a full width photo",
      html: `<section class="kc-section kc-banner kc-center"><img class="kc-banner__bg" src="${IMG.stage}" alt=""><div class="container kc-stack kc-narrow"><p class="kc-eyebrow">Kingdom Alignment Church</p><h1 class="kc-title kc-title--xl">Page Title</h1><p class="kc-text">One or two sentences that introduce this page.</p></div></section>` },
    { group: "Sections", key: "text", name: "Text Block", desc: "Heading and paragraphs",
      html: `<section class="kc-section kc-bg-white"><div class="container"><div class="kc-stack kc-narrow"><p class="kc-eyebrow">Our Story</p><h2 class="kc-title">A Heading for This Section</h2><p class="kc-text">Write your paragraph here. Keep sentences short and speak to the reader as “you”.</p><p class="kc-text">Add a second paragraph if you need one, or delete it.</p></div></div></section>` },
    { group: "Sections", key: "split", name: "Photo and Text", desc: "Photo beside a heading, text and button",
      html: `<section class="kc-section kc-split kc-bg-cream"><div class="container kc-split__grid"><div class="kc-split__media"><img class="kc-img" src="${IMG.group}" alt=""></div><div class="kc-stack"><p class="kc-eyebrow">Get Connected</p><h2 class="kc-title">Find Your Place in the Family</h2><p class="kc-text">Describe what this is about and why it matters. Invite the reader to take a step.</p><div class="kc-actions"><a class="btn btn--dark" href="get-connected.html">Learn More</a></div></div></div></section>` },
    { group: "Sections", key: "cards", name: "Three Cards", desc: "Three photo cards in a row",
      html: `<section class="kc-section kc-cards kc-bg-white kc-center"><div class="container"><div class="kc-stack kc-narrow"><h2 class="kc-title">Ways to Grow With Us</h2><p class="kc-text">A short line that introduces the cards below.</p></div><div class="kc-cards__grid">${card(IMG.about, "Worship", "Encounter the presence of God through spirit led worship.", "")}${card(IMG.expect, "Discipleship", "Be equipped with the Word to walk in dominion.", "")}${card(IMG.music, "Fellowship", "Build life giving relationships in a family rooted in love.", "")}</div></div></section>` },
    { group: "Sections", key: "steps", name: "Steps", desc: "Three numbered steps",
      html: `<section class="kc-section kc-steps kc-bg-cream kc-pattern-bl"><div class="container"><div class="kc-stack kc-narrow"><p class="kc-eyebrow">How It Works</p><h2 class="kc-title">Three Simple Steps</h2></div><div class="kc-steps__grid"><div class="kc-step"><h3>Sign Up</h3><p>Explain the first step in a sentence or two.</p></div><div class="kc-step"><h3>Get Ready</h3><p>Explain the second step in a sentence or two.</p></div><div class="kc-step"><h3>Join Us</h3><p>Explain the third step in a sentence or two.</p></div></div></div></section>` },
    { group: "Sections", key: "columns", name: "Two Columns", desc: "Two text columns side by side",
      html: `<section class="kc-section kc-columns kc-bg-white"><div class="container"><h2 class="kc-title">Section Heading</h2><div class="kc-columns__grid"><div class="kc-stack"><h3 class="kc-h3">First Column</h3><p class="kc-text">Write the first column’s text here.</p></div><div class="kc-stack"><h3 class="kc-h3">Second Column</h3><p class="kc-text">Write the second column’s text here.</p></div></div></div></section>` },
    { group: "Sections", key: "list", name: "Bullet List", desc: "Heading and a list with lilac dots",
      html: `<section class="kc-section kc-bg-white"><div class="container"><div class="kc-stack kc-narrow"><h2 class="kc-title">What to Bring</h2><ul class="kc-list"><li>First point</li><li>Second point</li><li>Third point</li></ul></div></div></section>` },
    { group: "Sections", key: "quote", name: "Scripture", desc: "A Bible verse in large type",
      html: `<section class="kc-section kc-quote kc-bg-lilac kc-center"><div class="container"><blockquote>“But seek first the kingdom of God and His righteousness, and all these things shall be added to you.”</blockquote><cite>Matthew 6:33</cite></div></section>` },
    { group: "Sections", key: "video", name: "YouTube Video", desc: "Heading and an embedded video",
      html: `<section class="kc-section kc-video kc-bg-cream"><div class="container"><div class="kc-stack kc-narrow"><p class="kc-eyebrow">Watch</p><h2 class="kc-title">Watch the Message</h2></div><div class="kc-video__frame"><iframe src="https://www.youtube-nocookie.com/embed/dGkkI-f0mhI" title="YouTube video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div></div></section>` },
    { group: "Sections", key: "gallery", name: "Photo Gallery", desc: "Three square photos",
      html: `<section class="kc-section kc-gallery kc-bg-white"><div class="container"><h2 class="kc-title">Moments From the Service</h2><div class="kc-gallery__grid"><img class="kc-img" src="${IMG.worship}" alt=""><img class="kc-img" src="${IMG.group}" alt=""><img class="kc-img" src="${IMG.prayer}" alt=""></div></div></section>` },
    { group: "Sections", key: "faq", name: "Questions (FAQ)", desc: "Questions that open to show answers",
      html: `<section class="kc-section kc-faq kc-bg-cream"><div class="container"><div class="kc-narrow"><h2 class="kc-title">Frequently Asked Questions</h2><div class="kc-faq__list"><details><summary>Write a question here?</summary><p>Write the answer here.</p></details><details><summary>Write another question here?</summary><p>Write the answer here.</p></details><details><summary>One more question?</summary><p>Write the answer here.</p></details></div></div></div></section>` },
    { group: "Sections", key: "cta", name: "Call to Action", desc: "Dark band with a heading and button",
      html: `<section class="kc-section kc-cta kc-bg-ink kc-center kc-pattern-tr"><div class="container"><div class="kc-stack kc-narrow"><h2 class="kc-title">Ready to Be Part of Something Eternal?</h2><p class="kc-text">Come as you are. There’s a place for you here.</p><div class="kc-actions"><a class="btn btn--dark" href="im-new.html">Join Our Community</a><a class="btn btn--outline" href="contact.html">Contact Us</a></div></div></div></section>` },
    { group: "Sections", key: "spacer", name: "Empty Space", desc: "Extra space between sections",
      html: `<div class="kc-spacer" aria-hidden="true"></div>` },
    { group: "Pieces", key: "p-heading", name: "Heading", desc: "Adds a heading after the selected item", piece: true, html: `<h2 class="kc-title">New Heading</h2>` },
    { group: "Pieces", key: "p-text", name: "Paragraph", desc: "Adds text after the selected item", piece: true, html: `<p class="kc-text">Write your text here.</p>` },
    { group: "Pieces", key: "p-button", name: "Button", desc: "Adds a button after the selected item", piece: true, html: `<a class="btn btn--dark" href="#">Button Label</a>` },
    { group: "Pieces", key: "p-image", name: "Picture", desc: "Adds a picture after the selected item", piece: true, html: `<img class="kc-img" src="${IMG.worship}" alt="">` },
    { group: "Pieces", key: "p-eyebrow", name: "Small Label", desc: "Purple capitals above a heading", piece: true, html: `<p class="kc-eyebrow">Label</p>` },
  ];
  const TEMPLATES = {
    blank: [],
    simple: ["banner", "text", "cta"],
    landing: ["hero", "cards", "steps", "cta"],
    event: ["banner", "split", "video", "faq", "cta"],
  };
  const blockHtml = (key) => BLOCKS.find((b) => b.key === key).html;

  /* ---------------- State ---------------- */
  const el = {
    pages: $("[data-ke-pages]"), setup: $("[data-ke-setup]"), ke: $("[data-ke]"), iframe: $("[data-ke-iframe]"),
    frame: $("[data-ke-frame]"), insp: $("[data-ke-inspector]"), lib: $('[data-ke-lpanel="add"]'), outline: $('[data-ke-lpanel="outline"]'),
    state: $("[data-ke-state]"), publish: $("[data-ke-publish]"), undo: $("[data-ke-undo]"), redo: $("[data-ke-redo]"), file: $("[data-ke-file]"),
  };
  let pages = [];
  let page = null;      // { slug, meta, sha, create, cssExists, cms }
  let doc = null;       // iframe document
  let main = null;      // <main> in the iframe
  let sel = null;       // selected element
  let baseline = "";    // last published content
  let hist = [], hpos = -1;
  let deployTimer;

  /* ---------------- Pages list ---------------- */
  async function loadPages() {
    const s = A.session || {};
    el.setup.hidden = s.publishing !== false;
    try {
      pages = (await api("/api/admin/pages")).pages;
    } catch (e) {
      el.pages.innerHTML = `<p class="adm-empty">${esc(e.message)}</p>`;
      return;
    }
    el.pages.innerHTML = pages.map((p) => `<article class="ke-page">
        <div class="ke-page__top"><span class="ke-page__icon" aria-hidden="true">${p.slug === "index" ? "⌂" : esc(p.title.charAt(0))}</span>${p.cms ? '<span class="adm-tag">Made in editor</span>' : ""}${p.locked ? '<span class="adm-tag adm-tag--testimony">App page</span>' : ""}</div>
        <h3>${esc(p.slug === "index" ? "Home" : p.title)}</h3>
        <p class="adm-hint">/${esc(p.slug)}.html</p>
        <div class="ke-page__actions">${p.locked ? '<span class="adm-hint">Edited in Live Service</span>' : `<button class="adm-btn adm-btn--dark" type="button" data-ke-edit="${esc(p.slug)}">Edit Page</button>`}<a class="adm-link" href="${esc(p.slug)}.html" target="_blank" rel="noopener">View</a></div>
      </article>`).join("");
  }
  el.pages.addEventListener("click", (e) => { const b = e.target.closest("[data-ke-edit]"); if (b) openPage(b.dataset.keEdit); });
  document.addEventListener("adm:section", (e) => { if (e.detail === "pages") loadPages(); });

  /* ---------------- New page ---------------- */
  const modal = $("[data-ke-modal]");
  const newForm = $("[data-ke-new-form]");
  const slugify = (t) => t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  let slugTouched = false;
  $("[data-ke-new]").addEventListener("click", () => { newForm.reset(); slugTouched = false; $("[data-ke-new-error]").hidden = true; modal.hidden = false; newForm.title.focus(); });
  $("[data-ke-new-cancel]").addEventListener("click", () => { modal.hidden = true; });
  newForm.title.addEventListener("input", () => { if (!slugTouched) newForm.slug.value = slugify(newForm.title.value); });
  newForm.slug.addEventListener("input", () => { slugTouched = true; });
  newForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const slug = slugify(newForm.slug.value);
    const err = $("[data-ke-new-error]");
    if (!slug) { err.textContent = "Choose a page address."; err.hidden = false; return; }
    if (pages.some((p) => p.slug === slug)) { err.textContent = "A page with that address already exists."; err.hidden = false; return; }
    modal.hidden = true;
    const title = newForm.title.value.trim();
    let content = TEMPLATES[newForm.tpl.value].map(blockHtml).join("\n");
    content = content.replace(">Page Title<", `>${esc(title)}<`);
    openEditor({ slug, meta: { title, description: "" }, sha: "", create: true, cms: true, cssExists: false }, content);
  });

  /* ---------------- Open a page ---------------- */
  async function openPage(slug, version) {
    try {
      const d = await api(`/api/admin/pages?slug=${encodeURIComponent(slug)}${version ? `&version=${version}` : ""}`);
      openEditor({ slug, meta: d.meta, sha: d.sha, create: false, cms: Boolean(d.meta.cms), cssExists: d.cssExists }, d.content);
    } catch (e) { toast(e.message, true); }
  }

  function frameDoc(p, content) {
    const css = p.cssExists ? `<link rel="stylesheet" href="assets/css/pages/${esc(p.meta.css || p.slug)}.css">` : "";
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><base href="${location.origin}/">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800;900&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="assets/css/base.css"><link rel="stylesheet" href="assets/css/components.css">${css}
      <style>
        html { scroll-behavior: auto !important; }
        .reveal { opacity: 1 !important; transform: none !important; }
        #main { min-height: 100vh; }
        #main:empty::before { content: "This page is empty. Add a section from the left."; display: grid; place-items: center; min-height: 60vh; font: 600 18px Figtree, sans-serif; color: #9F9FA0; }
        [data-kce-hover] { outline: 2px dashed #CDB0F2 !important; outline-offset: -2px; cursor: pointer; }
        [data-kce-sel] { outline: 3px solid #5B2A86 !important; outline-offset: -3px; }
        [contenteditable="true"] { outline: 3px solid #5B2A86 !important; outline-offset: 2px; cursor: text; caret-color: #5B2A86; }
        .kc-hidden { display: block !important; opacity: .35; }
        .kce-ui { position: absolute; z-index: 99999; display: flex; gap: 2px; padding: 3px; border-radius: 10px; background: #5B2A86; box-shadow: 0 8px 24px rgba(0,0,0,.25); font: 700 11px Figtree, sans-serif; color: #fff; pointer-events: auto; }
        .kce-ui span { padding: 5px 8px; letter-spacing: .06em; text-transform: uppercase; }
        .kce-ui button { width: 28px; height: 26px; border: 0; border-radius: 7px; background: transparent; color: #fff; font: 700 14px Figtree, sans-serif; cursor: pointer; }
        .kce-ui button:hover { background: rgba(255,255,255,.18); }
      </style></head>
      <body class="page-${esc(p.slug)}"><main id="main">${content}</main></body></html>`;
  }

  function openEditor(p, content) {
    page = p;
    sel = null;
    hist = []; hpos = -1;
    $("[data-ke-title]").textContent = p.meta.title || p.slug;
    $("[data-ke-url]").textContent = `/${p.slug}.html${p.create ? " · not published yet" : ""}`;
    el.ke.hidden = false;
    document.body.style.overflow = "hidden";
    fitFrame();
    el.iframe.onload = () => {
      doc = el.iframe.contentDocument;
      main = doc.getElementById("main");
      $$("details", main).forEach((d) => { if (!d.open) { d.dataset.kceClosed = "1"; d.open = true; } });
      bindCanvas();
      baseline = p.create ? "" : serialize();
      snapshot(true);
      renderInspector();
      renderOutline();
      setState();
      checkDraft();
      fitFrame();
    };
    el.iframe.srcdoc = frameDoc(p, content);
  }

  $("[data-ke-close]").addEventListener("click", () => {
    if (isDirty() && !confirm("You have changes that aren’t published. They are kept as a draft on this computer. Leave the editor?")) return;
    closeEditor();
  });
  function closeEditor() {
    el.ke.hidden = true;
    document.body.style.overflow = "";
    el.iframe.srcdoc = "<!DOCTYPE html><title>.</title>";
    page = null; doc = null; main = null; sel = null;
    loadPages();
  }
  window.addEventListener("beforeunload", (e) => { if (page && isDirty()) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------------- Serialize / history / drafts ---------------- */
  function serialize() {
    const c = main.cloneNode(true);
    $$(".kce-ui", c).forEach((n) => n.remove());
    $$("[data-kce-closed]", c).forEach((d) => d.removeAttribute("open"));
    $$("*", c).forEach((n) => {
      [...n.attributes].forEach((a) => { if (a.name.startsWith("data-kce-") || a.name === "contenteditable" || a.name === "spellcheck") n.removeAttribute(a.name); });
      if (n.getAttribute("style") === "") n.removeAttribute("style");
      if (n.getAttribute("class") === "") n.removeAttribute("class");
    });
    return c.innerHTML.trim();
  }
  const isDirty = () => Boolean(page) && (page.create || serialize() !== baseline || metaChanged());
  const metaChanged = () => page._metaDirty === true;

  const draftKey = () => `kce_draft_${page.slug}`;
  function snapshot(initial) {
    const html = serialize();
    if (!initial && hist[hpos] === html) return;
    hist = hist.slice(0, hpos + 1);
    hist.push(html);
    if (hist.length > 80) hist.shift();
    hpos = hist.length - 1;
    if (!initial) {
      try { localStorage.setItem(draftKey(), JSON.stringify({ html, meta: page.meta, sha: page.sha, create: page.create, t: Date.now() })); } catch { /* storage full */ }
    }
    setState();
  }
  function restore(html) {
    main.innerHTML = html;
    $$("details", main).forEach((d) => { if (!d.open) { d.dataset.kceClosed = "1"; d.open = true; } });
    select(null);
    renderOutline();
    setState();
  }
  el.undo.addEventListener("click", () => { if (hpos > 0) { hpos--; restore(hist[hpos]); } });
  el.redo.addEventListener("click", () => { if (hpos < hist.length - 1) { hpos++; restore(hist[hpos]); } });
  document.addEventListener("keydown", (e) => {
    if (!page || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
    if (doc && doc.activeElement && doc.activeElement.isContentEditable) return;
    e.preventDefault();
    (e.shiftKey ? el.redo : el.undo).click();
  });

  function setState() {
    if (!page) return;
    el.undo.disabled = hpos <= 0;
    el.redo.disabled = hpos >= hist.length - 1;
    const dirty = isDirty();
    el.publish.disabled = !dirty;
    if (!el.state.dataset.deploy) el.state.textContent = dirty ? "Unpublished changes" : "Published";
    el.state.classList.toggle("is-dirty", dirty);
  }

  function checkDraft() {
    const box = $("[data-ke-draft]");
    box.hidden = true;
    let d;
    try { d = JSON.parse(localStorage.getItem(draftKey()) || "null"); } catch { d = null; }
    if (!d || page.create || d.sha !== page.sha || d.html === baseline) return;
    $("[data-ke-draft-time]").textContent = new Date(d.t).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    box.hidden = false;
    $("[data-ke-draft-restore]").onclick = () => { box.hidden = true; fitFrame(); page.meta = { ...page.meta, ...d.meta }; page._metaDirty = true; restore(d.html); snapshot(); renderInspector(); };
    $("[data-ke-draft-discard]").onclick = () => { box.hidden = true; fitFrame(); localStorage.removeItem(draftKey()); };
  }

  /* ---------------- Canvas: hover, select, edit text ---------------- */
  const INLINE = new Set(["SPAN", "STRONG", "EM", "B", "I", "U", "SMALL", "BR", "A", "SUP", "SUB", "MARK", "TIME", "ABBR", "CITE", "Q", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON", "G", "USE"]);
  const TEXTY = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "A", "BUTTON", "SPAN", "STRONG", "EM", "B", "SMALL", "LABEL", "BLOCKQUOTE", "CITE", "FIGCAPTION", "DT", "DD", "SUMMARY", "TD", "TH", "TIME", "LEGEND"]);
  const MULTILINE = new Set(["P", "LI", "DD", "BLOCKQUOTE", "TD", "FIGCAPTION"]);
  const hasText = (n) => [...n.childNodes].some((c) => (c.nodeType === 3 && c.textContent.trim()) || (c.nodeType === 1 && INLINE.has(c.tagName) && c.textContent.trim()));
  const inlineOnly = (n) => [...n.querySelectorAll("*")].every((c) => INLINE.has(c.tagName.toUpperCase()));

  function textHost(n) {
    let e = n;
    while (e && e !== main && e.nodeType === 1) {
      if (TEXTY.has(e.tagName) && hasText(e) && inlineOnly(e)) {
        const p = e.parentElement;
        if (INLINE.has(e.tagName) && e.tagName !== "A" && p && p !== main && TEXTY.has(p.tagName) && inlineOnly(p)) { e = p; continue; }
        return e;
      }
      if (!INLINE.has(e.tagName.toUpperCase())) return null;
      e = e.parentElement;
    }
    return null;
  }
  const topSection = (n) => { while (n && n.parentElement && n.parentElement !== main) n = n.parentElement; return n && n.parentElement === main ? n : null; };
  const isUI = (n) => n && n.closest && n.closest(".kce-ui");

  let hoverEl = null;
  function bindCanvas() {
    doc.addEventListener("mouseover", (e) => {
      const t = e.target;
      if (isUI(t) || !main.contains(t) || t === main) return;
      if (hoverEl) hoverEl.removeAttribute("data-kce-hover");
      hoverEl = t.tagName === "IMG" || t.closest("iframe") ? t : (textHost(t) || topSection(t));
      if (hoverEl && hoverEl !== sel) hoverEl.setAttribute("data-kce-hover", "");
    });
    doc.addEventListener("mouseout", (e) => { if (hoverEl && !hoverEl.contains(e.relatedTarget)) { hoverEl.removeAttribute("data-kce-hover"); hoverEl = null; } });
    doc.addEventListener("mousedown", (e) => {
      if (isUI(e.target)) return;
      if (!main.contains(e.target)) { select(null); return; }
      const host = textHost(e.target);
      if (host) {
        if (sel !== host) select(host);
        if (host.getAttribute("contenteditable") !== "true") {
          host.setAttribute("contenteditable", "true");
          host.setAttribute("spellcheck", "true");
        }
        return; // let the browser place the caret
      }
      e.preventDefault();
      let t = e.target;
      if (t.closest && t.closest("svg")) t = t.closest("svg").parentElement;
      select(t === main ? null : t);
    });
    doc.addEventListener("click", (e) => {
      if (isUI(e.target)) return;
      const a = e.target.closest("a, button, summary, label, input, select, textarea");
      if (a) e.preventDefault();
    }, true);
    doc.addEventListener("submit", (e) => e.preventDefault(), true);
    doc.addEventListener("keydown", (e) => {
      const ed = doc.activeElement;
      if (!ed || !ed.isContentEditable) return;
      if (e.key === "Escape") { ed.blur(); return; }
      if (e.key === "Enter") {
        e.preventDefault();
        if (MULTILINE.has(ed.tagName) && e.shiftKey) doc.execCommand("insertLineBreak");
        else if (MULTILINE.has(ed.tagName) && ed.tagName === "LI") addSiblingItem(ed);
        else ed.blur();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { /* native text undo */ }
    });
    doc.addEventListener("paste", (e) => {
      const ed = doc.activeElement;
      if (!ed || !ed.isContentEditable) return;
      e.preventDefault();
      doc.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s*\n\s*/g, " "));
    });
    let typing;
    doc.addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(() => snapshot(), 500); setState(); });
    doc.addEventListener("focusout", (e) => {
      const t = e.target;
      if (t && t.getAttribute && t.getAttribute("contenteditable") === "true") {
        t.removeAttribute("contenteditable"); t.removeAttribute("spellcheck");
        if (!t.textContent.trim() && !t.querySelector("img,svg")) t.innerHTML = "Text";
        snapshot();
        renderOutline();
      }
    });
    doc.defaultView.addEventListener("scroll", placeBar, { passive: true });
    doc.defaultView.addEventListener("resize", placeBar);
  }
  function addSiblingItem(li) {
    const n = li.cloneNode(false);
    n.textContent = "New point";
    li.after(n);
    li.blur();
    snapshot();
    select(n);
  }

  /* Floating mini toolbar on the selected item, inside the canvas */
  let bar = null;
  function placeBar() {
    if (bar) bar.remove();
    bar = null;
    if (!sel || !doc) return;
    bar = doc.createElement("div");
    bar.className = "kce-ui";
    bar.innerHTML = `<span>${esc(kind(sel))}</span><button type="button" data-a="up" title="Move up">↑</button><button type="button" data-a="down" title="Move down">↓</button><button type="button" data-a="dup" title="Duplicate">⧉</button><button type="button" data-a="del" title="Delete">✕</button>`;
    const r = sel.getBoundingClientRect();
    const w = doc.defaultView;
    doc.body.appendChild(bar);
    const top = Math.max(w.scrollY + 4, w.scrollY + r.top - bar.offsetHeight - 4 < w.scrollY + 4 ? w.scrollY + r.top + 4 : w.scrollY + r.top - bar.offsetHeight - 4);
    bar.style.top = `${top}px`;
    bar.style.left = `${Math.max(4, Math.min(w.innerWidth - bar.offsetWidth - 4, w.scrollX + r.right - bar.offsetWidth))}px`;
    bar.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); });
    bar.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) act(b.dataset.a); });
  }

  function kind(n) {
    if (!n) return "Page";
    const t = n.tagName;
    if (n.parentElement === main) return n.classList.contains("kc-spacer") ? "Empty Space" : "Section";
    if (t === "IMG") return "Picture";
    if (t === "IFRAME" || n.classList.contains("kc-video__frame")) return "Video";
    if (t === "A") return n.classList.contains("btn") ? "Button" : "Link";
    if (t === "BUTTON") return "Button";
    if (/^H[1-6]$/.test(t)) return "Heading";
    if (t === "LI") return "List Item";
    if (t === "DETAILS") return "Question";
    if (t === "SUMMARY") return "Question";
    if (["P", "SPAN", "BLOCKQUOTE", "CITE", "DD", "DT", "LABEL", "SMALL", "STRONG", "EM"].includes(t)) return "Text";
    if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return "Form Field";
    if (t === "FORM") return "Form";
    if (n.classList.contains("container") || n.classList.contains("container-wide")) return "Container";
    if (/card|tile|item|step/.test(n.className)) return "Card";
    if (t === "UL" || t === "OL") return "List";
    return "Box";
  }

  function select(n) {
    if (sel) { sel.removeAttribute("data-kce-sel"); }
    if (n && (n === main || !main.contains(n))) n = null;
    sel = n;
    if (sel) { sel.setAttribute("data-kce-sel", ""); sel.removeAttribute("data-kce-hover"); }
    placeBar();
    renderInspector();
    $$(".ke-outline button", el.ke).forEach((b) => b.classList.toggle("is-active", sel && main.children[b.dataset.i] === sel));
  }

  function act(a) {
    if (!sel) return;
    const n = sel;
    if (a === "up" && n.previousElementSibling) { n.previousElementSibling.before(n); }
    else if (a === "down" && n.nextElementSibling && !n.nextElementSibling.classList.contains("kce-ui")) { n.nextElementSibling.after(n); }
    else if (a === "dup") { const c = n.cloneNode(true); c.removeAttribute("data-kce-sel"); n.after(c); snapshot(); renderOutline(); select(c); return; }
    else if (a === "del") {
      const next = n.nextElementSibling || n.previousElementSibling || n.parentElement;
      n.remove();
      snapshot(); renderOutline();
      select(next && next !== main && !next.classList.contains("kce-ui") ? next : null);
      return;
    } else if (a === "parent") { if (n.parentElement && n.parentElement !== main) select(n.parentElement); return; }
    else return;
    snapshot(); renderOutline(); select(n);
    n.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  /* ---------------- Left panel: add + outline ---------------- */
  el.lib.innerHTML = ["Sections", "Pieces"].map((g) => `<p class="ke-lib__group">${g === "Sections" ? "Sections" : "Pieces (added after the selected item)"}</p>` +
    BLOCKS.filter((b) => b.group === g).map((b) => `<button type="button" class="ke-lib__item" data-ke-add="${b.key}"><span class="ke-lib__thumb ke-lib__thumb--${b.key}" aria-hidden="true"></span><span><b>${esc(b.name)}</b>${esc(b.desc)}</span></button>`).join("")).join("");
  el.lib.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ke-add]"); if (!b || !main) return;
    const block = BLOCKS.find((x) => x.key === b.dataset.keAdd);
    const tpl = doc.createElement("template");
    tpl.innerHTML = block.html;
    const node = tpl.content.firstElementChild;
    if (block.piece) {
      if (!sel || sel.parentElement === main) { toast("Select an item inside a section first, then add the piece after it."); return; }
      sel.after(node);
    } else {
      const at = sel ? topSection(sel) : null;
      if (at) at.after(node); else main.appendChild(node);
    }
    snapshot(); renderOutline(); select(node);
    node.scrollIntoView({ block: "center", behavior: "smooth" });
  });
  $$("[data-ke-ltab]").forEach((t) => t.addEventListener("click", () => {
    $$("[data-ke-ltab]").forEach((x) => x.classList.toggle("is-active", x === t));
    $$("[data-ke-lpanel]").forEach((p) => { p.hidden = p.dataset.keLpanel !== t.dataset.keLtab; });
    if (t.dataset.keLtab === "outline") renderOutline();
  }));
  function sectionName(s) {
    const h = ["h1", "h2", "h3", "blockquote", "h4", "p"].map((q) => s.querySelector(q)).find((x) => x && x.textContent.trim());
    const txt = h ? h.textContent.trim().replace(/\s+/g, " ") : "";
    return txt ? txt.slice(0, 48) : kind(s);
  }
  function renderOutline() {
    if (!main) return;
    const kids = [...main.children].filter((c) => !c.classList.contains("kce-ui"));
    el.outline.innerHTML = kids.length ? `<p class="ke-lib__group">Sections on this page, top to bottom</p>` + kids.map((s, i) => `<button type="button" data-i="${i}" class="${s === sel ? "is-active" : ""}"><em>${i + 1}</em><span>${esc(sectionName(s))}</span>${s.classList.contains("kc-hidden") ? "<small>Hidden</small>" : ""}</button>`).join("") : '<p class="adm-hint">No sections yet.</p>';
  }
  el.outline.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]"); if (!b) return;
    const s = main.children[b.dataset.i];
    select(s);
    s.scrollIntoView({ block: "start", behavior: "smooth" });
  });

  /* ---------------- Device sizes: render at the real width, scaled to fit ---------------- */
  const DEVICE = { desktop: 1440, tablet: 820, phone: 390 };
  let device = "desktop";
  const canvas = $("[data-ke-canvas]");
  function fitFrame() {
    if (el.ke.hidden) return;
    const draft = $("[data-ke-draft]");
    const availW = canvas.clientWidth - 40;
    const availH = canvas.clientHeight - 40 - (draft.hidden ? 0 : draft.offsetHeight + 14);
    const W = DEVICE[device];
    const s = Math.min(1, availW / W);
    Object.assign(el.iframe.style, { width: `${W}px`, height: `${availH / s}px`, transform: `scale(${s})`, transformOrigin: "0 0" });
    Object.assign(el.frame.style, { width: `${W * s}px`, height: `${availH}px` });
  }
  window.addEventListener("resize", fitFrame);
  $$("[data-ke-device]").forEach((b) => b.addEventListener("click", () => {
    $$("[data-ke-device]").forEach((x) => x.classList.toggle("is-active", x === b));
    device = b.dataset.keDevice;
    fitFrame();
    setTimeout(placeBar, 100);
  }));

  /* ---------------- Inspector ---------------- */
  const swatches = (name, opts, cur) => `<div class="ke-swatches">${opts.map(([v, label, color]) => `<button type="button" data-${name}="${v}" class="${v === cur ? "is-active" : ""}" title="${label}">${color ? `<i style="background:${color}"></i>` : ""}${label}</button>`).join("")}</div>`;
  const classPick = (n, prefix, list) => list.find((v) => v && n.classList.contains(prefix + v)) || "";
  const px = (v) => Math.round(parseFloat(v) || 0);

  function renderInspector() {
    if (!page) return;
    const n = sel;
    let h = "";
    if (!n) {
      h = `<div class="ke-i__head"><p class="adm-eyebrow">Page</p><h3>Page Settings</h3><p class="adm-hint">Click anything on the page to change it. Click text to type.</p></div>
        <label class="adm-field"><span>Page name (browser tab)</span><input type="text" data-meta="title" maxlength="80" value="${esc(page.meta.title || "")}"></label>
        <label class="adm-field"><span>Google description</span><textarea data-meta="description" rows="4" maxlength="300">${esc(page.meta.description || "")}</textarea></label>
        <p class="adm-hint">The header, menu and footer are the same on every page and aren’t edited here.</p>
        <div class="ke-i__group"><p class="ke-i__label">Page address</p><p><a class="adm-link" href="${esc(page.slug)}.html" target="_blank" rel="noopener">/${esc(page.slug)}.html</a></p></div>
        ${page.create ? "" : `<div class="ke-i__group"><p class="ke-i__label">Earlier versions</p><div data-ke-history><button class="adm-btn" type="button" data-ke-load-history>Show Versions</button></div></div>`}
        ${page.cms && !page.create ? `<div class="ke-i__group"><button class="adm-btn adm-btn--danger" type="button" data-ke-delete-page>Delete This Page</button></div>` : ""}`;
      el.insp.innerHTML = h;
      return;
    }
    const k = kind(n);
    const crumbs = [];
    for (let e = n; e && e !== main; e = e.parentElement) crumbs.unshift(e);
    h += `<div class="ke-i__head"><p class="adm-eyebrow">Selected</p><h3>${esc(k)}</h3>
      <nav class="ke-crumbs">${crumbs.map((c, i) => `<button type="button" data-crumb="${i}" class="${c === n ? "is-active" : ""}">${esc(kind(c))}</button>`).join("<span>›</span>")}</nav></div>
      <div class="ke-actions">
        <button type="button" data-act="up">Move Up</button><button type="button" data-act="down">Move Down</button>
        <button type="button" data-act="dup">Duplicate</button><button type="button" data-act="del" class="is-danger">Delete</button>
        ${n.parentElement !== main ? '<button type="button" data-act="parent">Select Outer Box</button>' : ""}
      </div>`;

    const host = textHost(n) === n;
    if (host) {
      h += `<div class="ke-i__group"><p class="ke-i__label">Text</p><p class="adm-hint">Click the text on the page to type. Select words to style them.</p>
        <div class="ke-tools"><button type="button" data-cmd="bold"><b>B</b></button><button type="button" data-cmd="italic"><i>I</i></button><button type="button" data-cmd="accent" class="ke-purple">Purple</button><button type="button" data-cmd="link">Link</button><button type="button" data-cmd="plain">Clear Style</button></div>
        <p class="ke-i__label">Colour</p>${swatches("color", [["", "Default"], ["#121212", "Black", "#121212"], ["#5B2A86", "Purple", "#5B2A86"], ["#FFFFFF", "White", "#FFFFFF"], ["#6B6B6B", "Grey", "#6B6B6B"], ["#CDB0F2", "Lilac", "#CDB0F2"]], (n.style.color ? rgbHex(n.style.color) : ""))}
        <p class="ke-i__label">Align</p>${swatches("align", [["", "Default"], ["left", "Left"], ["center", "Centre"], ["right", "Right"]], n.style.textAlign || "")}
        <label class="ke-range"><span>Text size</span><input type="range" min="10" max="96" value="${px(doc.defaultView.getComputedStyle(n).fontSize)}" data-style="fontSize" data-unit="px"><output>${px(doc.defaultView.getComputedStyle(n).fontSize)}px</output></label>
      </div>`;
    }
    const link = n.tagName === "A" ? n : n.closest("a");
    if (link) {
      const btnStyle = classPick(link, "btn--", ["dark", "outline", "white", "outline-white"]);
      h += `<div class="ke-i__group"><p class="ke-i__label">${link.classList.contains("btn") ? "Button" : "Link"}</p>
        <label class="adm-field"><span>Goes to</span><input type="text" list="ke-page-list" data-link="href" value="${esc(link.getAttribute("href") || "")}" placeholder="give.html or https://…"></label>
        <datalist id="ke-page-list">${pages.map((p) => `<option value="${esc(p.slug)}.html">${esc(p.title)}</option>`).join("")}</datalist>
        <label class="ke-check"><input type="checkbox" data-link="blank" ${link.target === "_blank" ? "checked" : ""}> Open in a new tab</label>
        ${link.classList.contains("btn") ? `<p class="ke-i__label">Button style</p>${swatches("btn", [["dark", "Black"], ["outline", "Outline"], ["white", "White"], ["outline-white", "White Outline"]], btnStyle)}` : ""}
      </div>`;
    }
    if (n.tagName === "IMG") {
      h += `<div class="ke-i__group"><p class="ke-i__label">Picture</p><img class="ke-thumb" src="${esc(n.src)}" alt="">
        <button class="adm-btn adm-btn--dark" type="button" data-img="replace">Replace Picture</button>
        <label class="adm-field"><span>Description (for screen readers and Google)</span><input type="text" data-img="alt" value="${esc(n.getAttribute("alt") || "")}"></label>
        <p class="ke-i__label">Corners</p>${swatches("radius", [["", "Default"], ["0px", "Square"], ["12px", "Soft"], ["28px", "Round"], ["999px", "Circle"]], n.style.borderRadius || "")}
      </div>`;
    }
    const vid = n.tagName === "IFRAME" ? n : n.querySelector && n.querySelector(":scope > iframe");
    if (vid) {
      h += `<div class="ke-i__group"><p class="ke-i__label">Video</p><label class="adm-field"><span>YouTube link</span><input type="url" data-video value="https://youtu.be/${esc((vid.src.match(/embed\/([\w-]{11})/) || [])[1] || "")}"></label></div>`;
    }
    if (["INPUT", "TEXTAREA"].includes(n.tagName)) {
      h += `<div class="ke-i__group"><label class="adm-field"><span>Hint text inside the box</span><input type="text" data-attr="placeholder" value="${esc(n.getAttribute("placeholder") || "")}"></label></div>`;
    }

    if (n.parentElement === main) {
      const bg = classPick(n, "kc-bg-", ["cream", "white", "ink", "purple", "lilac"]);
      const w = classPick(n, "kc-w-", ["narrow", "normal", "wide", "full"]);
      const pt = classPick(n, "kc-pt-", ["0", "1", "2", "3", "4", "5"]);
      const pb = classPick(n, "kc-pb-", ["0", "1", "2", "3", "4", "5"]);
      const pat = classPick(n, "kc-pattern-", ["tr", "bl"]);
      const space = [["", "Default"], ["0", "None"], ["1", "XS"], ["2", "S"], ["3", "M"], ["4", "L"], ["5", "XL"]];
      h += `<div class="ke-i__group"><p class="ke-i__label">Background</p>${swatches("bg", [["", "Default"], ["cream", "Cream", "#F5F1EB"], ["white", "White", "#FFFFFF"], ["ink", "Black", "#121212"], ["purple", "Purple", "#2A1150"], ["lilac", "Lilac", "#EEE8F6"]], bg)}
        <div class="ke-row"><button class="adm-btn" type="button" data-bgimg="set">Background Picture</button>${n.style.backgroundImage ? '<button class="adm-link" type="button" data-bgimg="clear">Remove</button>' : ""}</div>
        <p class="ke-i__label">Content width</p>${swatches("w", [["", "Default"], ["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"], ["full", "Full"]], w)}
        <p class="ke-i__label">Space above</p>${swatches("pt", space, pt)}
        <p class="ke-i__label">Space below</p>${swatches("pb", space, pb)}
        <p class="ke-i__label">Square pattern</p>${swatches("pat", [["", "None"], ["tr", "Top right"], ["bl", "Bottom left"]], pat)}
        <p class="ke-i__label">Alignment</p>${swatches("center", [["", "Default"], ["1", "Centred"]], n.classList.contains("kc-center") ? "1" : "")}
        <label class="ke-check"><input type="checkbox" data-hide ${n.classList.contains("kc-hidden") ? "checked" : ""}> Hide this section on the website</label>
      </div>`;
    } else {
      const cs = doc.defaultView.getComputedStyle(n);
      h += `<div class="ke-i__group"><p class="ke-i__label">Size and spacing</p>
        <label class="ke-range"><span>Width</span><input type="range" min="10" max="100" value="${n.style.width ? px(n.style.width) : 100}" data-style="width" data-unit="%"><output>${n.style.width || "Auto"}</output></label>
        <label class="ke-range"><span>Space above</span><input type="range" min="0" max="160" value="${px(cs.marginTop)}" data-style="marginTop" data-unit="px"><output>${px(cs.marginTop)}px</output></label>
        <label class="ke-range"><span>Space below</span><input type="range" min="0" max="160" value="${px(cs.marginBottom)}" data-style="marginBottom" data-unit="px"><output>${px(cs.marginBottom)}px</output></label>
        <label class="ke-range"><span>Inner space</span><input type="range" min="0" max="120" value="${px(cs.paddingTop)}" data-style="padding" data-unit="px"><output>${px(cs.paddingTop)}px</output></label>
        ${n.tagName !== "IMG" && !host ? `<p class="ke-i__label">Box colour</p>${swatches("boxbg", [["", "Default"], ["#F5F1EB", "Cream", "#F5F1EB"], ["#FFFFFF", "White", "#FFFFFF"], ["#EFEFEF", "Grey", "#EFEFEF"], ["#121212", "Black", "#121212"], ["#EEE8F6", "Lilac", "#EEE8F6"]], n.style.backgroundColor ? rgbHex(n.style.backgroundColor) : "")}` : ""}
        <button class="adm-link" type="button" data-reset-style>Reset size, spacing and colours</button>
      </div>`;
    }
    el.insp.innerHTML = h;
  }
  function rgbHex(c) {
    const m = String(c).match(/\d+/g);
    return m && m.length >= 3 ? "#" + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("").toUpperCase() : c;
  }

  // keep the text selection in the canvas when pressing inspector buttons
  el.insp.addEventListener("mousedown", (e) => { if (e.target.closest("[data-cmd]")) e.preventDefault(); });

  el.insp.addEventListener("click", async (e) => {
    const t = e.target.closest("button, [data-crumb]");
    if (!t || !page) return;
    const n = sel;
    const d = t.dataset;
    if (d.crumb !== undefined) { const crumbs = []; for (let x = n; x && x !== main; x = x.parentElement) crumbs.unshift(x); select(crumbs[d.crumb]); return; }
    if (d.act) { act(d.act); return; }
    if (d.cmd) { textCommand(d.cmd); return; }
    if (d.loadHistory !== undefined || t.hasAttribute("data-ke-load-history")) { loadHistory(); return; }
    if (t.hasAttribute("data-ke-delete-page")) { deletePage(); return; }
    if (d.version) { if (!isDirty() || confirm("Load this earlier version? Your unpublished changes will be replaced.")) loadVersion(d.version); return; }
    if (!n) return;
    if (d.color !== undefined) n.style.color = d.color;
    else if (d.align !== undefined) n.style.textAlign = d.align;
    else if (d.radius !== undefined) n.style.borderRadius = d.radius;
    else if (d.boxbg !== undefined) n.style.backgroundColor = d.boxbg;
    else if (d.btn !== undefined) { const a = n.tagName === "A" ? n : n.closest("a"); ["dark", "outline", "white", "outline-white"].forEach((v) => a.classList.remove(`btn--${v}`)); a.classList.add(`btn--${d.btn}`); }
    else if (d.bg !== undefined) swapClass(n, "kc-bg-", ["cream", "white", "ink", "purple", "lilac"], d.bg);
    else if (d.w !== undefined) swapClass(n, "kc-w-", ["narrow", "normal", "wide", "full"], d.w);
    else if (d.pt !== undefined) swapClass(n, "kc-pt-", ["0", "1", "2", "3", "4", "5"], d.pt);
    else if (d.pb !== undefined) swapClass(n, "kc-pb-", ["0", "1", "2", "3", "4", "5"], d.pb);
    else if (d.pat !== undefined) swapClass(n, "kc-pattern-", ["tr", "bl"], d.pat);
    else if (d.center !== undefined) n.classList.toggle("kc-center", d.center === "1");
    else if (d.img === "replace") { pickImage((url) => { n.src = url; n.removeAttribute("srcset"); after(); }); return; }
    else if (d.bgimg === "set") { pickImage((url) => { n.style.backgroundImage = `url("${url}")`; n.style.backgroundSize = "cover"; n.style.backgroundPosition = "center"; after(); }); return; }
    else if (d.bgimg === "clear") { n.style.backgroundImage = ""; n.style.backgroundSize = ""; n.style.backgroundPosition = ""; }
    else if (t.hasAttribute("data-reset-style")) { ["width", "maxWidth", "marginTop", "marginBottom", "padding", "backgroundColor", "color", "textAlign", "fontSize", "borderRadius"].forEach((p) => { n.style[p] = ""; }); }
    else return;
    after();
  });
  function after() { snapshot(); renderInspector(); renderOutline(); placeBar(); }
  function swapClass(n, prefix, list, v) { list.forEach((x) => n.classList.remove(prefix + x)); if (v) n.classList.add(prefix + v); }

  el.insp.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.meta) { page.meta[t.dataset.meta] = t.value; page._metaDirty = true; if (t.dataset.meta === "title") $("[data-ke-title]").textContent = t.value || page.slug; setState(); return; }
    const n = sel; if (!n) return;
    if (t.dataset.style) {
      const v = `${t.value}${t.dataset.unit}`;
      if (t.dataset.style === "width") { n.style.width = v; n.style.maxWidth = "100%"; if (getComputedStyleSafe(n).display === "inline") n.style.display = "inline-block"; }
      else n.style[t.dataset.style] = v;
      t.nextElementSibling.textContent = v;
      placeBar();
    } else if (t.dataset.link) {
      const a = n.tagName === "A" ? n : n.closest("a");
      if (t.dataset.link === "href") a.setAttribute("href", t.value.trim() || "#");
      else if (t.checked) { a.target = "_blank"; a.rel = "noopener"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
    } else if (t.dataset.img === "alt") n.setAttribute("alt", t.value);
    else if (t.dataset.attr) n.setAttribute(t.dataset.attr, t.value);
    else if (t.hasAttribute("data-video")) {
      const id = youtubeId(t.value);
      if (!id) return;
      const f = n.tagName === "IFRAME" ? n : n.querySelector("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${id}`;
    } else if (t.hasAttribute("data-hide")) { n.classList.toggle("kc-hidden", t.checked); renderOutline(); }
    clearTimeout(el.insp._t);
    el.insp._t = setTimeout(() => snapshot(), 400);
  });
  el.insp.addEventListener("change", (e) => { if (e.target.dataset.style || e.target.hasAttribute("data-hide")) snapshot(); });
  const getComputedStyleSafe = (n) => doc.defaultView.getComputedStyle(n);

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

  function textCommand(cmd) {
    const ed = doc.activeElement && doc.activeElement.isContentEditable ? doc.activeElement : null;
    const host = sel && textHost(sel) === sel ? sel : null;
    if (!ed && host) { host.setAttribute("contenteditable", "true"); host.focus(); const r = doc.createRange(); r.selectNodeContents(host); const s = doc.getSelection(); s.removeAllRanges(); s.addRange(r); }
    const s = doc.getSelection();
    if (cmd === "bold" || cmd === "italic") doc.execCommand(cmd);
    else if (cmd === "plain") doc.execCommand("removeFormat");
    else if (cmd === "accent") {
      if (!s.rangeCount || s.isCollapsed) { toast("Select the words to make purple first."); return; }
      const r = s.getRangeAt(0);
      const span = doc.createElement("span");
      span.className = "kc-accent";
      try { r.surroundContents(span); } catch { span.appendChild(r.extractContents()); r.insertNode(span); }
    } else if (cmd === "link") {
      if (!s.rangeCount || s.isCollapsed) { toast("Select the words to link first."); return; }
      doc.execCommand("createLink", false, "#");
      const a = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).closest("a");
      snapshot();
      if (a) { (doc.activeElement || {}).blur?.(); select(a); setTimeout(() => { const f = $('[data-link="href"]', el.insp); if (f) { f.select(); f.focus(); } }, 50); }
      return;
    }
    snapshot();
  }

  /* Pictures: shrink big photos before they're stored */
  function pickImage(done) {
    el.file.value = "";
    el.file.onchange = () => {
      const f = el.file.files[0];
      if (!f) return;
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) { toast("Use a JPG, PNG, WebP or GIF picture.", true); return; }
      const reader = new FileReader();
      reader.onload = () => {
        if (f.type === "image/gif" || (f.type === "image/png" && f.size < 350_000)) { done(reader.result); return; }
        const img = new Image();
        img.onload = () => {
          const max = 1800;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          done(c.toDataURL("image/jpeg", 0.84));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    };
    el.file.click();
  }

  /* ---------------- History ---------------- */
  async function loadHistory() {
    const box = $("[data-ke-history]", el.insp);
    box.innerHTML = '<p class="adm-hint">Loading…</p>';
    try {
      const v = (await api(`/api/admin/pages?slug=${encodeURIComponent(page.slug)}&history=1`)).versions;
      box.innerHTML = v.length ? `<ul class="ke-versions">${v.map((x, i) => `<li><span><b>${new Date(x.date).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</b>${esc(x.message)}</span>${i === 0 ? '<small>Live now</small>' : `<button class="adm-link" type="button" data-version="${x.sha}">Load</button>`}</li>`).join("")}</ul><p class="adm-hint">Loading a version opens it here. Publish to put it back on the website.</p>` : '<p class="adm-hint">No earlier versions.</p>';
    } catch (e) { box.innerHTML = `<p class="adm-error">${esc(e.message)}</p>`; }
  }
  async function loadVersion(sha) {
    try {
      const d = await api(`/api/admin/pages?slug=${encodeURIComponent(page.slug)}&version=${sha}`);
      restore(d.content);
      page.meta = { ...page.meta, title: d.meta.title, description: d.meta.description };
      page._metaDirty = true;
      snapshot();
      renderInspector();
      toast("Earlier version loaded. Publish to put it live.");
    } catch (e) { toast(e.message, true); }
  }

  async function deletePage() {
    if (!confirm(`Delete the page “${page.meta.title}”? It will be removed from the website. You can’t undo this here.`)) return;
    try {
      await api(`/api/admin/pages?slug=${encodeURIComponent(page.slug)}`, { method: "DELETE" });
      localStorage.removeItem(draftKey());
      toast("Page deleted.");
      page._metaDirty = false; page.create = false; baseline = serialize();
      closeEditor();
    } catch (e) { toast(e.message, true); }
  }

  /* ---------------- Publish ---------------- */
  el.publish.addEventListener("click", async () => {
    if (!page) return;
    if (doc.activeElement && doc.activeElement.isContentEditable) doc.activeElement.blur();
    const content = serialize();
    el.publish.disabled = true;
    el.state.dataset.deploy = "1";
    el.state.textContent = "Publishing…";
    try {
      const r = await api("/api/admin/pages", { method: "PUT", body: JSON.stringify({ slug: page.slug, meta: page.meta, content, sha: page.sha, create: page.create }) });
      page.sha = r.sha;
      page.create = false;
      page._metaDirty = false;
      baseline = content;
      localStorage.removeItem(draftKey());
      $("[data-ke-url]").textContent = `/${page.slug}.html`;
      el.state.textContent = "Going live…";
      watchDeploy(r.commit);
    } catch (e) {
      delete el.state.dataset.deploy;
      toast(e.message, true);
      setState();
    }
  });
  function watchDeploy(commit, tries = 0) {
    clearTimeout(deployTimer);
    deployTimer = setTimeout(async () => {
      let state = "pending";
      try { state = (await api(`/api/admin/deploy?commit=${commit}`)).state; } catch { /* keep waiting */ }
      if (state === "success") {
        delete el.state.dataset.deploy;
        setState();
        el.state.innerHTML = `Live now · <a href="${esc(page ? page.slug : "")}.html" target="_blank" rel="noopener">View page</a>`;
        toast("Published. The page is live.");
      } else if (state === "failure") {
        delete el.state.dataset.deploy;
        el.state.textContent = "The website couldn’t update. Try again.";
        toast("The website build failed. Try publishing again.", true);
      } else if (tries < 40) {
        el.state.textContent = "Going live… (about a minute)";
        watchDeploy(commit, tries + 1);
      } else {
        delete el.state.dataset.deploy;
        el.state.textContent = "Published. It may take a few more minutes to show.";
      }
      if (page) el.publish.disabled = !isDirty();
    }, tries === 0 ? 8000 : 6000);
  }
})();
