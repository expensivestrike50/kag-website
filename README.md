# Kingdom Alignment Church website

Static, responsive website built from the KAC Figma design. Plain HTML, CSS and a little JavaScript: no framework, no build server needed to host it.

## Structure

```
index.html, give.html, …        ← the finished pages (generated, these are what you host)
assets/css/base.css             ← brand tokens, header, menu, footer, buttons, forms
assets/css/pages/<page>.css     ← styles for one page
assets/js/main.js               ← menu, square pattern, chips/tabs, carousels, forms
assets/img/                     ← images and icons
_src/pages/<page>.html          ← the content of each page (edit these)
_src/partials/                  ← shared <head>, header + menu, footer (edit once, applies everywhere)
build.py                        ← assembles _src into the finished pages
```

## Editing

1. Change a page in `_src/pages/` (or the header/footer in `_src/partials/`).
2. Run `python3 build.py`.
3. Preview: `python3 -m http.server 8000` and open http://localhost:8000

## Deploying to GitHub Pages

```bash
cd BKPA_New
git init
git add .
git commit -m "KAC website"
git branch -M main
git remote add origin https://github.com/<your-account>/<repo-name>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
The site appears at `https://<your-account>.github.io/<repo-name>/` after a minute or two. A custom domain can be added on the same Pages screen.

## Backend (Vercel): Paystack giving and site forms

The `api/` folder holds small Vercel functions. Keys are read from environment variables and never live in the code.

| Endpoint | What it does |
|---|---|
| `POST /api/give/initialize` | Starts a Paystack payment for the Payment page (amount, fund, one-time or monthly). Monthly Partner gifts use a Paystack monthly plan for that amount, created automatically the first time. |
| `GET /api/give/verify?reference=` | Confirms a payment for the thank-you page. |
| `POST /api/paystack/webhook` | Paystack calls this after each payment. Checks Paystack's signature and emails a gift notification. |
| `POST /api/forms` | Emails form submissions: Contact, Prayer request, I'm New, Serve, School of Alignment, email sign-ups, MoMo gift notes. |

On a host without the backend (GitHub Pages, local preview) the forms still go to the thank-you page and the Paystack button says checkout is being set up, so nothing breaks before the move.

### Environment variables (Vercel > Project > Settings > Environment Variables)

See `.env.example` for the list:

- `PAYSTACK_SECRET_KEY`: from Paystack > Settings > API Keys & Webhooks. Start with `sk_test_...`, switch to `sk_live_...` to go live.
- `SITE_URL`: `https://www.kingdomalignmentchurch.com`
- `RESEND_API_KEY`, `FORMS_FROM_EMAIL`, `FORMS_TO_EMAIL`, optional `GIVING_TO_EMAIL`: email delivery through Resend (resend.com). Verify the sending domain in Resend first (it gives DNS records to add at Spaceship).

After changing a variable, redeploy so the functions pick it up.

### Moving the site to Vercel

1. In Vercel, **Add New > Project**, import the GitHub repo `expensivestrike50/kag-website`. Framework preset: **Other**. No build command (the built HTML is committed). Output directory: the repo root.
2. Add the environment variables above, then deploy. Test on the `*.vercel.app` address with Paystack **test** keys.
3. In Paystack, set the **Webhook URL** to `https://www.kingdomalignmentchurch.com/api/paystack/webhook` (and the Callback URL can stay empty; the site sends its own).
4. Vercel > Project > Settings > Domains: add `kingdomalignmentchurch.com` and `www.kingdomalignmentchurch.com`. At Spaceship (DNS), replace the GitHub Pages records with the ones Vercel shows (usually an `A` record `76.76.21.21` for the root and a `CNAME` `cname.vercel-dns.com` for `www`).
5. When the domain works on Vercel, turn off GitHub Pages for the repo.

Keep editing `_src/` and running `python3 build.py` as before; pushing to `main` redeploys on Vercel.

## CMS notes: Media › Message Series filter

The category chips on `media.html` filter the message thumbnails in the browser (`assets/js/media.js`). When the CMS renders this block, keep this markup:

