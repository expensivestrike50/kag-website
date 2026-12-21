#!/usr/bin/env python3
"""Build the static site.

Each page's main content lives in _src/pages/<slug>.html and starts with a
metadata comment:

    <!--meta {"title": "Give", "css": "give", "layout": "default", "description": "..."} -->

private: true  -> no Coming Soon overlay, no main.js, noindex (admin pages).
layout: "default" wraps the content with the shared header, menu overlay and
footer; "bare" only adds <head> and scripts (used by the Attend Online player).

Pages can also be edited and published from the admin (Components tab): it commits
the page source and the built page to GitHub (api/_sitebuild.js mirrors this build),
so run `git pull` before editing locally.

Run:  python3 build.py      -> writes <slug>.html files at the site root.
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "_src"
PAGES = SRC / "pages"
PARTS = SRC / "partials"

# Set to False on launch day to remove the "Coming Soon" overlay from every page.
COMING_SOON = False

import time
VER = str(int(time.time()))  # cache-busting stamp for CSS/JS links

META_RE = re.compile(r"^\s*<!--meta\s+(\{.*?\})\s*-->\s*", re.S)


def read(p: pathlib.Path) -> str:
    return p.read_text(encoding="utf-8")


def build() -> None:
    head = read(PARTS / "head.html")
    header = read(PARTS / "header.html")
    footer = read(PARTS / "footer.html")
    built = []
    for src in sorted(PAGES.glob("*.html")):
        text = read(src)
        m = META_RE.match(text)
        meta = json.loads(m.group(1)) if m else {}
        content = text[m.end():] if m else text
        slug = src.stem
        title = meta.get("title", slug.replace("-", " ").title())
        full_title = "Kingdom Alignment Church" if slug == "index" else f"{title} | Kingdom Alignment Church"
        css = meta.get("css", slug)
        page_css = f'<link rel="stylesheet" href="assets/css/pages/{css}.css?v={VER}">' if (ROOT / "assets/css/pages" / f"{css}.css").exists() else ""
        h = (head.replace("{{title}}", full_title)
                 .replace("{{description}}", meta.get("description", "Kingdom Alignment Church. Carrying Heaven's Presence. Establishing Kingdom Order."))
                 .replace("{{page_css}}", page_css)
                 .replace("assets/css/base.css", f"assets/css/base.css?v={VER}")
                 .replace("assets/css/components.css", f"assets/css/components.css?v={VER}"))
        if meta.get("private"):  # admin pages: keep out of search engines
            h = h.replace("</head>", '  <meta name="robots" content="noindex, nofollow">\n</head>')
        body_class = meta.get("bodyClass", "")
        if meta.get("layout", "default") == "bare":
            body = content
        else:
            body = header + '\n<main id="main">\n' + content.strip() + "\n</main>\n" + footer
        classes = f"page-{slug} {body_class}".strip()
        html = (f'<!DOCTYPE html>\n<html lang="en">\n{h}\n<body class="{classes}">\n'
                + (read(PARTS / "coming-soon.html") + "\n" if COMING_SOON and not meta.get("private") else "")
                + body
                + ("" if meta.get("private") else f'\n<script src="assets/js/main.js?v={VER}" defer></script>\n')
                + "".join(f'<script src="assets/js/{s}?v={VER}" defer></script>\n' for s in meta.get("scripts", []))
                + "</body>\n</html>\n")
        (ROOT / f"{slug}.html").write_text(html, encoding="utf-8")
        built.append(slug)
    print(f"Built {len(built)} pages: {', '.join(built)}")


if __name__ == "__main__":
    build()
