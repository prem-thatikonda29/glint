"""Draw the first-pass Static cursor families described in docs/art-style-guide.md.

Run:  python3 art/_tools/draw_families.py
Writes art/families/<id>/<id>-normal.svg, <id>-hover.svg and meta.json.

Every drawing follows the guide's two-layer construction: all keyline parts are
painted first, then all fill parts, using only the three token colours.
"""

import json
import math
from pathlib import Path

FILL, KEY, ACCENT = "#111111", "#FFFFFF", "#2F6BFF"
TOKEN = {"fill": FILL, "keyline": KEY, "accent": ACCENT}
ROOT = Path(__file__).resolve().parents[1] / "families"


def n(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s == "-0" else s


# ---------- geometry helpers ----------

def rounded_poly(points, radii):
    """Closed polygon path with per-vertex corner radius (0 = sharp)."""
    if isinstance(radii, (int, float)):
        radii = [radii] * len(points)
    count = len(points)
    segs = []
    for i, (px, py) in enumerate(points):
        r = radii[i]
        ax, ay = points[i - 1]
        bx, by = points[(i + 1) % count]
        if r <= 0:
            segs.append(("L", (px, py)))
            continue
        va = (ax - px, ay - py)
        vb = (bx - px, by - py)
        la, lb = math.hypot(*va), math.hypot(*vb)
        ua, ub = (va[0] / la, va[1] / la), (vb[0] / lb, vb[1] / lb)
        cos_t = max(-1.0, min(1.0, ua[0] * ub[0] + ua[1] * ub[1]))
        theta = math.acos(cos_t)
        d = min(r / math.tan(theta / 2), la / 2, lb / 2)
        p1 = (px + ua[0] * d, py + ua[1] * d)
        p2 = (px + ub[0] * d, py + ub[1] * d)
        segs.append(("C", (p1, (px, py), p2)))
    out = []
    for i, (kind, data) in enumerate(segs):
        if kind == "L":
            out.append(("M" if i == 0 else "L") + f"{n(data[0])} {n(data[1])}")
        else:
            p1, c, p2 = data
            out.append(("M" if i == 0 else "L") + f"{n(p1[0])} {n(p1[1])}")
            out.append(f"Q{n(c[0])} {n(c[1])} {n(p2[0])} {n(p2[1])}")
    return "".join(out) + "Z"


def poly(points):
    return rounded_poly(points, 0)


def polyline(points):
    return "M" + "L".join(f"{n(x)} {n(y)}" for x, y in points)


def rotate(points, deg, cx, cy):
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * ca - (y - cy) * sa, cy + (x - cx) * sa + (y - cy) * ca) for x, y in points]


def circle_path(cx, cy, r):
    return (f"M{n(cx - r)} {n(cy)}A{n(r)} {n(r)} 0 1 0 {n(cx + r)} {n(cy)}"
            f"A{n(r)} {n(r)} 0 1 0 {n(cx - r)} {n(cy)}Z")


