"""
Author the C++ ("mars") command-palette icons.

The production IDE loads these from /static/images/mars_*.png. That directory was never
captured (production is unreachable from this box) and the same artwork does not exist in
the mirrored game atlas, so the original pixels are unrecoverable. These are reconstructions
drawn to the palette's own metrics: .regionImges is height:115px, so 100x115 tiles.

Style follows the surviving palette chrome: rounded tile, indigo body, white glyph. Every
glyph is drawn as vector paths - no font dependency - so the set renders identically on any
machine and stays legible at the 115px the stylesheet asks for.
"""
import math
import os
from PIL import Image, ImageDraw

W, H = 100, 115
OUT = os.path.join("ide-live", "mirror", "ide", "static", "images")

BG_TOP = (74, 92, 168)
BG_BOT = (46, 58, 122)
GLYPH = (255, 255, 255)


def tile(accent):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([2, 2, W - 3, H - 3], radius=14, fill=BG_BOT + (255,), outline=accent + (255,), width=3)
    for y in range(4, H - 4):
        t = (y - 4) / float(H - 8)
        col = tuple(int(BG_TOP[i] + (BG_BOT[i] - BG_TOP[i]) * t) for i in range(3))
        d.line([(5, y), (W - 6, y)], fill=col + (255,))
    d.rounded_rectangle([2, 2, W - 3, H - 3], radius=14, outline=accent + (255,), width=3)
    return img


def head(d, x2, y2, a, size=17, width=8):
    for s in (+1, -1):
        b = a + s * math.radians(40)
        d.line([(x2, y2), (x2 - size * math.cos(b), y2 - size * math.sin(b))], fill=GLYPH + (255,), width=width)


def arrow(d, pts, width=8):
    d.line(pts, fill=GLYPH + (255,), width=width, joint="curve")
    (x1, y1), (x2, y2) = pts[-2], pts[-1]
    head(d, x2, y2, math.atan2(y2 - y1, x2 - x1), 17, width)


def question(d, cx, cy, s):
    """Vector question mark: arc over the top, stem, dot."""
    d.arc([cx - s, cy - s, cx + s, cy + s * 0.5], start=200, end=20, fill=GLYPH + (255,), width=8)
    d.line([(cx + s, cy - s * 0.62), (cx, cy + s * 0.28)], fill=GLYPH + (255,), width=8)
    d.ellipse([cx - 5, cy + s * 0.5, cx + 5, cy + s * 0.5 + 10], fill=GLYPH + (255,))


def glyph_step(d):
    # boot print pressing forward
    d.ellipse([34, 22, 54, 42], outline=GLYPH + (255,), width=7)
    d.ellipse([38, 50, 56, 68], fill=GLYPH + (255,))
    arrow(d, [(58, 88), (82, 88)], 8)


def glyph_turn(d, left):
    d.arc([26, 26, 78, 78], start=250 if left else 290, end=60 if left else 100, fill=GLYPH + (255,), width=9)
    if left:
        head(d, 30, 32, math.radians(200))
    else:
        head(d, 70, 32, math.radians(340))
    # facing wedge
    tip = (50, 24) if left else (50, 24)
    d.polygon([tip, (34, 44), (66, 44)], fill=GLYPH + (255,))


def glyph_for(d):
    # counted loop: circular arrow closed by a bar with three ticks
    d.arc([22, 32, 78, 88], start=40, end=320, fill=GLYPH + (255,), width=9)
    head(d, 68, 40, math.radians(30))
    d.line([(50, 88), (50, 96)], fill=GLYPH + (255,), width=6)
    d.line([(34, 96), (66, 96)], fill=GLYPH + (255,), width=6)
    for x in (38, 50, 62):
        d.line([(x, 88), (x, 96)], fill=GLYPH + (255,), width=6)


def glyph_while(d):
    # loop that never ends: circular arrow around a clock hand
    d.arc([18, 30, 82, 94], start=30, end=330, fill=GLYPH + (255,), width=9)
    head(d, 78, 44, math.radians(20))
    d.line([(50, 48), (50, 70)], fill=GLYPH + (255,), width=7)
    d.line([(50, 70), (64, 78)], fill=GLYPH + (255,), width=7)


def glyph_function(d):
    # curly braces
    for x, flip in ((36, 1), (64, -1)):
        d.arc([x - 12, 34, x + 12, 62], start=90 if flip > 0 else 270, end=270 if flip > 0 else 90, fill=GLYPH + (255,), width=8)
        d.arc([x - 12, 62, x + 12, 90], start=270 if flip > 0 else 90, end=90 if flip > 0 else 270, fill=GLYPH + (255,), width=8)
        d.line([(x + flip * 12, 48), (x + flip * 12, 76)], fill=GLYPH + (255,), width=8)
    d.line([(38, 62), (62, 62)], fill=GLYPH + (255,), width=6)


