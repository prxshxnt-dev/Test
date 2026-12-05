#!/usr/bin/env python3
"""Generates favicons, app-icon PNGs and the social share card from public/logo.svg. Needs Pillow + Inter font (optional)."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from PIL import Image, ImageDraw, ImageFont
from logo_render import Logo

ROOT = os.path.join(os.path.dirname(__file__), "..")
P = lambda *a: os.path.join(ROOT, "public", *a)
L = Logo(P("logo.svg"))

def save(im, *path, **kw):
    os.makedirs(os.path.dirname(P(*path)), exist_ok=True); im.save(P(*path), **kw)

for s in (16, 32, 96, 192, 512): save(L.full(s), f"favicon-{s}x{s}.png" if s in (16, 32, 96) else f"icon-{s}.png", optimize=True)
save(L.full(180), "apple-touch-icon.png", optimize=True)
L.full(48).save(P("favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])

def font(size, bold=True):
    for f in ("/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf", "/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()

# share card 1200x630: orange ground, big logo tile, wordmark + tagline
W, H = 1200, 630; card = Image.new("RGB", (W, H), L.bg); d = ImageDraw.Draw(card)
tile = Image.new("RGBA", (360, 360), (0, 0, 0, 0)); t = L.full(360)
card.paste(Image.new("RGB", (360, 360), L.fg), (90, 135), t.getchannel("A"))       # ink tile
inner = L.layer(360, color=L.bg, span=108)                                          # wave in orange on the ink tile
card.paste(inner.convert("RGB"), (90, 135), inner.getchannel("A"))
ink = L.fg
d.text((520, 210), "Swarr", font=font(150), fill=ink)
d.text((526, 384), "A free, open-source music player", font=font(34, False), fill=ink)
d.text((526, 432), "for Android.", font=font(34, False), fill=ink)
d.text((526, 520), "Synced lyrics  \u00b7  Equalizer  \u00b7  Offline  \u00b7  No ads", font=font(28, False), fill=ink)
save(card, "img", "share-card.jpg", quality=90, optimize=True)
print("brand assets written")
