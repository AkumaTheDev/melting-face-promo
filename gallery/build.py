#!/usr/bin/env python3
"""Thumbnail gallery for a release page.

python3 gallery/build.py [tag]   (default brand-2026-12-19)

Makes gallery/thumbs/<key>.jpg for every file on the release (one per item: all sizes of an
item share a thumbnail; videos give a frame read straight from the release with ffmpeg),
then rewrites the release notes as tables of thumbnails, each linking to the full file.
Commit + push gallery/thumbs so the notes can show them (raw.githubusercontent.com).
"""
import io, json, os, re, shutil, subprocess, sys, urllib.request
from PIL import Image

REPO = 'AkumaTheDev/melting-face-promo'
TAG = sys.argv[1] if len(sys.argv) > 1 else 'brand-2026-12-19'
HERE = os.path.dirname(os.path.abspath(__file__))
THUMBS = os.path.join(HERE, 'thumbs')
RAW = f'https://raw.githubusercontent.com/{REPO}/main/gallery/thumbs/'
INTROS = {
    'graphics-2026-12-27': 'Solid cyan graphics for the coin launcher and the rest of schizod.io/mm: no phones, no screenshots. Tap a size.\n\n[The phone screen set is here](https://github.com/AkumaTheDev/melting-face-promo/releases/tag/cyan-2026-12-27)',
    'cyan-2026-12-27': '**[NEW: graphics with no phone screens](https://github.com/AkumaTheDev/melting-face-promo/releases/tag/graphics-2026-12-27)**\n\nSocial images for the whole schizod.io/mm app on solid cyan with the giant melting face. '
                       'Each one comes as a square (2160x2160) and a 4:5 post (2160x2700): tap the size you want.',
    'brand-2026-12-19': '**[NEW: the big solid cyan set, square and 4:5](https://github.com/AkumaTheDev/melting-face-promo/releases/tag/cyan-2026-12-27)**\n\nProfile pictures (4000x4000), cover photos (6000x2000) and launch adverts (max 20 s).',
    'screen-captures': 'Real screens of the live site, captured at phone size (500 CSS px wide, 2x or 3x). '
                       'Reuse these for adverts and images instead of capturing again; the list is captures/INDEX.md.',
}
INTRO = INTROS.get(TAG, '')

# (title, test on file name, columns, shown width): sized for a phone (~360 px wide)
SECTIONS = [
    ('Coin launcher', lambda n: re.match(r'MeltingFace-graphic-(0\d|1[0-2])-', n), 2, 165),
    ('Trading, traders and the rest of the app', lambda n: '-graphic-' in n, 2, 165),
    ('NEW: the coin launcher, every option', lambda n: re.match(r'MeltingFace-cyan-1(4[1-9]|[5-9]\d)-', n), 3, 110),
    ('Solid cyan posts', lambda n: n.startswith('MeltingFace-cyan-'), 3, 110),
    ('New: social images on cyan, real screens', lambda n: '-social-cyan-' in n, 2, 165),
    ('New: loading screen, still phone, cyan smoke', lambda n: '-7-cyan-smoke' in n, 2, 165),
    ('New: schizod.io/mm social images', lambda n: '-social-mm-' in n, 2, 165),
    ('Loading screen, widescreen 4K', lambda n: '-loading-' in n and '-4K.' in n, 2, 165),
    ('Loading screen, upright 9:16', lambda n: '-loading-' in n and '-upright-' in n, 3, 110),
    ('Loading screen, square', lambda n: '-loading-' in n and '-square-' in n, 3, 110),
    ('Loading screen, portrait 4:5', lambda n: '-loading-' in n and '-portrait-' in n, 3, 110),
    ('NFT market screens', lambda n: n.startswith('market-'), 3, 110),
    ('Memecoin Maker screens', lambda n: n.startswith('mm-'), 3, 110),
    ('Videos', lambda n: n.endswith('.mp4'), 3, 110),
    ('NFT market adverts', lambda n: '-nft-' in n, 3, 110),
    ('Social images', lambda n: re.search(r'-(memecoin|login|wallets|social|sample)', n), 3, 110),
    ('Profile pictures', lambda n: '-pfp' in n and '-smoke-pfp' not in n, 3, 110),
    ('Smoke pfps', lambda n: '-smoke-pfp' in n, 3, 110),
    ('Smoke covers', lambda n: '-smoke-cover' in n, 1, 340),
    ('Covers', lambda n: '-cover-' in n, 1, 340),
    ('Banners', lambda n: '-banner-' in n, 1, 340),
    ('Other', lambda n: True, 3, 110),
]
TW = 3  # thumbnails stored at 3x the shown width, sharp on phones
SIZE = re.compile(r'-(X-)?(\d+x\d+|\d{3,4}|4K)$')


