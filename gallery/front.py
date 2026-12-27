#!/usr/bin/env python3
"""Rewrites the README's picture tables: python3 gallery/front.py (after build.py, which makes the thumbs)."""
import json, os, re, subprocess
R = 'AkumaTheDev/melting-face-promo'; T = 'brand-2026-12-19'; H = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(H, '..', 'README.md')
have = {a['name'] for a in json.loads(subprocess.run(['gh', 'release', 'view', T, '-R', R, '--json', 'assets'], check=True, capture_output=True, text=True).stdout)['assets']}
def table(items):
    c = [f'<td align="center"><a href="https://github.com/{R}/releases/download/{T}/{f}"><img src="gallery/thumbs/{t}.jpg" width="165"></a><br><sub>{n}</sub></td>' for f, t, n in items if f in have]
    return '<table>\n' + '\n'.join('<tr>' + ''.join(c[i:i + 2]) + '</tr>' for i in range(0, len(c), 2)) + '\n</table>'
S = 'MeltingFace-social-cyan-'; L = 'MeltingFace-loading-7-cyan-smoke'
img = [(f'{S}{k}-2160x2160.png', S + k, n) for k, n in [('trade', 'Trade Starknet memecoins'), ('buy-sell-swap', 'Buy, sell, swap'), ('every-coin', 'Every coin on Starknet'), ('whale-alerts', 'Whale alerts'), ('swap-anything', 'Swap anything'), ('top-traders', 'Top traders')]]
vid = [(f'{L}-{z}.mp4', L + t, n) for z, t, n in [('4K', '', 'Still phone, widescreen 4K'), ('upright-2160x3840', '-upright', 'Still phone, upright'), ('square-2160x2160', '-square', 'Still phone, square'), ('portrait-2160x2700', '-portrait', 'Still phone, portrait')]]
s = open(P).read(); tabs = re.findall(r'<table>.*?</table>', s, re.S); assert len(tabs) == 2, len(tabs)
open(P, 'w').write(s.replace(tabs[0], table(img)).replace(tabs[1], table(vid)))
