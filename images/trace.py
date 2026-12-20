# Trace the melting-face logo's alpha into closed loops (marching squares), for three.js extrusion.
import json, math
from PIL import Image, ImageFilter
im = Image.open('/root/projects/Potential/public/brand/melt-logo.webp').convert('RGBA')
a = im.split()[3].resize((768, 768), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.2))
W, H = a.size; px = a.load(); T = 128
def v(x, y): return px[x, y] if 0 <= x < W and 0 <= y < H else 0
segs = {}
def interp(x0, y0, x1, y1):
    a0, a1 = v(x0, y0), v(x1, y1); k = 0.5 if a0 == a1 else (T - a0) / (a1 - a0)
    return (round(x0 + (x1 - x0) * k, 3), round(y0 + (y1 - y0) * k, 3))
edges = []
for y in range(-1, H):
    for x in range(-1, W):
        c = [v(x, y) >= T, v(x + 1, y) >= T, v(x + 1, y + 1) >= T, v(x, y + 1) >= T]
        idx = c[0] * 8 + c[1] * 4 + c[2] * 2 + c[3]
        if idx in (0, 15): continue
        top = lambda: interp(x, y, x + 1, y); right = lambda: interp(x + 1, y, x + 1, y + 1)
        bot = lambda: interp(x, y + 1, x + 1, y + 1); left = lambda: interp(x, y, x, y + 1)
        table = {1: [(left, bot)], 2: [(bot, right)], 3: [(left, right)], 4: [(top, right)], 5: [(left, top), (bot, right)],
                 6: [(top, bot)], 7: [(left, top)], 8: [(left, top)], 9: [(top, bot)], 10: [(left, bot), (top, right)],
                 11: [(top, right)], 12: [(left, right)], 13: [(bot, right)], 14: [(left, bot)]}
        for p, q in table[idx]: edges.append((p(), q()))
adj = {}
for p, q in edges: adj.setdefault(p, []).append(q); adj.setdefault(q, []).append(p)
used = set(); loops = []
for p0, q0 in edges:
    if (p0, q0) in used or (q0, p0) in used: continue
    loop = [p0, q0]; used.add((p0, q0)); prev, cur = p0, q0
    while cur != p0:
        nxt = next((n for n in adj[cur] if n != prev and (cur, n) not in used and (n, cur) not in used), None)
        if nxt is None: break
        used.add((cur, nxt)); loop.append(nxt); prev, cur = cur, nxt
    if len(loop) > 20: loops.append(loop)
def rdp(pts, eps):
    if len(pts) < 3: return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]; L = math.hypot(x1 - x0, y1 - y0) or 1e-9
    d = [abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / L for x, y in pts[1:-1]]
    i = max(range(len(d)), key=d.__getitem__)
    if d[i] > eps: return rdp(pts[:i + 2], eps)[:-1] + rdp(pts[i + 1:], eps)
    return [pts[0], pts[-1]]
out = []
for l in loops:
    l = l[:-1] if l[0] == l[-1] else l
    far = max(range(len(l)), key=lambda i: (l[i][0]-l[0][0])**2 + (l[i][1]-l[0][1])**2)
    s = rdp(l[:far + 1], 0.6)[:-1] + rdp(l[far:] + [l[0]], 0.6)[:-1]
    area = sum(s[i][0] * s[(i + 1) % len(s)][1] - s[(i + 1) % len(s)][0] * s[i][1] for i in range(len(s))) / 2
    out.append({'area': area, 'pts': [[round(x / W - 0.5, 4), round(0.5 - y / H, 4)] for x, y in s]})
out.sort(key=lambda o: -abs(o['area']))
print([(len(o['pts']), round(o['area'])) for o in out])
json.dump(out, open('logo-loops.json', 'w'))