def gh(*a):
    return subprocess.run(['gh', *a], check=True, capture_output=True, text=True).stdout


def key_of(name):
    stem, _ = os.path.splitext(name)
    return SIZE.sub('', stem)


def label_of(name, key):
    stem, ext = os.path.splitext(name)
    rest = stem[len(key):].lstrip('-')
    return (rest.replace('X-', 'X ') or 'full') + ('' if ext == '.png' else ' ' + ext[1:])


def make_thumb(asset, width, path):
    url = asset['url']
    if asset['name'].endswith('.mp4'):
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', '1' if '-loading-' in asset['name'] else '9', '-i', url, '-frames:v', '1',
                        '-vf', f'scale={width}:-2', '-q:v', '4', '-y', path], check=True)
        return
    with urllib.request.urlopen(url) as r:
        im = Image.open(io.BytesIO(r.read())).convert('RGB')
    im.thumbnail((width, width * 2))
    im.save(path, 'JPEG', quality=82)


def main():
    os.makedirs(THUMBS, exist_ok=True)
    assets = json.loads(gh('release', 'view', TAG, '-R', REPO, '--json', 'assets'))['assets']
    groups = {}
    for a in sorted(assets, key=lambda a: a['name']):
        if '-7-silver-smoke' in a['name'] or '-social-mm-' in a['name']:
            continue  # redone as 7-cyan-smoke and social-cyan
        groups.setdefault(key_of(a['name']), []).append(a)
    placed, out = set(), [INTRO, '']
    for title, test, cols, width in SECTIONS:
        keys = [k for k, g in groups.items() if k not in placed and test(g[0]['name'])]
        if not keys:
            continue
        placed.update(keys)
        out += [f'## {title} ({len(keys)})', '', '<table>']
        for i in range(0, len(keys), cols):
            out.append('<tr>')
            for k in keys[i:i + cols]:
                g = sorted(groups[k], key=lambda a: a['size'])  # smallest first: thumb source
                thumb = f'{k}.jpg'
                tp = os.path.join(THUMBS, thumb)
                if not os.path.exists(tp):
                    print('thumb', k, flush=True)
                    make_thumb(g[0], width * TW, tp)
                img, name = RAW + thumb, k.replace('MeltingFace-', '').replace('melting-face-', '')
                cy = re.match(r'MeltingFace-cyan-(\d+)-', k)
                v = 'b' if cy and 141 <= int(cy[1]) <= 190 else ''  # new name, so no phone shows the old picture
                if cy:  # short thumbnail names: 190 designs have to fit GitHub's 125,000 characters a page
                    os.makedirs(os.path.join(HERE, 't'), exist_ok=True)
                    shutil.copyfile(tp, os.path.join(HERE, 't', cy[1] + v + '.jpg'))
                    img, name = RAW.replace('gallery/thumbs/', 'gallery/t/') + cy[1] + v + '.jpg', cy[1]
                big = g[0] if '-loading-' in k else g[-1]  # those GIFs are ~300 MB: a tap opens the MP4
                links = ' · '.join(f'<a href="{a["url"]}">{label_of(a["name"], k).replace("2160x2160", "square").replace("2160x2700", "4:5")}</a>' for a in reversed(g))
                out.append(f'<td align="center" valign="top"><a href="{big["url"]}"><img src="{img}" width="{width}"></a>'
                           f'<br><sub><b>{name}</b><br>{links}</sub></td>')
            out.append('</tr>')
        out += ['</table>', '']
    body = '\n'.join(out)
    print(len(body), 'chars')
    with open(os.path.join(HERE, 'notes.md'), 'w') as f:
        f.write(body)


if __name__ == '__main__':
    main()
