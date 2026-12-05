#!/usr/bin/env python3
"""Renders the Swarr logo (assets/swarr-logo.svg) into every default icon of an apktool `res/` folder.

    python3 tools/make_logo_icons.py <path-to-res> [--svg assets/swarr-logo.svg]

Handles the SVG subset used by the logo: one <rect> (fill, rx) and one stroked <path> (M/L/C/S, absolute or relative).
Writes: adaptive foreground + monochrome layers, legacy square/round icons, static icon, in-app logo (drawable/icon.png,
ic_launcher_nobg.png), notification + quick-settings glyphs, and the colour resources the default icon uses.
"""
import argparse, os, re, sys, xml.etree.ElementTree as ET
from PIL import Image, ImageDraw

SS = 4
DENS = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

def hexrgb(h):
    h = h.lstrip("#"); h = "".join(c * 2 for c in h) if len(h) == 3 else h
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def parse_path(d, steps=160):
    toks = re.findall(r"[MmLlCcSsZz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    pts, i, cmd, cur, start, last_c2 = [], 0, None, (0.0, 0.0), (0.0, 0.0), None
    num = lambda: float(toks[num.i]) if True else 0
    def take(n):
        nonlocal i
        v = [float(t) for t in toks[i:i + n]]; i += n; return v
    def bez(p0, p1, p2, p3):
        for k in range(1, steps + 1):
            t = k / steps; u = 1 - t
            pts.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                        u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))
    while i < len(toks):
        if re.match(r"[A-Za-z]", toks[i]): cmd = toks[i]; i += 1
        rel = cmd.islower(); c = cmd.upper()
        if c == "M":
            x, y = take(2); cur = (cur[0] + x, cur[1] + y) if rel else (x, y); start = cur; pts.append(cur); cmd = "l" if rel else "L"; last_c2 = None
        elif c == "L":
            x, y = take(2); cur = (cur[0] + x, cur[1] + y) if rel else (x, y); pts.append(cur); last_c2 = None
        elif c == "C":
            v = take(6); o = cur if rel else (0, 0)
            p1, p2, p3 = (o[0] + v[0], o[1] + v[1]), (o[0] + v[2], o[1] + v[3]), (o[0] + v[4], o[1] + v[5])
            bez(cur, p1, p2, p3); cur, last_c2 = p3, p2
        elif c == "S":
            v = take(4); o = cur if rel else (0, 0)
            p1 = (2 * cur[0] - last_c2[0], 2 * cur[1] - last_c2[1]) if last_c2 else cur
            p2, p3 = (o[0] + v[0], o[1] + v[1]), (o[0] + v[2], o[1] + v[3])
            bez(cur, p1, p2, p3); cur, last_c2 = p3, p2
        elif c == "Z": pts.append(start); cur = start
        else: sys.exit("unsupported path command " + cmd)
    return pts

class Logo:
    def __init__(self, svg):
        r = ET.parse(svg).getroot(); ns = {"s": "http://www.w3.org/2000/svg"}
        self.vb = float(r.get("viewBox").split()[2])
        rect, path = r.find("s:rect", ns), r.find("s:path", ns)
        self.bg = hexrgb(rect.get("fill")); self.rx = float(rect.get("rx", 0))
        self.fg = hexrgb(path.get("stroke")); self.sw = float(path.get("stroke-width"))
        self.pts = parse_path(path.get("d"))

    def wave(self, size, k, ox, oy, color):
        """Wave stroke only, on a transparent size x size canvas. k = px per viewBox unit, (ox, oy) = px offset."""
        S = size * SS; im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
        P = [((x * k + ox) * SS, (y * k + oy) * SS) for x, y in self.pts]; r = self.sw * k * SS / 2
        for x, y in P:  # stamp round dots along the dense polyline: smooth edges, round caps and joins
            d.ellipse([x - r, y - r, x + r, y + r], fill=(*color, 255))
        return im.resize((size, size), Image.LANCZOS)

    def full(self, size, shape="square"):
        S = size * SS; bg = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(bg)
        if shape == "round": d.ellipse([0, 0, S - 1, S - 1], fill=(*self.bg, 255))
        else: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=self.rx / self.vb * S, fill=(*self.bg, 255))
        out = bg.resize((size, size), Image.LANCZOS)
        out.alpha_composite(self.wave(size, size / self.vb, 0, 0, self.fg)); return out

    def layer(self, size, color=None, span=76):  # adaptive layer: viewBox mapped to `span` of 108 units, centred
        k = size * span / 108 / self.vb; o = (size - self.vb * k) / 2
        return self.wave(size, k, o, o, color or self.fg)

    def glyph(self, size, color=(255, 255, 255)):  # wave only, centred, filling ~78% of the canvas
        xs = [p[0] for p in self.pts]; ys = [p[1] for p in self.pts]
        bw, bh = max(xs) - min(xs) + self.sw, max(ys) - min(ys) + self.sw
        k = size * 0.78 / max(bw, bh)
        ox = size / 2 - ((min(xs) + max(xs)) / 2) * k; oy = size / 2 - ((min(ys) + max(ys)) / 2) * k
        return self.wave(size, k, ox, oy, color)

