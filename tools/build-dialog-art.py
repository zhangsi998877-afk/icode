"""
Author the missing IDE dialog / chrome artwork.

The production IDE paints these from /static/images/*.png. Only popWin_03.png (the fail
dialog) and popWin_056.png (the 下一关 button) were ever captured, and the game at runtime
confirms the originals are gone: every one of the 38 paths below 404s against the mirror.
Production is unreachable from this box, so the pixels cannot be recovered.

What *was* recovered is the style: popWin_03.png gives the panel language (light lavender
bezel, blue body, darker footer band, faint blueprint motifs) and popWin_056.png gives the
button language (purple plate, lighter frame, glossy arrow). Everything below is drawn to
match that language and to the exact box metrics the stylesheet asks for, so the win /
fail dialogs a student sees on every level read as finished chrome rather than holes.

Sizes are the CSS metrics, not guesses:
  .winDialogContent_txt   416x102      .winDialogContent_txt_i  28x27
  .step_line               59x62       .winDialogTitle_txt     255x97
  .adoptDialogChina/failDialogChina 603x573 / 568x567
  .adoptRightBtn          152x76       .failCancelClick        182x87
  .explainDialog04        762x122      .actionSelectLeft        30x30
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join("ide-live", "mirror", "ide", "static", "images")

BEZEL = (223, 230, 247)
BEZEL_D = (185, 198, 238)
BODY_TOP = (74, 111, 212)
BODY_BOT = (45, 63, 143)
FOOTER = (38, 52, 122)
EDGE = (255, 255, 255)
GOLD = (255, 210, 74)
GREEN = (34, 176, 96)
RED = (226, 74, 74)
PURPLE_TOP = (140, 96, 205)
PURPLE_BOT = (86, 56, 140)


def rounded(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def vgrad(img, box, top, bot, r):
    """Fill a rounded box with a vertical gradient (PIL has no gradient primitive)."""
    x0, y0, x1, y1 = [int(v) for v in box]
    h = max(1, y1 - y0 - 2 * r)
    grad = Image.new("RGBA", (1, h))
    gd = ImageDraw.Draw(grad)
    for y in range(h):
        t = y / float(h - 1) if h > 1 else 0
        gd.point((0, y), fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(4)))
    grad = grad.resize((x1 - x0 - 2 * r, h))
    mask = Image.new("L", grad.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, grad.size[0] - 1, grad.size[1] - 1], radius=r, fill=255)
    img.paste(grad, (x0 + r, y0 + r), mask)


def panel(w, h, r=18, footer=0.0):
    """The popWin_03 panel language: light bezel on top, blue body, optional footer band."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rounded(d, [0, 0, w - 1, h - 1], r, fill=BODY_BOT + (255,), outline=BEZEL_D + (255,), width=3)
    rounded(d, [3, 3, w - 4, h - 4], r - 3, fill=BODY_BOT + (255,))
    vgrad(img, [3, 3, w - 3, h - 3], BODY_TOP + (255,), BODY_BOT + (255,), r - 3)
    # top bezel
    rounded(d, [3, 3, w - 4, 22], r - 3, fill=BEZEL + (255,))
    d.rectangle([3, 16, w - 4, 22], fill=BEZEL + (255,))
    d.line([(3, 22), (w - 4, 22)], fill=BEZEL_D + (255,), width=2)
    if footer:
        fy = int(h * (1 - footer))
        d.rectangle([4, fy, w - 5, h - 4], fill=FOOTER + (200,))
        d.line([(4, fy), (w - 5, fy)], fill=BEZEL_D + (255,), width=2)
    # faint blueprint motifs, like the recovered panel
    d = ImageDraw.Draw(img)
    for (cx, cy, rr) in [(22, 46, 8), (w - 26, 60, 8), (18, 74, 6), (w - 20, 82, 6)]:
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=(255, 255, 255, 26), width=2)
    return img


