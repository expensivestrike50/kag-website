# Kingdom Alignment Global website

Static, responsive website built from the KAG Figma design. Plain HTML, CSS and a little JavaScript: no framework, no build server needed to host it.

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
git commit -m "KAG website"
git branch -M main
git remote add origin https://github.com/<your-account>/<repo-name>.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main / (root) → Save**.
The site appears at `https://<your-account>.github.io/<repo-name>/` after a minute or two. A custom domain can be added on the same Pages screen.

## Not connected yet

Forms (I'm New, Serve, Give Online, Contact, Prayer, School of Alignment) go to the thank-you page but do not send data anywhere yet. Connect them to a form service (for example Formspree or Netlify Forms) or a backend, and connect Give Online to a payment provider, before launch.