def glyph_if(d):
    # single branch: diamond with a question inside
    d.line([(50, 20), (80, 52), (50, 84), (20, 52), (50, 20)], fill=GLYPH + (255,), width=7, joint="curve")
    question(d, 50, 46, 11)


def glyph_ifelse(d):
    # two branches: diamond with a split stem
    d.line([(50, 20), (80, 52), (50, 84), (20, 52), (50, 20)], fill=GLYPH + (255,), width=7, joint="curve")
    d.line([(50, 84), (50, 96)], fill=GLYPH + (255,), width=7)
    d.line([(20, 52), (8, 52)], fill=GLYPH + (255,), width=7)
    d.line([(80, 52), (92, 52)], fill=GLYPH + (255,), width=7)
    d.ellipse([43, 45, 57, 59], fill=GLYPH + (255,))


def glyph_wait(d):
    # hourglass
    d.polygon([(32, 22), (68, 22), (53, 58), (68, 94), (32, 94), (47, 58)], outline=GLYPH + (255,))
    d.line([(32, 22), (68, 22)], fill=GLYPH + (255,), width=8)
    d.line([(32, 94), (68, 94)], fill=GLYPH + (255,), width=8)
    d.polygon([(44, 76), (56, 76), (50, 90)], fill=GLYPH + (255,))


def glyph_bolt(d):
    d.polygon([(58, 16), (30, 60), (47, 60), (40, 98), (70, 52), (52, 52)], fill=GLYPH + (255,))


def glyph_crack(d):
    # shattered plate
    d.polygon([(50, 16), (80, 42), (68, 88), (32, 88), (20, 42)], outline=GLYPH + (255,))
    d.line([(50, 16), (42, 52)], fill=GLYPH + (255,), width=7)
    d.line([(42, 52), (60, 62)], fill=GLYPH + (255,), width=7)
    d.line([(60, 62), (40, 88)], fill=GLYPH + (255,), width=7)


def glyph_fade(d):
    # disappearing marker: shrinking rings under a rising arrow
    for i, r in enumerate((28, 20, 12)):
        a = 255 - i * 70
        d.ellipse([50 - r, 72 - r, 50 + r, 72 + r], outline=GLYPH + (a,), width=7)
    arrow(d, [(50, 60), (50, 26)], 8)


def glyph_return(d):
    arrow(d, [(78, 32), (36, 32)], 8)
    d.line([(36, 32), (36, 66)], fill=GLYPH + (255,), width=8)
    arrow(d, [(36, 66), (62, 66)], 8)


ICONS = {
    "mars_step":      ((120, 200, 255), glyph_step),
    "mars_turnLeft":  ((150, 220, 180), lambda d: glyph_turn(d, True)),
    "mars_turnRight": ((150, 220, 180), lambda d: glyph_turn(d, False)),
    "mars_for":       ((255, 210, 120), glyph_for),
    "mars_while":     ((255, 210, 120), glyph_while),
    "mars_function":  ((190, 170, 255), glyph_function),
    "mars_if":        ((255, 170, 170), glyph_if),
    "mars_ifelse":    ((255, 170, 170), glyph_ifelse),
    "mars_wait":      ((170, 200, 255), glyph_wait),
    "mars_health":    ((255, 220, 130), glyph_bolt),
    "mars_broken":    ((210, 210, 220), glyph_crack),
    "mars_disapper":  ((200, 200, 215), glyph_fade),
    "mars_return":    ((170, 235, 200), glyph_return),
}

os.makedirs(OUT, exist_ok=True)
for name, (accent, fn) in ICONS.items():
    img = tile(accent)
    fn(ImageDraw.Draw(img))
    img.save(os.path.join(OUT, name + ".png"))
print("wrote", len(ICONS), "icons ->", OUT)

# contact sheet for the evidence folder
names = list(ICONS)
sheet = Image.new("RGBA", (W * 7, H * 2), (20, 24, 40, 255))
for i, n in enumerate(names):
    sheet.alpha_composite(Image.open(os.path.join(OUT, n + ".png")), ((i % 7) * W, (i // 7) * H))
sheet.save(os.path.join("evidence", "80-classroom", "mars-icons.png"))
print("contact sheet ok")