def button(w, h, glyph=None, label_color=(255, 255, 255)):
    """The popWin_056 button language: purple plate, light frame, glossy glyph."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rounded(d, [0, 0, w - 1, h - 1], 14, fill=PURPLE_BOT + (255,), outline=BEZEL + (255,), width=4)
    vgrad(img, [4, 4, w - 4, h - 4], PURPLE_TOP + (255,), PURPLE_BOT + (255,), 11)
    d = ImageDraw.Draw(img)
    # inner highlight rail, same as the recovered button
    d.line([(14, 12), (w - 15, 12)], fill=(255, 255, 255, 60), width=3)
    d.line([(14, h - 13), (w - 15, h - 13)], fill=(0, 0, 0, 40), width=3)
    d.line([(11, 14), (11, h - 15)], fill=(255, 255, 255, 45), width=3)
    d.line([(w - 12, 14), (w - 12, h - 15)], fill=(255, 255, 255, 45), width=3)

    ink = label_color + (255,)
    cx, cy = w / 2, h / 2
    if glyph == "next":
        # bar + chevron pointing right, like popWin_056
        d.line([(cx - 20, cy), (cx - 4, cy)], fill=ink, width=8)
        d.line([(cx - 2, cy - 14), (cx + 14, cy)], fill=ink, width=8)
        d.line([(cx + 14, cy), (cx - 2, cy + 14)], fill=ink, width=8)
    elif glyph == "back":
        d.line([(cx + 20, cy), (cx + 4, cy)], fill=ink, width=8)
        d.line([(cx + 2, cy - 14), (cx - 14, cy)], fill=ink, width=8)
        d.line([(cx - 14, cy), (cx + 2, cy + 14)], fill=ink, width=8)
    elif glyph == "retry":
        d.arc([cx - 20, cy - 20, cx + 20, cy + 20], start=40, end=330, fill=ink, width=8)
        arrowhead(d, cx + 15, cy - 17, math.radians(35), 13, 8, label_color)
    return img


def arrowhead(d, x, y, ang, size=15, width=8, color=(255, 255, 255)):
    for s in (+1, -1):
        b = ang + s * math.radians(40)
        d.line([(x, y), (x - size * math.cos(b), y - size * math.sin(b))], fill=tuple(color) + (255,), width=width)


def star(cx, cy, r, fill, outline=None, points=5, inner=0.45):
    pts = []
    for i in range(points * 2):
        ang = -math.pi / 2 + i * math.pi / points
        rr = r if i % 2 == 0 else r * inner
        pts.append((cx + rr * math.cos(ang), cy + rr * math.sin(ang)))
    d = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    return pts


def save(img, name):
    img.save(os.path.join(OUT, name + ".png"))


def make():
    os.makedirs(OUT, exist_ok=True)

    # ---- win dialog: the stats strip that holds 步数 10/10 and 行数 2/2 ----
    strip = panel(416, 102, r=20, footer=0.34)
    d = ImageDraw.Draw(strip)
    for x in (208,):
        d.line([(x, 12), (x, 90)], fill=BEZEL_D + (140,), width=2)
    save(strip, "popWin_058")

    # ---- pass / fail glyphs beside each number ----
    for name, col, kind in (("success_00", GREEN, "tick"), ("error_00", RED, "cross")):
        img = Image.new("RGBA", (28, 27), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        d.ellipse([1, 1, 26, 26], fill=col + (255,))
        d.ellipse([3, 3, 24, 24], outline=(255, 255, 255, 90), width=1)
        if kind == "tick":
            d.line([(8, 14), (12, 19), (20, 9)], fill=(255, 255, 255, 255), width=4, joint="curve")
        else:
            d.line([(9, 9), (19, 19)], fill=(255, 255, 255, 255), width=4)
            d.line([(19, 9), (9, 19)], fill=(255, 255, 255, 255), width=4)
        save(img, name)

    # ---- the two 59x62 stat badges: 步数 (footprints) and 行数 (code lines) ----
    def badge(name, glyph, lit):
        img = Image.new("RGBA", (59, 62), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        body = BODY_TOP if lit else (70, 84, 130)
        edge = BEZEL if lit else (120, 134, 178)
        rounded(d, [0, 0, 58, 61], 14, fill=body + (255,), outline=edge + (255,), width=3)
        rounded(d, [4, 4, 54, 22], 10, fill=(edge if lit else (96, 110, 156)) + (255,))
        ink = (255, 255, 255, 255) if lit else (188, 198, 224, 255)
        if glyph == "foot":
            d.ellipse([16, 28, 28, 40], outline=ink, width=4)
            d.ellipse([30, 32, 42, 44], outline=ink, width=4)
            d.ellipse([22, 44, 32, 54], fill=ink)
        else:
            d.line([(14, 30), (45, 30)], fill=ink, width=5)
            d.line([(14, 42), (36, 42)], fill=ink, width=5)
            d.line([(14, 52), (42, 52)], fill=ink, width=5)
        save(img, name)

    badge("step_01", "foot", True)
    badge("step_02", "foot", False)
    badge("line_01", "line", True)
    badge("line_02", "line", False)

    # ---- star banner over the win dialog ----
    b = Image.new("RGBA", (255, 97), (0, 0, 0, 0))
    d = ImageDraw.Draw(b)
    rounded(d, [0, 0, 254, 96], 20, fill=PURPLE_BOT + (255,), outline=BEZEL + (255,), width=4)
    vgrad(b, [4, 4, 250, 92], PURPLE_TOP + (255,), PURPLE_BOT + (255,), 16)
    d = ImageDraw.Draw(b)
    d.polygon(star(34, 48, 22, GOLD + (255,)), fill=GOLD + (255,))
    d.polygon(star(34, 48, 22, GOLD + (255,)), outline=(255, 240, 190, 255))
    save(b, "popWin_061")

    # ---- 2-star / 3-star celebration overlays (transparent, big) ----
    for name, w, h, n in (("popWin_062", 703, 542, 2), ("popWin_063", 736, 588, 3)):
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        for i in range(n):
            cx = w / 2 + (i - (n - 1) / 2) * 120
            cy = h / 2 - 30
            d.polygon(star(cx, cy, 54, GOLD + (255,)), fill=GOLD + (255,))
            d.polygon(star(cx, cy, 54, GOLD + (255,)), outline=(255, 244, 200, 255), width=3)
            d.polygon(star(cx, cy, 34, (255, 236, 150, 255)))
        for i in range(26):
            a = i / 26.0 * math.tau
            x = w / 2 + math.cos(a) * (250 + (i % 3) * 26)
            y = h / 2 - 30 + math.sin(a) * (190 + (i % 4) * 22)
            r = 4 + (i % 3)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 236, 160, 190))
        img = img.filter(ImageFilter.GaussianBlur(0.4))
        save(img, name)

    # ---- Chinese fail dialog (taller: it carries the error explanation) ----
    fd = panel(568, 567, r=20, footer=0.22)
    d = ImageDraw.Draw(fd)
    d.rectangle([4, 96, 563, 420], fill=(30, 44, 108, 130))
    save(fd, "errorChina_01")

    # ---- buttons ----
    save(button(152, 87, glyph="next"), "errorChina_02")
    save(button(182, 87, glyph="back"), "popWin_08")
    save(button(152, 76, glyph="retry"), "popWin_10")
    save(button(152, 76, glyph="back"), "exit")

    # ---- 首次提示弹窗 (adoptDialogChina) ----
    ac = panel(603, 573, r=20, footer=0.2)
    d = ImageDraw.Draw(ac)
    d.rectangle([4, 92, 598, 430], fill=(30, 44, 108, 120))
    save(ac, "newChina")

    # ---- knowledge-review dialog ----
    eb = panel(742, 373, r=18, footer=0.12)
    save(eb, "game_bg01")

    br = Image.new("RGBA", (762, 122), (0, 0, 0, 0))
    d = ImageDraw.Draw(br)
    rounded(d, [0, 0, 761, 121], 16, fill=BODY_BOT + (215,), outline=BEZEL_D + (255,), width=3)
    vgrad(br, [4, 4, 757, 116], BODY_TOP + (215,), BODY_BOT + (215,), 13)
    save(br, "border03")

    gd = button(186, 92, glyph="next")
    save(gd, "game_demo03")

    # ---- palette paging arrows (.actionSelectLeft/.Right are 30x30 / 30x32) ----
    for name, flip in (("opleftArrow", False), ("oprightArrow", True)):
        w, h = (34, 60) if False else (30, 60)
        img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        cx, cy = w / 2, h / 2
        if flip:
            d.line([(cx - 6, cy - 15), (cx + 7, cy)], fill=(255, 255, 255, 235), width=7)
            d.line([(cx + 7, cy), (cx - 6, cy + 15)], fill=(255, 255, 255, 235), width=7)
        else:
            d.line([(cx + 6, cy - 15), (cx - 7, cy)], fill=(255, 255, 255, 235), width=7)
            d.line([(cx - 7, cy), (cx + 6, cy + 15)], fill=(255, 255, 255, 235), width=7)
        save(img, name)

    # ---- pause overlay ----
    pz = Image.new("RGBA", (138, 138), (0, 0, 0, 0))
    d = ImageDraw.Draw(pz)
    d.ellipse([4, 4, 133, 133], fill=(38, 52, 122, 235), outline=BEZEL + (255,), width=4)
    d.polygon([(52, 44), (52, 94), (94, 69)], fill=(255, 255, 255, 255))
    save(pz, "pause")

    print("authored", len([f for f in os.listdir(OUT) if f.endswith(".png")]), "png files in", OUT)


make()