def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, optimize=True)

def set_color(res, name, rgb, create=True):
    for cf in ("values/colors.xml", "values-night/colors.xml"):
        p = f"{res}/{cf}"
        if not os.path.exists(p): continue
        s = open(p, encoding="utf-8").read(); val = "#%02x%02x%02x" % rgb
        if re.search(rf'<color name="{name}">', s): s = re.sub(rf'(<color name="{name}">)[^<]*', rf"\g<1>{val}", s)
        elif create and cf == "values/colors.xml": s = s.replace("</resources>", f'    <color name="{name}">{val}</color>\n</resources>')
        open(p, "w", encoding="utf-8").write(s)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("res"); ap.add_argument("--svg", default=os.path.join(os.path.dirname(__file__), "..", "assets", "swarr-logo.svg"))
    a = ap.parse_args(); L = Logo(a.svg); res = a.res
    for d, k in DENS.items():
        p = f"{res}/mipmap-{d}"
        save(L.layer(int(108 * k)), f"{p}/ic_launcher_foreground.png")
        save(L.layer(int(108 * k), (0, 0, 0)), f"{p}/ic_launcher_monochrome.png")
        save(L.full(int(48 * k)), f"{p}/ic_launcher.png"); save(L.full(int(48 * k), "round"), f"{p}/ic_launcher_round.png")
    save(L.full(36), f"{res}/mipmap-ldpi/ic_launcher.png"); save(L.full(36, "round"), f"{res}/mipmap-ldpi/ic_launcher_round.png")
    for d in ("mdpi", "hdpi", "xxhdpi", "xxxhdpi"): save(L.full(512), f"{res}/mipmap-{d}/ic_launcher_static.png")
    save(L.layer(432), f"{res}/drawable/ic_launcher_foreground.png")
    save(L.layer(1080), f"{res}/drawable/ic_launcher_nobg.png")
    save(L.full(512), f"{res}/drawable/icon.png")                       # in-app logo (drawable/ic_launcher.xml wraps it)
    save(L.glyph(512), f"{res}/drawable/echomusicnotification.png")     # notification small icon
    save(L.glyph(96), f"{res}/drawable/ic_qs_echo_logo.png")            # quick-settings tile
    # colours: the default icon gets its OWN resource so shared icons (e.g. Sadie, Note) are not affected
    set_color(res, "swarr_logo_background", L.bg); set_color(res, "ic_launcher_static_background", L.bg, create=False)
    for xml in ("ic_launcher.xml", "ic_launcher_round.xml"):
        p = f"{res}/mipmap-anydpi/{xml}"
        if os.path.exists(p):
            s = open(p, encoding="utf-8").read().replace("@color/ic_launcher_background", "@color/swarr_logo_background"); open(p, "w", encoding="utf-8").write(s)
    print("Swarr logo icons written to", res)

if __name__ == "__main__": main()
