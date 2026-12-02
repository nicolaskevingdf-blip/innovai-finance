"""Transforma o cupom plano numa 'foto' (papel inclinado sobre a mesa, sombra e luz)."""
import sys
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
import random
src, out = sys.argv[1], sys.argv[2]
c = Image.open(src).convert("RGBA")
W, H = 1600, 2000
bg = Image.new("RGB", (W, H), (58, 46, 36))
d = ImageDraw.Draw(bg); random.seed(4)
for y in range(0, H, 3):  # veios de madeira
    t = random.randint(-10, 10)
    d.line([(0, y), (W, y + random.randint(-6, 6))], fill=(66 + t, 51 + t, 39 + t), width=3)
bg = bg.filter(ImageFilter.GaussianBlur(2))
s = 1.85; c = c.resize((int(c.width * s / 2 * 1.6), int(c.height * s / 2 * 1.6)))
c = c.rotate(-1.2, expand=True, resample=Image.BICUBIC)
sh = Image.new("RGBA", c.size, (0, 0, 0, 0)); sh.paste((0, 0, 0, 150), mask=c.split()[3]); sh = sh.filter(ImageFilter.GaussianBlur(24))
x, y = (W - c.width) // 2, (H - c.height) // 2
bg.paste(sh, (x + 26, y + 34), sh); bg.paste(c, (x, y), c)
light = Image.new("L", (W, H)); ld = ImageDraw.Draw(light)
for r in range(1400, 0, -20): ld.ellipse([W * 0.35 - r, H * 0.3 - r, W * 0.35 + r, H * 0.3 + r], fill=int(255 * (1 - r / 1400) ** 0.7))
bg = Image.composite(ImageEnhance.Brightness(bg).enhance(1.12), ImageEnhance.Brightness(bg).enhance(0.72), light)
bg.filter(ImageFilter.GaussianBlur(0.6)).save(out, quality=90)