- Wrapper: `<div class="mseries" data-filter-group>`.
- One chip per category: `<button class="mseries__chip" type="button" data-filter="prayer" aria-pressed="false">Prayer</button>`. The first chip is `data-filter="all"` with `is-active` and `aria-pressed="true"`.
- One link per message: `<a class="mseries__thumb" data-category="prayer" …>`. A message in several categories lists them all, separated by spaces: `data-category="prayer faith"`.
- Use the same lowercase slug in `data-filter` and `data-category` (`destiny-purpose`, `holy-spirit`, …). Labels can be anything.
- Keep `<p class="mseries__empty" data-filter-empty hidden>…</p>`; it shows when a category has no messages.
- `media.html?category=prayer` opens with that category selected. Messages added to the page after it loads are filtered too.

## Watch Live page (attend-online.html)

One page with the video and five tabs: Chat, Pray, Schedule, Notes, Testify (`attend-online.html#pray` etc. open a tab; `/live` redirects here).

**Going live.** The page reads its settings from `GET /api/live` (saved by the CMS) and falls back to `content/live.json`:

| Field | What it does |
|---|---|
| `status` | `"live"` plays the YouTube video on the page; `"offline"` shows the next service with a countdown |
| `youtube` | Any YouTube link (watch, live, youtu.be, embed) or the 11 character video id |
| `title`, `location`, `eyebrow`, `headline` | Text on the player |
| `replay` | "Watch the Latest Message" link while off air |
| `notes` | `title`, `speaker`, `scripture`, `points` (list) for the Notes tab |
| `recurring` | Regular times in GMT: `{ "name", "days": "daily" or ["sun","wed"], "time": "17:00", "where" }` |
| `events` | One-off events: `{ "name", "start": "2026-12-31T22:00:00Z", "where" }` |

Open pages check for new settings every 45 seconds, so they switch to the live video without a reload.

**For the CMS:** `PUT /api/live` with header `Authorization: Bearer <ADMIN_TOKEN>` and the whole settings object saves it. Chat messages sent with the same header show a Host badge.

**Storage (needed for chat, viewer count and saving prayer requests/testimonies).** In Vercel: Storage › Upstash for Redis › connect to this project. It adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Add `ADMIN_TOKEN` (a long random password) for the CMS.

| Endpoint | Purpose |
|---|---|
| `GET/POST /api/live/chat?room=` | Live chat. Room = the YouTube video id while live, `lobby` otherwise, so each broadcast starts a fresh chat. Name required, links blocked, 5 messages per 10s per person. |
| `POST /api/live/presence` | Viewer count ("12 watching") |
| `POST /api/forms` | `prayer-request` and `testimony` are saved to `kac:submissions` (for the CMS) and emailed when Resend is set up |

## Admin (CMS): /admin

Sign in at **/admin** with the `ADMIN_TOKEN` password (12 hour session, 5 tries per 15 minutes).

| Section | What it does |
|---|---|
| Live Service | Off air / Live switch, YouTube link (with preview), player text, replay link |
| Message Notes | Title, speaker, scripture and key points (add, edit, reorder, delete) |
| Schedule | Regular times (days + time in GMT) and special events |
| Live Chat | See the current chat, delete messages, reply as Host |
| Inbox | Prayer requests, testimonies and every website form; filter, delete, export CSV |

Live Service, Notes and Schedule are saved together with **Save & Publish** (PUT /api/live). Viewers pick changes up within about 45 seconds.
Admin endpoints: `/api/admin/login`, `/api/admin/logout`, `/api/admin/session`, `/api/admin/submissions`. Changing `ADMIN_TOKEN` in Vercel signs everyone out.

## Website editor: /admin > Components

Staff edit pages without code: click text to type, click pictures to replace them, change section background, width and spacing, add ready-made components (hero, banner, cards, steps, video, FAQ, call to action and more), create new pages from templates, restore earlier versions, and publish.

**How publishing works:** `PUT /api/admin/pages` commits the page source (`_src/pages/<slug>.html`) and the built page (`<slug>.html`, made by `api/_sitebuild.js`, which mirrors `build.py`) to GitHub in one commit. Vercel deploys it in about a minute. Uploaded pictures are saved to `assets/img/uploads/`. Every publish is a commit, so the full history is in git.

**Setup:** add `GITHUB_TOKEN` in Vercel: a fine-grained GitHub token limited to this repository with **Contents: Read and write**. Optional: `GITHUB_REPO` (default `expensivestrike50/kag-website`), `GITHUB_BRANCH` (default `main`).

**For developers:** the editor commits to `main`, so always `git pull` before editing locally. Component styles live in `assets/css/components.css` (`kc-*` classes). The admin and Watch Live pages can’t be edited in the editor. Only pages made in the editor can be deleted there.
