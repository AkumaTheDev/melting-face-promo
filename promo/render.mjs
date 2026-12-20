// Renders the advert from record.mjs's frames (promo/out/shots, 60 fps) and log: every frame
// drawn by render.html in Chromium, then ffmpeg makes promo.mp4.
//   EVERY=n  → only every n-th frame, into promo/out/preview (+ a contact sheet), for a quick look.
//   SHARD=k SHARDS=n → only the k-th of n equal parts (frames keep their numbers); no MP4 (the workflow joins them).
import fs from 'fs';
import path from 'path';
import http from 'http';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';

const DIR = import.meta.dirname, OUT = path.join(DIR, 'out');
const SHOTS = path.join(OUT, 'shots'), EVERY = Number(process.env.EVERY || 0);
const SHARDS = EVERY ? 1 : Number(process.env.SHARDS || 1), SHARD = EVERY ? 0 : Number(process.env.SHARD || 0);
const FRAMES = path.join(OUT, EVERY ? 'preview' : 'frames');
fs.rmSync(FRAMES, { recursive: true, force: true }); fs.mkdirSync(FRAMES, { recursive: true });
const log = JSON.parse(fs.readFileSync(path.join(OUT, 'log.json'), 'utf8'));
// The launch advert is upright: 1440x2560 (as many pixels as the wide ones at 2560x1440).
const W = Number(process.env.W || (/^launch/.test(log.demo) ? 1440 : 2560)), H = Number(process.env.H || (/^launch/.test(log.demo) ? 2560 : 1440));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = u.startsWith('/three/') ? path.join(DIR, '..', 'node_modules', u.slice(1)) : u.startsWith('/vrm/') ? path.join(DIR, '..', 'node_modules', '@pixiv', 'three-vrm', 'lib', u.slice(5)) : u.startsWith('/src/') ? path.join(SHOTS, u.slice(5)) : path.join(DIR, u);
  fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(b); });
}).listen(8765);

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text()));
page.on('pageerror', (e) => console.log('page error:', e.message));
// launch.html: the upright MELTING FACE launch advert (DEMO=launch); render.html: the older wide ones.
// Each launch tour has its own style: launch = cinematic 3D phone, launch2 = kinetic full-screen,
// launch3 = editorial (light, flat, clean), launch6 = a VRM character dancing with the phone, then
// sucked into it (?theme= is the character's file in the Axe Arcade bucket, e.g. SchizoAxe).
const PAGE = { launch: 'launch.html', launch2: 'launch-kinetic.html', launch3: 'launch-editorial.html', launch4: 'launch.html', launch5: 'launch.html', launch6: 'launch-dance.html' }[log.demo] || 'render.html';
await page.goto(`http://127.0.0.1:8765/${PAGE}?theme=${process.env.THEME || 'purple'}`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const { frames: n, total } = await page.evaluate((l) => window.init(l), log);
// The soundtrack's cue sheet (audio.mjs), next to the frames so the encode job gets it too.
if (PAGE.startsWith('launch')) fs.writeFileSync(path.join(FRAMES, 'events.json'), JSON.stringify(await page.evaluate(() => window.events())));
console.log(`render: ${n} frames, ${total.toFixed(1)} s (demo ${(log.frames / log.fps).toFixed(1)} s, ${log.taps.length} taps), ${W}x${H}${EVERY ? `, every ${EVERY}th` : ''}`);
const T0 = Date.now();
let k = 0;
const from = Math.floor((n * SHARD) / SHARDS), to = Math.floor((n * (SHARD + 1)) / SHARDS);
console.log(`render: frames ${from}–${to - 1}`);
for (let i = from; i < to; i++) {
  if (EVERY && i % EVERY) continue;
  const url = await page.evaluate((i) => window.draw(i), i);
  fs.writeFileSync(path.join(FRAMES, String(EVERY ? ++k : i + 1).padStart(5, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  if (i % 120 === 0) console.log(`render: frame ${i}/${n}, ${((Date.now() - T0) / 1000).toFixed(0)} s in`);
}
await browser.close(); server.close();

if (EVERY) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(FRAMES, '%05d.jpg'), '-vf', W < H ? 'scale=360:-1,tile=6x3' : 'scale=640:-1,tile=4x6', '-q:v', '3', path.join(FRAMES, 'sheet-%02d.jpg')]);
} else if (SHARDS === 1) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(log.fps), '-i', path.join(FRAMES, '%05d.jpg'),
    '-c:v', 'libx264', '-profile:v', 'high', '-crf', '13', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-r', String(log.fps), '-movflags', '+faststart', path.join(OUT, 'promo.mp4')]);
}
console.log('render: done');
