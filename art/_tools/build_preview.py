"""Build art/preview.html: every family in light, dark and accent, live as real cursors.

Run:  python3 art/_tools/build_preview.py [--accent "#2F6BFF"]

The colour substitution here is a stand-in for the Static generator: it swaps
the three token hex values exactly as docs/art-style-guide.md section 7 says.
"""

import argparse
import base64
import html
import json
from pathlib import Path

ART = Path(__file__).resolve().parents[1]
FILL, KEY, ACCENT = "#111111", "#FFFFFF", "#2F6BFF"
DARK = "#111111"


def lum(hex_):
    def ch(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    h = hex_.lstrip("#")
    r, g, b = (ch(h[i:i + 2]) for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def variants(accent):
    key = "#FFFFFF" if contrast(accent, "#FFFFFF") >= contrast(accent, DARK) else DARK
    return {
        "light": {"fill": "#111111", "keyline": "#FFFFFF", "accent": accent},
        "dark": {"fill": "#FFFFFF", "keyline": "#111111", "accent": accent},
        "accent": {"fill": accent, "keyline": key, "accent": key},
    }, contrast(accent, key)


def recolour(svg, m):
    # Swap through placeholders so the mappings can't collide with each other.
    for tok, src in (("fill", FILL), ("keyline", KEY), ("accent", ACCENT)):
        svg = svg.replace(src, f"@@{tok}@@")
    for tok, dst in m.items():
        svg = svg.replace(f"@@{tok}@@", dst)
    return svg


def uri(svg):
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--accent", default=ACCENT)
    args = ap.parse_args()
    vmap, accent_ratio = variants(args.accent)

    css = []
    cards = {}  # pack -> [card html]
    fams = sorted(p for p in (ART / "families").iterdir() if (p / "meta.json").exists())
    for fdir in fams:
        meta = json.loads((fdir / "meta.json").read_text())
        fid = meta["id"]
        src = {s: (fdir / f"{fid}-{s}.svg").read_text() for s in ("normal", "hover")}
        hn = meta["states"]["normal"]["hotspot"]
        hh = meta["states"]["hover"]["hotspot"]
        panels = []
        for v, m in vmap.items():
            un, uh = uri(recolour(src["normal"], m)), uri(recolour(src["hover"], m))
            cls = f"c-{fid}-{v}"
            css.append(f'.{cls}{{cursor:url("{un}") {hn[0]} {hn[1]},default}}'
                       f'.{cls} .target{{cursor:url("{uh}") {hh[0]} {hh[1]},pointer}}')
            panels.append(
                f'<div class="panel {v} {cls}"><span class="vlabel">{v}</span>'
                f'<div class="art"><img src="{un}" width="32" height="32" alt="">'
                f'<img src="{uh}" width="32" height="32" alt=""></div>'
                f'<button class="target" type="button">Hover me</button></div>')
        light = vmap["light"]
        zoom = (f'<canvas class="px" width="32" height="32" data-src="{uri(recolour(src["normal"], light))}" '
                f'data-hx="{hn[0]}" data-hy="{hn[1]}"></canvas>'
                f'<canvas class="px" width="32" height="32" data-src="{uri(recolour(src["hover"], light))}" '
                f'data-hx="{hh[0]}" data-hy="{hh[1]}"></canvas>')
        pack = meta.get("pack", "other")
        cards.setdefault(pack, []).append(
            f'<article class="card" data-pack="{pack}"><header><h2>{html.escape(meta["name"])}</h2>'
            f'<code>{fid}</code></header>'
            f'<p class="notes">{html.escape(meta.get("notes", ""))} Hotspot {hn[0]} {hn[1]}.</p>'
            f'<div class="panels">{"".join(panels)}</div>'
            f'<div class="zoom"><span>1× pixels, magnified (normal, hover). Red mark is the hotspot.</span>{zoom}</div>'
            f'</article>')

    order = [k for k in PACK_ORDER if k in cards] + sorted(k for k in cards if k not in PACK_ORDER)
    total = sum(len(v) for v in cards.values())
    filters = [f'<button type="button" class="chip" data-filter="all" aria-pressed="true">All <span>{total}</span></button>']
    sections = []
    for k in order:
        label = PACK_LABELS.get(k, k.title())
        filters.append(f'<button type="button" class="chip" data-filter="{k}" aria-pressed="false">{label} <span>{len(cards[k])}</span></button>')
        sections.append(f'<section class="pack" data-pack="{k}"><h2 class="pack-title">{label}<small>{html.escape(PACK_NOTES.get(k, ""))}</small></h2>'
                        f'<div class="grid">{"".join(cards[k])}</div></section>')
    page = TEMPLATE.replace("/*CURSORS*/", "\n".join(css)).replace("<!--CARDS-->", "\n".join(sections))
    page = page.replace("<!--FILTERS-->", "".join(filters))
    page = page.replace("{{ACCENT}}", args.accent).replace("{{RATIO}}", f"{accent_ratio:.1f}")
    page = page.replace("{{COUNT}}", str(total))
    (ART / "preview.html").write_text(page)
    print(f"wrote {ART / 'preview.html'} ({total} families, accent keyline contrast {accent_ratio:.1f}:1)")


PACK_ORDER = ["core", "marks", "geometric", "pixel", "sketch", "playful", "duotone"]
PACK_LABELS = {"core": "Core arrows", "marks": "Marks", "geometric": "Geometric", "pixel": "Pixel",
               "sketch": "Sketch", "playful": "Playful", "duotone": "Duotone"}
PACK_NOTES = {
    "core": "Everyday pointers.",
    "marks": "Centred marks; hotspot in the middle.",
    "geometric": "Hover: outline around a light inside and an accent core.",
    "pixel": "2 px blocks and a stepped keyline. Hover grows by whole blocks.",
    "sketch": "Hand-drawn wobble. Hover fills in.",
    "playful": "Shapes for playful sites. Hover grows or adds a mark.",
    "duotone": "Accent core that grows on hover.",
}


TEMPLATE = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cursor Preview</title>
<style>
:root { --bg:#F4F4F2; --ink:#16181D; --muted:#5E6470; --card:#FFFFFF; --line:#E2E2DE; }
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif; }
main { max-width:1180px; margin:0 auto; padding:40px 16px 80px; }
h1 { font-size:28px; margin:0 0 6px; letter-spacing:-0.01em; }
.lede { color:var(--muted); margin:0 0 28px; max-width:70ch; }
.grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(520px,1fr)); gap:20px; }
@media (max-width:600px) { .grid { grid-template-columns:1fr; } }
.filters { display:flex; flex-wrap:wrap; gap:8px; margin:0 0 28px; position:sticky; top:0; padding:10px 0; background:var(--bg); z-index:1; }
.chip { font:inherit; font-size:13px; padding:6px 12px; border-radius:999px; border:1px solid var(--line); background:var(--card); color:var(--ink); }
.chip span { color:var(--muted); margin-left:4px; }
.chip[aria-pressed="true"] { background:var(--ink); color:var(--card); border-color:var(--ink); }
.chip[aria-pressed="true"] span { color:inherit; opacity:.7; }
.pack { margin:0 0 40px; }
.pack[hidden] { display:none; }
.pack-title { font-size:20px; margin:0 0 14px; display:flex; align-items:baseline; gap:12px; flex-wrap:wrap; }
.pack-title small { font-size:13px; font-weight:400; color:var(--muted); }
.card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px; }
.card header { display:flex; align-items:baseline; gap:10px; }
.card h2 { font-size:17px; margin:0; }
.card code { color:var(--muted); font-size:12px; }
.notes { color:var(--muted); font-size:13px; margin:4px 0 14px; }
.panels { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
.panel { position:relative; border-radius:10px; height:150px; display:flex; flex-direction:column;
         align-items:center; justify-content:center; gap:14px; }
.panel.light { background:#FFFFFF; border:1px solid var(--line); }
.panel.dark { background:#17181C; }
.panel.accent { background:linear-gradient(135deg,#E9E4DA,#B9C3CF); }
.vlabel { position:absolute; top:8px; left:10px; font-size:11px; text-transform:uppercase; letter-spacing:.06em; color:#8A8F99; }
.art { display:flex; gap:14px; }
.target { font:inherit; font-size:13px; padding:6px 12px; border-radius:8px; border:1px solid #C9CCD2; background:#F7F7F8; color:#16181D; }
.dark .target { background:#26282E; color:#EDEDED; border-color:#3A3D44; }
.zoom { display:flex; align-items:center; gap:12px; margin-top:14px; font-size:12px; color:var(--muted); }
.zoom span { flex:1; }
canvas.px { width:128px; height:128px; image-rendering:pixelated; border-radius:6px;
            background:repeating-conic-gradient(#C9CED6 0 25%, #DDE1E7 0 50%) 0 0/8px 8px; }
/*CURSORS*/
</style>
</head>
<body>
<main>
  <h1>Static cursors</h1>
  <p class="lede">{{COUNT}} families, drawn to the art style guide. Move over a panel to use the normal cursor, and over its button for hover.
  Accent is {{ACCENT}}; its keyline contrast is {{RATIO}}:1. Draft artwork, generated by <code>art/_tools/draw_families.py</code>.</p>
  <nav class="filters" aria-label="Filter by pack"><!--FILTERS--></nav>
<!--CARDS-->
</main>
<script>
document.querySelectorAll('.chip').forEach(function (chip) {
  chip.addEventListener('click', function () {
    var f = chip.dataset.filter;
    document.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
    document.querySelectorAll('.pack').forEach(function (s) { s.hidden = f !== 'all' && s.dataset.pack !== f; });
  });
});
document.querySelectorAll('canvas.px').forEach(function (cv) {
  var img = new Image();
  img.onload = function () {
    var ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0, 32, 32);
    ctx.fillStyle = 'rgba(225,29,72,0.9)';
    ctx.fillRect(+cv.dataset.hx, +cv.dataset.hy, 1, 1);
  };
  img.src = cv.dataset.src;
});
</script>
</body>
</html>
"""

if __name__ == "__main__":
    main()