def wobble(points, amp, seed, steps=4):
    """Hand-drawn outline: subdivide each edge and nudge points sideways,
    keeping every original vertex (and so the tip) exactly in place."""
    out = []
    count = len(points)
    k = 0
    for i in range(count):
        (x0, y0), (x1, y1) = points[i], points[(i + 1) % count]
        dx, dy = x1 - x0, y1 - y0
        length = math.hypot(dx, dy)
        nx, ny = -dy / length, dx / length
        out.append((x0, y0))
        for s in range(1, steps):
            t = s / steps
            off = amp * math.sin(seed + k * 2.39) * math.sin(math.pi * t)
            out.append((x0 + dx * t + nx * off, y0 + dy * t + ny * off))
            k += 1
    # Catmull-Rom through the points -> smooth cubic path
    m = len(out)
    d = f"M{n(out[0][0])} {n(out[0][1])}"
    for i in range(m):
        p0, p1, p2, p3 = out[i - 1], out[i], out[(i + 1) % m], out[(i + 2) % m]
        if (i + 1) % steps == 0 or i % steps == 0:
            # keep corners crisp: straight-ish handles at original vertices
            c1 = p1 if i % steps == 0 else (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
            c2 = p2 if (i + 1) % steps == 0 else (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        else:
            c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
            c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}"
    return d + "Z"


# ---------- parts ----------
# Each part knows how to paint its keyline layer and its fill layer.

def solid(d, token="fill", join="round", keyline=True):
    return {"kind": "solid", "d": d, "token": token, "join": join, "keyline": keyline}


def stroke(d, width=2, token="fill", keyline=True, join="round"):
    return {"kind": "stroke", "d": d, "w": width, "token": token, "keyline": keyline, "join": join}


def key_layer(p):
    if p["kind"] == "solid" and not p["keyline"]:
        return None
    if p["kind"] == "solid":
        extra = ' stroke-miterlimit="2"' if p["join"] == "miter" else ""
        return (f'<path d="{p["d"]}" fill="{KEY}" stroke="{KEY}" stroke-width="4" '
                f'stroke-linejoin="{p["join"]}"{extra}/>')
    if not p["keyline"]:
        return None
    return (f'<path d="{p["d"]}" fill="none" stroke="{KEY}" stroke-width="{n(p["w"] + 4)}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def fill_layer(p):
    c = TOKEN[p["token"]]
    if p["kind"] == "solid":
        return f'<path d="{p["d"]}" fill="{c}"/>'
    return (f'<path d="{p["d"]}" fill="none" stroke="{c}" stroke-width="{n(p["w"])}" '
            f'stroke-linecap="round" stroke-linejoin="{p["join"]}"/>')


def svg(parts, crisp=False):
    attrs = ' shape-rendering="crispEdges"' if crisp else ""
    keys = [k for k in (key_layer(p) for p in parts) if k]
    fills = [fill_layer(p) for p in parts]
    body = "\n  ".join(keys + fills)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"{attrs}>\n'
            f"  {body}\n</svg>\n")


# ---------- the families ----------

FAMILIES = []


def family(fid, name, archetype, corner, hotspot, normal, hover, crisp=False, notes="", pack=None):
    FAMILIES.append(dict(id=fid, name=name, archetype=archetype, corner=corner, pack=pack,
                         hotspot=hotspot, normal=normal, hover=hover, crisp=crisp, notes=notes))


# Classic arrow proportions shared by several families (tip at 4 4).
CLASSIC = [(4, 4), (4, 21), (8, 17.3), (10.8, 23.3), (13.6, 22.1), (10.9, 16.2), (16, 16.2)]

# 1. Bold arrow: chunky, rounded, 4.4 px tail. Hover adds an accent badge.
BOLD = [(4, 4), (4, 22), (8.2, 18.4), (10.6, 23.6), (15.4, 21.4), (13, 16.2), (18.6, 16.2)]
bold_d = rounded_poly(BOLD, [0, 1.5, 1, 1.5, 1.5, 1, 1.5])
family("bold-arrow", "Bold arrow", "arrow", "round", [4, 4],
       [solid(bold_d)],
       [solid(bold_d), solid(circle_path(22, 24, 3), "accent")],
       notes="Hover adds a click badge.")

# 2. Line arrow: open single-stroke glyph. Hover fills the head.
family("line-arrow", "Line arrow", "arrow", "round", [4, 4],
       [stroke(polyline([(4, 13), (4, 4), (13, 4)])), stroke(polyline([(4, 4), (21, 21)]))],
       [solid(poly([(4, 4), (4, 14), (14, 4)])), stroke(polyline([(8, 8), (21, 21)]))],
       notes="Hotspot is the centreline vertex of the head. Hover fills the head.")

# 3. Hollow arrow: outlined classic arrow. Hover fills the inside with accent.
HOLLOW = [(4, 4), (4, 22), (8.6, 18), (11.4, 24), (14.8, 22.5), (12.2, 16.8), (18, 16.8)]
family("hollow-arrow", "Hollow arrow", "arrow", "round", [4, 4],
       [stroke(poly(HOLLOW))],
       [solid(poly(HOLLOW), "accent"), stroke(poly(HOLLOW), keyline=False)],
       notes="Hover fills the outline with accent.")

# 4. Soft arrow: shorter, chubbier, 2 px corners. Hover tilts it around the tip.
SOFT = [(4, 4), (4, 20), (8, 16.5), (10.6, 22), (14, 20.5), (11.4, 15), (16.6, 15)]
soft_r = [0, 2, 1.5, 2, 2, 1.5, 2]
family("soft-arrow", "Soft arrow", "arrow", "soft", [4, 4],
       [solid(rounded_poly(SOFT, soft_r))],
       [solid(rounded_poly(rotate(SOFT, -16, 4, 4), soft_r))],
       notes="Hover tilts 16 degrees around the tip.")

# 5. Pixel arrow: 2 px blocks, stepped keyline. Hover adds a pixel badge.
PIXEL_MASK = [
    "X......",
    "XX.....",
    "XXX....",
    "XXXX...",
    "XXXXX..",
    "XXXXXX.",
    "XXXXXXX",
    "XX.XX..",
    "X..XX..",
    "....XX.",
]


def pixel_path(mask, ox=4, oy=4, size=2):
    """Outline the union of filled blocks as one rectilinear path."""
    cells = {(c, r) for r, row in enumerate(mask) for c, ch in enumerate(row) if ch == "X"}
    edges = {}
    for c, r in cells:
        for (x0, y0, x1, y1, nb) in [
            (c, r, c + 1, r, (c, r - 1)), (c + 1, r, c + 1, r + 1, (c + 1, r)),
            (c + 1, r + 1, c, r + 1, (c, r + 1)), (c, r + 1, c, r, (c - 1, r)),
        ]:
            if nb not in cells:
                if (x0, y0) in edges:
                    raise ValueError(f"pixel mask has blocks touching only at a corner near {(x0, y0)}")
                edges[(x0, y0)] = (x1, y1)
    loops = []
    while edges:
        start, nxt = next(iter(edges.items()))
        loop = [start]
        del edges[start]
        cur = nxt
        while cur != start:
            loop.append(cur)
            cur = edges.pop(cur)
        # drop collinear points
        pts = [p for i, p in enumerate(loop)
               if (loop[i - 1][0] - p[0]) * (loop[(i + 1) % len(loop)][1] - p[1])
               != (loop[i - 1][1] - p[1]) * (loop[(i + 1) % len(loop)][0] - p[0])]
        loops.append("M" + "L".join(f"{ox + x * size} {oy + y * size}" for x, y in pts) + "Z")
    return "".join(loops)


pix_d = pixel_path(PIXEL_MASK)
family("pixel-arrow", "Pixel arrow", "arrow", "sharp", [4, 4],
       [solid(pix_d, join="miter")],
       [solid(pix_d, join="miter"), solid(poly([(18, 20), (22, 20), (22, 24), (18, 24)]), "accent", join="miter")],
       crisp=True, notes="2 px blocks with a stepped keyline. Hover adds a pixel badge.")

# 6. Sketch arrow: wobbly outline. Hover becomes a wobbly solid.
# Shifted 1 px in: the wobble at the tip would otherwise push the keyline onto the outer pixel.
sketch_d = wobble([(x + 1, y + 1) for x, y in HOLLOW], 0.45, seed=1.3)
family("sketch-arrow", "Sketch arrow", "arrow", "round", [5, 5],
       [stroke(sketch_d)],
       [solid(sketch_d), stroke(sketch_d, keyline=False)],
       notes="Edges wobble, vertices stay exact. Hover fills it in.")

# 7. Design-tool arrow: slim asymmetric dart. Hover adds a selection handle.
DART = [(4, 4), (6.5, 22.5), (10, 15.3), (17.5, 15.5)]
dart_d = rounded_poly(DART, [0, 1, 1, 1])
family("design-arrow", "Design arrow", "arrow", "soft", [4, 4],
       [solid(dart_d)],
       [solid(dart_d), solid(poly([(18, 19), (23, 19), (23, 24), (18, 24)]), "accent", join="miter")],
       notes="Original dart pointer. Hover adds a square selection handle.")

# 8. Paper plane: symmetric notched dart with a crease. Hover adds speed lines.
PLANE = [(4, 4), (9, 24), (13, 13), (24, 9)]
plane_parts = [solid(rounded_poly(PLANE, [0, 1, 0.5, 1])),
               stroke(polyline([(8, 8), (12.2, 12.2)]), token="keyline", keyline=False)]
family("paper-plane", "Paper plane", "arrow", "soft", [4, 4],
       plane_parts,
       plane_parts + [stroke(polyline([(17, 21), (20.5, 24.5)]), token="accent"),
                      stroke(polyline([(21, 17), (24.5, 20.5)]), token="accent")],
       notes="Crease is drawn in the keyline colour. Hover adds two speed lines.")

# 9. Dot: small dot grows on hover.
family("dot", "Dot", "centered", "pill", [16, 16],
       [solid(circle_path(16, 16, 8))],
       [solid(circle_path(16, 16, 12))],
       notes="20 px, growing to 28 px.")

# 10. Ring: hollow circle that fills (and grows) on hover.
family("ring", "Ring", "centered", "pill", [16, 16],
       [stroke(circle_path(16, 16, 8))],
       [solid(circle_path(16, 16, 11))],
       notes="22 px ring, filling to a 26 px disc.")

# 11. Plus: plus mark gains a ring on hover.
def plus_mark(a):
    return polyline([(16 - a, 16), (16 + a, 16)]) + polyline([(16, 16 - a), (16, 16 + a)])


family("plus", "Plus", "centered", "round", [16, 16],
       [stroke(plus_mark(7))],
       # arms reach into the ring's inner keyline so there's no seam
       [stroke(circle_path(16, 16, 11)), stroke(plus_mark(6))],
       notes="20 px plus. Hover adds a 28 px ring.")

# 12. Asterisk: six-arm asterisk becomes a four-point accent sparkle.
ast = "".join(polyline([(16 + 7 * math.cos(math.radians(a)), 16 + 7 * math.sin(math.radians(a))),
                        (16 - 7 * math.cos(math.radians(a)), 16 - 7 * math.sin(math.radians(a)))])
              for a in (90, 30, -30))
spark = []
for i in range(8):
    a = math.radians(-90 + i * 45)
    r = 12 if i % 2 == 0 else 3.4
    spark.append((16 + r * math.cos(a), 16 + r * math.sin(a)))
family("asterisk", "Asterisk", "centered", "round", [16, 16],
       [stroke(ast)],
       [solid(poly(spark), "accent")],
       notes="20 px asterisk. Hover swaps to a 28 px four-point sparkle.")

# 13. Diamond: small solid diamond becomes an outlined diamond with a centre.
def diamond(h):
    return [(16, 16 - h), (16 + h, 16), (16, 16 + h), (16 - h, 16)]


family("diamond", "Diamond", "centered", "sharp", [16, 16],
       [solid(poly(diamond(8)))],
       # centre 5 so its keyline overlaps the outline's inner keyline (no hairline seam)
       [stroke(poly(diamond(11.5)), join="miter"), solid(poly(diamond(5)))],
       notes="20 px diamond. Hover outlines a 29 px diamond around a centre.")


# =====================================================================
# Catalog expansion (v0.2): 39 more families, grouped into packs.
# Each pack shares a look and a hover rule so the set stays consistent.
# =====================================================================

def scale(points, s, cx=16, cy=16):
    return [(cx + (x - cx) * s, cy + (y - cy) * s) for x, y in points]


def regular(n, r, cx=16, cy=16, start=-90):
    return [(cx + r * math.cos(math.radians(start + i * 360 / n)),
             cy + r * math.sin(math.radians(start + i * 360 / n))) for i in range(n)]


def star_points(n, r_out, r_in, cx=16, cy=16, start=-90):
    pts = []
    for i in range(2 * n):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(start + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def rounded_rect(x0, y0, x1, y1, r):
    return rounded_poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r)


def square_pts(h, cx=16, cy=16):
    return [(cx - h, cy - h), (cx + h, cy - h), (cx + h, cy + h), (cx - h, cy + h)]


def smooth_closed(points):
    """Fully smooth closed Catmull-Rom curve through the points."""
    m = len(points)
    d = f"M{n(points[0][0])} {n(points[0][1])}"
    for i in range(m):
        p0, p1, p2, p3 = points[i - 1], points[i], points[(i + 1) % m], points[(i + 2) % m]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}"
    return d + "Z"


