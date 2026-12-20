# Brief: convert Figma pages to the KAC static site

You are converting pages of the Kingdom Alignment Church (KAC) website from Figma into a static,
responsive HTML/CSS site. The goal is a site that looks **exactly like the Figma design** at desktop
width (the Figma frames are 1920 wide, content column 1232) and adapts cleanly to tablet and phone.

## Figma
- fileKey: `onwY6C9bF6oQkll94oxyMd`
- sessionId: `b0fa23b9-e327-44de-884c-33d044db24e8` (pass on every Figma call)
- Before calling `get_design_context`, load the skill `figma:figma-design-to-code` with the Skill tool and
  follow it (pass `skillNames: "figma-design-to-code"`, `clientLanguages: "html,css,javascript"`,
  `clientFrameworks: "unknown"`).
- Large frames come back sparse: call `get_design_context` per visible section (section IDs are listed in
  your task). Call several sections in parallel in one message.
- Only build **visible** layers. Layers named "(hidden)" / "(old, hidden)" / "(v1, hidden)" are not part of the site.
- Each Figma page has its own Header and Footer: **skip them**, the build adds the shared ones.
- Do NOT modify the Figma file. Read-only (get_design_context, get_screenshot, get_metadata, download_assets).

## Project layout (root: /Users/tom/Desktop/Projects/BPKA/BKPA_New)
- `_src/pages/<slug>.html`: YOUR page content only (no <html>, <head>, header or footer). First line is a meta comment:
  `<!--meta {"title": "Give", "css": "give", "description": "One sentence."} -->`
  Use `"layout": "bare"` only for pages without the shared header/footer (Attend Online player).
- `assets/css/pages/<slug>.css`: YOUR page styles. Prefix classes with a short page prefix (e.g. `.give-…`) to avoid clashes.
- `assets/img/pages/<slug>/`: YOUR downloaded images/SVGs. Use descriptive file names (hero.jpg, icon-heart.svg…).
- `assets/js/<slug>.js`: only if the page needs extra behaviour; list it in meta `"scripts": ["<slug>.js"]`.
- Run `python3 build.py` from the root to generate `<slug>.html` at the root. It rebuilds every page; that is fine.
- **Do not edit shared files**: `assets/css/base.css`, `assets/js/main.js`, `_src/partials/*`, `build.py`.
  If you need something shared changed, say so in your final report.

## Shared building blocks (read assets/css/base.css and assets/js/main.js first)
- Layout: `.section` (position relative, overflow hidden), `.container` (1232 content), `.container-wide` (1420), `.bg-cream`, `.bg-white`.
- Type: `.eyebrow`, `.display`, `.h1`, `.h2`, `.h3`, `.lead`, `.body`, `.accent` (purple), `.tag` / `.tag--deep` (highlight box).
- Buttons: `.btn` + `.btn--dark` | `.btn--outline` | `.btn--white` | `.btn--outline-white` | `.btn--tile` (white rectangle on photo tiles), `.btn--sm`, `.btn--block`. Override sizes in page CSS when Figma differs.
- Forms: `.field`, `.input`, `.select`, `.textarea`. Forms that submit: `<form data-thanks="thank-you.html">` (main.js validates then goes to the thank-you page).
- FAQ: `<div class="accordion"><details><summary>Q</summary><div>A</div></details>…</div>`.
- Single-choice chips/tabs: wrapper `data-choice`, items `data-choice-item` (main.js toggles `.is-active`); tab panels: `data-tabs`, `data-tab="x"`, `data-panel="x"`.
- Carousels: wrapper `data-carousel`, buttons `data-prev` / `data-next`, scroller `data-track` (style the track yourself: `display:flex; overflow-x:auto; scroll-snap-type:x mandatory`).
- Square-grid corner pattern (brand signature, in Figma as "Background pattern — squares (corner)"): place inside a `.section` as
  `<div class="sq-pattern sq-pattern--tr" data-w="312" data-h="400" data-seed="7"></div>` (corners: tr, tl, br, bl).
  On cream use the default ink; on white add `data-ink="#1E1A2A" data-hi=".11"`. Match the corner and size seen in Figma.
  Hide patterns on small screens if they collide with content (`@media (max-width:760px){ .x .sq-pattern{display:none} }`).
- Optional `.reveal` class on blocks for a fade-up on scroll.
- Fonts: Figtree (Google Fonts) is loaded globally, weights 400–900.

## Fidelity rules
- Desktop (≥1280px wide) must match Figma: same copy, colours, font sizes/weights, spacing, radii, shadows, image crops, order.
- Use real HTML text, never screenshots of text. Images: download every visible image/SVG the design uses (curl -L the asset URLs
  `get_design_context` returns, or `download_assets` for a node) into `assets/img/pages/<slug>/`. Never leave figma.com URLs in code.
  Use `<img>` with `alt`, `loading="lazy"` (except the first hero image), and `object-fit: cover` with the same focal crop as Figma
  (`object-position`). Photos with a dark overlay: use a CSS gradient/overlay, not a baked image.
- Convert absolute positioning to flex/grid. No fixed pixel widths that break on small screens: use max-width + percentages.
- Responsive: at ≤1100px reduce paddings and let grids go 2 columns; at ≤760px stack to 1 column, scale headings with clamp(), keep tap
  targets ≥44px, no horizontal scrolling (check long words, tables, chip rows; let chip rows wrap or scroll inside their own box).
- Copy: keep the Figma text verbatim (including "Enroll" spelling). Do not add new copy except tiny accessibility labels.
- Interactions: tabs, chips, accordions, carousels, video/play buttons → make them work (link out or toggle). Buttons from Figma that
  navigate use the link map below. Forms → `data-thanks`.

## Link map (Figma page → file)
Homepage → index.html · Locations → locations.html · Worship & Word → worship-and-word.html · Give → give.html ·
Who We Are → who-we-are.html · Media → media.html · Our Beliefs → our-beliefs.html · Shop → shop.html ·
What to Expect → what-to-expect.html · About Missions / Missions → about-missions.html · Listen Now → listen-now.html ·
Attend Online / Watch Online / Watch Live → attend-online.html (tabs: #pray #schedule #notes #testify; settings in content/live.json or /api/live) ·
Get Connected → get-connected.html · I’m New → im-new.html · Serve / Start Serving → serve.html · Give Online / Give Now → give-online.html ·
Contact Us / Prayer request buttons → contact.html · Events / View All Events → events.html · Thank You → thank-you.html ·
School of Alignment / Enroll → school-of-alignment.html · Menu → the shared header menu (no page).
External: Spotify artist https://open.spotify.com/artist/3J3J00YwMv2jnRLlIhCch7 · YouTube https://youtube.com/@bpkaofficial ·
Instagram https://www.instagram.com/bpkaofficial · WhatsApp https://wa.me/233555567406 · Phone tel:+233555567406 · Email mailto:info@kingdombearer.com.
Anything else with no destination: use `href="#"` and list it in your report.

## Don’t
- Don’t use a browser (another agent is driving it). Verify by reading your code against the screenshots and by running build.py.
- Don’t invent facts (times, addresses, names). Keep Figma copy.
- Don’t touch other agents’ pages.

## Final report (short)
Pages done, files written, anything you could not match exactly, any `href="#"` placeholders, any shared-file changes you need.
