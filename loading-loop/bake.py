"""Textures for loop.c: the melting face (sharp, from the 3000 px pfp), its glow, the phone's status bar."""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import glob
src, web, out = sys.argv[1:4]
p = Image.open(src).convert('L'); m = p.point(lambda v: 255 - v).point(lambda v: max(0, min(255, int((v - 14) * 255 / 236))))
box = m.point(lambda v: 255 if v > 128 else 0).getbbox(); w = Image.open(web).getchannel('A'); wb = w.point(lambda v: 255 if v > 128 else 0).getbbox()
K = 1024 / 256; fit = [round(v * K) for v in wb]                   # same place in the 96 px box as the site's own file
L = Image.new('L', (1024, 1024)); L.paste(m.crop(box).resize((fit[2] - fit[0], fit[3] - fit[1]), Image.LANCZOS), fit[:2]); L.tobytes()
G = Image.new('L', (512, 512)); s = round(512 * 96 / 192); G.paste(L.resize((s, s), Image.LANCZOS), ((512 - s) // 2,) * 2); G = G.filter(ImageFilter.GaussianBlur(11 * 512 / 192))
S = Image.new('L', (2048, 256)); d = ImageDraw.Draw(S); k = 2048 / 402  # status bar: 402 x 50 css px
f = [x for x in glob.glob('/usr/share/fonts/**/*.[to]tf', recursive=True)]
pick = next((x for n in ('Inter-SemiBold', 'InterDisplay-SemiBold', 'Inter-Bold', 'Roboto-Medium', 'NotoSans-SemiBold', 'LiberationSans-Bold', 'DejaVuSans-Bold') for x in f if n in x), None); print(pick)
d.text((62 * k, 32 * k), '9:41', font=ImageFont.truetype(pick, round(17 * k)), fill=255, anchor='mm')
for i in range(4): h = 4 + i * 2.7; d.rounded_rectangle([(306 + i * 5) * k, (38 - h) * k, (309.2 + i * 5) * k, 38 * k], 1 * k, fill=255)
cx, cy = 338.5 * k, 38 * k
for r0, r1 in ((12.2, 9.6), (8.0, 5.4), (3.8, 0)):
    d.pieslice([cx - r0 * k, cy - r0 * k, cx + r0 * k, cy + r0 * k], 226, 314, fill=255)
    if r1: d.pieslice([cx - r1 * k, cy - r1 * k, cx + r1 * k, cy + r1 * k], 220, 320, fill=0)
d.rounded_rectangle([354 * k, 26 * k, 378 * k, 38 * k], 3.8 * k, outline=150, width=round(1.1 * k)); d.rounded_rectangle([356 * k, 28 * k, 376 * k, 36 * k], 2.2 * k, fill=255); d.rounded_rectangle([379.4 * k, 30 * k, 381 * k, 34 * k], .8 * k, fill=150)
open(out, 'wb').write(L.tobytes() + G.tobytes() + S.tobytes())