def wobble_circle(r, amp, seed, cx=16, cy=16, count=10):
    pts = []
    for i in range(count):
        a = 2 * math.pi * i / count
        rr = r + amp * math.sin(seed + i * 2.39)
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return smooth_closed(pts)


def wobble_open(points, amp, seed, steps=3):
    """Hand-drawn open stroke: vertices stay exact, segments bow slightly."""
    out = [points[0]]
    k = 0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        dx, dy = x1 - x0, y1 - y0
        length = math.hypot(dx, dy)
        nx, ny = -dy / length, dx / length
        for s in range(1, steps):
            t = s / steps
            off = amp * math.sin(seed + k * 2.39) * math.sin(math.pi * t)
            out.append((x0 + dx * t + nx * off, y0 + dy * t + ny * off))
            k += 1
        out.append((x1, y1))
    d = f"M{n(out[0][0])} {n(out[0][1])}"
    for i in range(len(out) - 1):
        p0 = out[i - 1] if i > 0 else out[i]
        p1, p2 = out[i], out[i + 1]
        p3 = out[i + 2] if i + 2 < len(out) else p2
        c1 = p1 if i % steps == 0 else (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = p2 if (i + 1) % steps == 0 else (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f"C{n(c1[0])} {n(c1[1])} {n(c2[0])} {n(c2[1])} {n(p2[0])} {n(p2[1])}"
    return d


def mask(size, fn):
    c = (size - 1) / 2
    return ["".join("X" if fn(x - c, y - c) else "." for x in range(size)) for y in range(size)]


def pixel_centered(m):
    return pixel_path(m, ox=16 - len(m[0]), oy=16 - len(m))


def heart_d(s=1.0, cx=16, cy=16):
    # Base heart is 19 x 16.7, centred on (16, 15.15); scaled about its centre.
    raw = [("M", [(16, 23.5)]),
           ("C", [(9, 18.5), (6.5, 14.5), (6.5, 11.5)]), ("C", [(6.5, 8.7), (8.7, 6.8), (11.2, 6.8)]),
           ("C", [(13.2, 6.8), (15, 8), (16, 9.8)]), ("C", [(17, 8), (18.8, 6.8), (20.8, 6.8)]),
           ("C", [(23.3, 6.8), (25.5, 8.7), (25.5, 11.5)]), ("C", [(25.5, 14.5), (23, 18.5), (16, 23.5)])]
    out = ""
    for cmd, pts in raw:
        out += cmd + " ".join(f"{n(cx + (x - 16) * s)} {n(cy + (y - 15.15) * s)}" for x, y in pts)
    return out + "Z"


def crescent_d(r, cx=16, cy=16):
    """Crescent: outer circle r, bitten by a circle of 0.8r offset up-right."""
    r2 = 0.8 * r
    ox, oy = cx + 0.42 * r, cy - 0.32 * r
    d = math.hypot(ox - cx, oy - cy)
    a = (r * r - r2 * r2 + d * d) / (2 * d)
    h = math.sqrt(r * r - a * a)
    ux, uy = (ox - cx) / d, (oy - cy) / d
    mx, my = cx + a * ux, cy + a * uy
    p1 = (mx - h * uy, my + h * ux)
    p2 = (mx + h * uy, my - h * ux)
    return (f"M{n(p1[0])} {n(p1[1])}A{n(r)} {n(r)} 0 1 1 {n(p2[0])} {n(p2[1])}"
            f"A{n(r2)} {n(r2)} 0 1 0 {n(p1[0])} {n(p1[1])}Z")


def bracket(sx, sy, d, a):
    return polyline([(16 + sx * d, 16 + sy * (d - a)), (16 + sx * d, 16 + sy * d), (16 + sx * (d - a), 16 + sy * d)])


# ---------- core arrows (+6) ----------

family("chevron-arrow", "Chevron arrow", "arrow", "round", [4, 4],
       [stroke(polyline([(4, 19), (4, 4), (19, 4)]))],
       [stroke(polyline([(4, 19), (4, 4), (19, 4)])), stroke(polyline([(9, 17), (9, 9), (17, 9)]))],
       notes="Open corner chevron. Hover doubles it.", pack="core")

WEDGE = [(4, 4), (8.5, 23), (22, 13.5)]
wedge_d = rounded_poly(WEDGE, [0, 1, 1])
family("wedge-arrow", "Wedge arrow", "arrow", "soft", [4, 4],
       [solid(wedge_d)],
       [solid(wedge_d), stroke(polyline([(6.7, 15.4), (14.8, 9.7)]), token="keyline", keyline=False)],
       notes="Plain wedge, no tail. Hover cuts a notch across it.", pack="core")

SHARP = [(4, 4), (4, 22), (8.5, 17.8), (11.8, 24.6), (14.4, 23.4), (11.2, 16.8), (17.2, 16.8)]
family("sharp-arrow", "Sharp arrow", "arrow", "sharp", [4, 4],
       [solid(poly(SHARP))],
       [solid(poly(SHARP)), stroke(polyline([(14, 7), (18, 5)])), stroke(polyline([(16, 11), (20, 10)]))],
       notes="Crisp classic arrow. Hover adds two click ticks.", pack="core")

# Teardrop: tip at 4 4, round body r 8 centred on 14.5 14.5 (tangent points computed).
drop_d = "M4 4L16.22 6.69A8 8 0 1 1 6.69 16.22Z"
family("teardrop", "Teardrop", "arrow", "pill", [4, 4],
       [solid(drop_d)],
       [solid(drop_d), solid(circle_path(14.5, 14.5, 3.2), "accent")],
       notes="Pointed drop. Hover adds an accent eye.", pack="core")

SLIM = [(4, 4), (4, 22), (7.4, 18.8), (9.8, 24), (12, 23), (9.6, 17.8), (14, 17.8)]
slim_r = [0, 1, 0.5, 1, 1, 0.5, 1]
family("slim-arrow", "Slim arrow", "arrow", "soft", [4, 4],
       [solid(rounded_poly(SLIM, slim_r))],
       [solid(rounded_poly(rotate(SLIM, -12, 4, 4), slim_r))],
       notes="Tall, narrow arrow. Hover tilts 12 degrees around the tip.", pack="core")

HEAD = [CLASSIC[0], CLASSIC[1], CLASSIC[2], CLASSIC[5], CLASSIC[6]]
family("head-arrow", "Head arrow", "arrow", "soft", [4, 4],
       [solid(rounded_poly(HEAD, [0, 1, 0.5, 0.5, 1]))],
       [solid(rounded_poly(CLASSIC, [0, 1, 0.5, 1, 1, 0.5, 1]))],
       notes="Arrowhead only. Hover grows the tail.", pack="core")

# ---------- marks (+4) ----------

family("target", "Target", "centered", "pill", [16, 16],
       [stroke(circle_path(16, 16, 6)), solid(circle_path(16, 16, 2))],
       [stroke(circle_path(16, 16, 10)), solid(circle_path(16, 16, 3))],
       notes="Bullseye. Hover opens the ring to 26 px.", pack="marks")

xm = lambda a: polyline([(16 - a, 16 - a), (16 + a, 16 + a)]) + polyline([(16 + a, 16 - a), (16 - a, 16 + a)])
family("x-mark", "X mark", "centered", "round", [16, 16],
       [stroke(xm(5.5))],
       [stroke(circle_path(16, 16, 11)), stroke(xm(5))],
       notes="Hover adds a 28 px ring.", pack="marks")

family("corners", "Corners", "centered", "round", [16, 16],
       [stroke(bracket(sx, sy, 7, 4)) for sx in (-1, 1) for sy in (-1, 1)],
       [stroke(bracket(sx, sy, 10, 4)) for sx in (-1, 1) for sy in (-1, 1)] + [solid(circle_path(16, 16, 2))],
       notes="Selection brackets. Hover spreads them and adds a centre dot.", pack="marks")

family("capsule", "Capsule", "centered", "pill", [16, 16],
       [solid(rounded_rect(7, 11.5, 25, 20.5, 4.5))],
       [solid(rounded_rect(3, 9.5, 29, 22.5, 6.5))],
       notes="Horizontal pill, 22 px. Hover stretches to 30 px.", pack="marks")

# ---------- geometric pack (+6): hover = outline around a keyline-coloured inside and an accent core ----------
# The solid inside avoids the hairline seams a see-through gap leaves at this size.

family("square", "Square", "centered", "round", [16, 16],
       [solid(rounded_poly(square_pts(7), 3))],
       [solid(rounded_poly(square_pts(11), 3), "keyline", keyline=False), stroke(rounded_poly(square_pts(11), 3)),
        solid(rounded_poly(square_pts(3), 1), "accent")],
       notes="Geometric pack.", pack="geometric")

family("triangle", "Triangle", "centered", "sharp", [16, 16],
       [solid(rounded_poly(regular(3, 9.5), 1))],
       [solid(rounded_poly(regular(3, 12.5, start=90), 1))],
       notes="Geometric pack. Too small for a core, so hover flips and grows instead.", pack="geometric")

family("hexagon", "Hexagon", "centered", "sharp", [16, 16],
       [solid(rounded_poly(regular(6, 9, start=0), 1))],
       [solid(poly(regular(6, 12, start=0)), "keyline", keyline=False), stroke(poly(regular(6, 12, start=0)), join="miter"),
        solid(poly(regular(6, 3, start=0)), "accent")],
       notes="Geometric pack.", pack="geometric")

KITE = [(4, 4), (20, 9), (21.5, 21.5), (9, 20)]
kite_c = (sum(p[0] for p in KITE) / 4, sum(p[1] for p in KITE) / 4)
family("kite", "Kite", "arrow", "sharp", [4, 4],
       [solid(rounded_poly(KITE, [0, 1, 1, 1]))],
       [solid(poly(KITE), "keyline", keyline=False), stroke(poly(KITE)), solid(poly(scale(KITE, 0.3, *kite_c)), "accent")],
       notes="Geometric pack. Pointer with the tip at 4 4.", pack="geometric")

quad = lambda o, h: [solid(rounded_poly(square_pts(h, 16 + sx * o, 16 + sy * o), 1)) for sx in (-1, 1) for sy in (-1, 1)]
family("quad", "Quad", "centered", "round", [16, 16],
       quad(4, 3),
       quad(7, 3) + [solid(rounded_poly(square_pts(2), 0.5), "accent")],
       notes="Geometric pack. Hover spreads the four squares around an accent core.", pack="geometric")

sat = (16 + 9 * math.cos(math.radians(-45)), 16 + 9 * math.sin(math.radians(-45)))
family("orbit", "Orbit", "centered", "pill", [16, 16],
       [solid(circle_path(16, 16, 6)), solid(circle_path(sat[0], sat[1], 2.5))],
       [stroke(circle_path(16, 16, 9)), solid(circle_path(sat[0], sat[1], 3), "accent")],
       notes="Geometric pack. Planet and moon; hover opens the planet into an orbit.", pack="geometric")

# ---------- pixel pack (+5): 2 px blocks, hover grows by whole blocks ----------

PIX = dict(join="miter")
family("pixel-plus", "Pixel plus", "centered", "sharp", [16, 16],
       [solid(pixel_centered(mask(9, lambda x, y: abs(x) <= 1 or abs(y) <= 1)), **PIX)],
       [solid(pixel_centered(mask(13, lambda x, y: abs(x) <= 1 or abs(y) <= 1)), **PIX)],
       crisp=True, notes="Pixel pack. 18 px, hover 26 px.", pack="pixel")

family("pixel-diamond", "Pixel diamond", "centered", "sharp", [16, 16],
       [solid(pixel_centered(mask(9, lambda x, y: abs(x) + abs(y) <= 4)), **PIX)],
       [solid(pixel_centered(mask(13, lambda x, y: 5 <= abs(x) + abs(y) <= 6 or abs(x) + abs(y) <= 1)), **PIX)],
       crisp=True, notes="Pixel pack. Hover outlines a larger diamond.", pack="pixel")

family("pixel-square", "Pixel square", "centered", "sharp", [16, 16],
       [solid(pixel_centered(mask(9, lambda x, y: max(abs(x), abs(y)) <= 4 and not (abs(x) == 4 and abs(y) == 4))), **PIX)],
       [solid(pixel_centered(mask(13, lambda x, y: (max(abs(x), abs(y)) in (5, 6) and not (abs(x) == 6 and abs(y) == 6))
                                  or max(abs(x), abs(y)) <= 1)), **PIX)],
       crisp=True, notes="Pixel pack. Hover outlines a larger square.", pack="pixel")

family("pixel-x", "Pixel X", "centered", "sharp", [16, 16],
       [solid(pixel_centered(mask(9, lambda x, y: abs(x - y) <= 1 or abs(x + y) <= 1)), **PIX)],
       [solid(pixel_centered(mask(13, lambda x, y: abs(x - y) <= 1 or abs(x + y) <= 1)), **PIX)],
       crisp=True, notes="Pixel pack. 18 px, hover 26 px.", pack="pixel")

PIX_L = ["".join("X" if (x < 2 or y < 2) else "." for x in range(9)) for y in range(9)]
_stair = {(i, i) for i in range(2, 9)} | {(i + 1, i) for i in range(2, 8)}
PIX_L_HOVER = ["".join("X" if (x < 2 or y < 2 or (x, y) in _stair) else "." for x in range(9)) for y in range(9)]
family("pixel-chevron", "Pixel chevron", "arrow", "sharp", [4, 4],
       [solid(pixel_path(PIX_L), **PIX)],
       [solid(pixel_path(PIX_L_HOVER), **PIX)],
       crisp=True, notes="Pixel pack. Corner pointer; hover adds a stepped shaft.", pack="pixel")

# ---------- sketch pack (+5): wobbly outlines that fill in on hover ----------

family("sketch-circle", "Sketch circle", "centered", "round", [16, 16],
       [stroke(wobble_circle(8, 0.6, 0.7))],
       [solid(wobble_circle(11, 0.7, 0.7)), stroke(wobble_circle(11, 0.7, 0.7), keyline=False)],
       notes="Sketch pack.", pack="sketch")

family("sketch-square", "Sketch square", "centered", "round", [16, 16],
       [stroke(wobble(square_pts(7.5), 0.5, seed=2.1))],
       [solid(wobble(square_pts(11), 0.6, seed=2.1)), stroke(wobble(square_pts(11), 0.6, seed=2.1), keyline=False)],
       notes="Sketch pack.", pack="sketch")

sk_plus = lambda a, s: [stroke(wobble_open([(16 - a, 16), (16 + a, 16)], 0.6, s)),
                        stroke(wobble_open([(16, 16 - a), (16, 16 + a)], 0.6, s + 1))]
family("sketch-plus", "Sketch plus", "centered", "round", [16, 16],
       sk_plus(7, 0.4),
       [stroke(wobble_circle(11, 0.6, 1.9))] + sk_plus(6, 0.4),
       notes="Sketch pack. Hover circles it.", pack="sketch")

sk_x = lambda a, s: [stroke(wobble_open([(16 - a, 16 - a), (16 + a, 16 + a)], 0.6, s)),
                     stroke(wobble_open([(16 + a, 16 - a), (16 - a, 16 + a)], 0.6, s + 1))]
family("sketch-x", "Sketch X", "centered", "round", [16, 16],
       sk_x(5.5, 1.1),
       [stroke(wobble_circle(11, 0.6, 3.1))] + sk_x(5, 1.1),
       notes="Sketch pack. Hover circles it.", pack="sketch")

family("sketch-chevron", "Sketch chevron", "arrow", "round", [5, 5],
       [stroke(wobble_open([(5, 20), (5, 5), (20, 5)], 0.6, 0.9))],
       [stroke(wobble_open([(5, 20), (5, 5), (20, 5)], 0.6, 0.9)),
        stroke(wobble_open([(10, 18), (10, 10), (18, 10)], 0.5, 2.2))],
       notes="Sketch pack. Hover doubles it.", pack="sketch")

# ---------- playful pack (+8) ----------

bubble = [solid(poly([(4, 4), (13.5, 9), (9, 13.5)])), solid(rounded_rect(8, 8, 26, 21, 5))]
family("bubble", "Bubble", "arrow", "pill", [4, 4],
       bubble,
       bubble + [solid(circle_path(x, 14.5, 1.3), "accent", keyline=False) for x in (12.5, 17, 21.5)],
       notes="Playful pack. Speech bubble with its tail at the hotspot; hover shows typing dots.", pack="playful")

cloud = [solid(circle_path(11, 18.25, 4)), solid(circle_path(16, 14.25, 5.5)), solid(circle_path(21, 17.75, 4)),
         solid(rounded_rect(7.5, 16.25, 24.5, 22.25, 3))]
family("cloud", "Cloud", "centered", "pill", [16, 16],
       cloud,
       [solid(circle_path(22.5, 9.5, 4.5), "accent")] + cloud,
       notes="Playful pack. Hover brings out an accent sun.", pack="playful")

blob_pts = lambda r, amp, rot: [(16 + (r + amp * math.sin(i * 2.1 + 0.6)) * math.cos(math.radians(rot + i * 360 / 7)),
                                 16 + (r + amp * math.sin(i * 2.1 + 0.6)) * math.sin(math.radians(rot + i * 360 / 7)))
                                for i in range(7)]
family("blob", "Blob", "centered", "pill", [16, 16],
       [solid(smooth_closed(blob_pts(8.5, 1.2, 0)))],
       [solid(smooth_closed(blob_pts(11.5, 1.0, 40)))],
       notes="Playful pack. Organic shape that swells and turns on hover.", pack="playful")

petals = lambda dist, r, rot: [solid(circle_path(16 + dist * math.cos(math.radians(rot + k * 90)),
                                                 16 + dist * math.sin(math.radians(rot + k * 90)), r)) for k in range(4)]
family("petal", "Petal", "centered", "pill", [16, 16],
       petals(5, 4, 0) + [solid(circle_path(16, 16, 3))],
       petals(6.5, 5, 45) + [solid(circle_path(16, 16, 3), "accent")],
       notes="Playful pack. Hover turns the flower and opens an accent centre.", pack="playful")

family("star", "Star", "centered", "round", [16, 16],
       [solid(rounded_poly(star_points(5, 10, 4.4, cy=16.8), 0.6))],
       [solid(rounded_poly(rotate(star_points(5, 13, 5.7), 15, 16, 16), 0.6), "accent")],
       notes="Playful pack. Hover grows, tilts and turns accent.", pack="playful")

family("heart", "Heart", "centered", "pill", [16, 16],
       [solid(heart_d(1.0))],
       [solid(heart_d(1.3), "accent")],
       notes="Playful pack. Hover grows and turns accent.", pack="playful")

BOLT = [(17, 6), (10.5, 17), (15.5, 17), (13.5, 26), (21.5, 14.5), (16.5, 14.5), (19.5, 6)]
family("bolt", "Bolt", "centered", "sharp", [16, 16],
       [solid(rounded_poly(scale(BOLT, 0.85), 0.5))],
       [solid(rounded_poly(scale(BOLT, 1.12), 0.5), "accent")],
       notes="Playful pack. Hover grows and turns accent.", pack="playful")

family("moon", "Moon", "centered", "pill", [16, 16],
       [solid(crescent_d(9.5))],
       [solid(crescent_d(12.5)), solid(poly(star_points(4, 3.6, 1.2, cx=20.5, cy=12)), "accent")],
       notes="Playful pack. Hover grows and adds an accent sparkle.", pack="playful")

# ---------- duotone pack (+5): fill body with an accent core that grows on hover ----------

duo_core = [(6.2, 10), (6.2, 14.4), (10.6, 14.4)]
family("duo-arrow", "Duotone arrow", "arrow", "soft", [4, 4],
       [solid(rounded_poly(CLASSIC, [0, 1, 0.5, 1, 1, 0.5, 1])), solid(poly(duo_core), "accent", keyline=False)],
       [solid(poly(CLASSIC), "accent"), stroke(poly(CLASSIC), keyline=False)],
       notes="Duotone pack. Hover turns the body accent with a fill rim.", pack="duotone")

family("duo-dot", "Duotone dot", "centered", "pill", [16, 16],
       [solid(circle_path(16, 16, 8)), solid(circle_path(16, 16, 3), "accent", keyline=False)],
       [solid(circle_path(16, 16, 11)), solid(circle_path(16, 16, 7), "accent", keyline=False)],
       notes="Duotone pack.", pack="duotone")

family("duo-diamond", "Duotone diamond", "centered", "sharp", [16, 16],
       [solid(poly(diamond(8))), solid(poly(diamond(3.5)), "accent", keyline=False)],
       [solid(poly(diamond(11.5))), solid(poly(diamond(7)), "accent", keyline=False)],
       notes="Duotone pack.", pack="duotone")

family("duo-square", "Duotone square", "centered", "round", [16, 16],
       [solid(rounded_poly(square_pts(7), 3)), solid(rounded_poly(square_pts(3), 1), "accent", keyline=False)],
       [solid(rounded_poly(square_pts(10.5), 3)), solid(rounded_poly(square_pts(7), 2), "accent", keyline=False)],
       notes="Duotone pack.", pack="duotone")

family("duo-star", "Duotone star", "centered", "round", [16, 16],
       [solid(rounded_poly(star_points(5, 10, 4.4, cy=16.8), 0.6)), solid(circle_path(16, 16.8, 2.4), "accent", keyline=False)],
       [solid(rounded_poly(rotate(star_points(5, 13, 5.7), 15, 16, 16), 0.6)), solid(circle_path(16, 16, 4.6), "accent", keyline=False)],
       notes="Duotone pack.", pack="duotone")

# Packs for the first 13 families.
FIRST_PACKS = {
    "bold-arrow": "core", "line-arrow": "core", "hollow-arrow": "core", "soft-arrow": "core",
    "design-arrow": "core", "paper-plane": "core", "pixel-arrow": "pixel", "sketch-arrow": "sketch",
    "dot": "marks", "ring": "marks", "plus": "marks", "asterisk": "marks", "diamond": "marks",
}
for _f in FAMILIES:
    _f["pack"] = _f["pack"] or FIRST_PACKS[_f["id"]]


def main():
    for f in FAMILIES:
        out = ROOT / f["id"]
        out.mkdir(parents=True, exist_ok=True)
        (out / f"{f['id']}-normal.svg").write_text(svg(f["normal"], f["crisp"]))
        (out / f"{f['id']}-hover.svg").write_text(svg(f["hover"], f["crisp"]))
        meta = {
            "id": f["id"], "name": f["name"], "set": "static",
            "archetype": f["archetype"], "corner": f["corner"], "pack": f["pack"],
            "states": {"normal": {"hotspot": f["hotspot"]}, "hover": {"hotspot": f["hotspot"]}},
            "notes": f["notes"], "author": "draft (generated by art/_tools/draw_families.py)",
        }
        (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    print(f"wrote {len(FAMILIES)} families to {ROOT}")


if __name__ == "__main__":
    main()
