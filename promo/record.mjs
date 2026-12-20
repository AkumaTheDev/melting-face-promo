// Step 1 + 2 of the Memecoin Maker promo video (flipgoing's method), frame by frame: a Playwright
// script plays the demo on the real site in a phone-sized Chromium, with the page's clock frozen
// (Date, timers, requestAnimationFrame) and moved on exactly 1/60 s per frame, a sharp screenshot
// after each step. However slow the machine draws, the result is a perfectly smooth 60 fps.
// CSS animations aren't on that clock, so their speed is matched to the stepping through
// DevTools' Animation.setPlaybackRate. The cursor, scrolling and typing are stepped per frame too.
// Taps are logged with their time (render.mjs makes the 3D phone answer them).
//
//   node promo/record.mjs   → promo/out/shots/00001.jpg…, promo/out/log.json
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const OUT = path.resolve(import.meta.dirname, 'out'), SHOTS = path.join(OUT, 'shots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });
const SITE = process.env.SITE || 'https://schizod.io';
const MELTY = '0x1773ed7525221bed64a7e1529ac2629a5f264f2f020ee1494b9b45bac29face';
const MELTY_DEPLOYER = '0x013ef983449fe4aed06631b3035a27cfbb239137cb72375133b5ebbb71c0e5b4';
// 390×790: the site's area on a 390×844 phone under its 54 pt status bar (render.html draws the bar).
const W = 390, H = 790, DSF = Number(process.env.DSF || 2), FPS = 60, STEP = 1000 / FPS;

// A Node timer: Playwright's waitForTimeout can hang once the page's clock is faked.
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const T0 = Date.now(), MAX = Number(process.env.MAX_FRAMES || 1e9);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// launch3 films the Login sheet as a phone sees it (the site lists the phone wallets: Braavos, Xverse,
// OKX, Keplr), so it goes in with a phone's user agent; the other tours stay as they were.
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true, ...(process.env.DEMO === 'launch3' ? { userAgent: PHONE_UA } : {}) });

// Neat 1: no scroll bars; a soft cursor (moved per frame from here, so it is as smooth as the rest).
await context.addInitScript(() => {
  addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = `::-webkit-scrollbar{display:none!important}*{scrollbar-width:none!important}
#promo-cursor{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;z-index:2147483647;pointer-events:none;opacity:0;
background:radial-gradient(circle,rgba(255,255,255,.95) 0 22%,rgba(255,255,255,.35) 23% 60%,rgba(255,255,255,0) 61%);box-shadow:0 0 18px rgba(160,200,255,.6)}`;
    document.head.append(st);
    const c = document.createElement('div'); c.id = 'promo-cursor'; document.body.append(c);
  });
});
// Animated pictures (the Schizodio logo is an animated WebP) play on real time, so in a recording
// slowed to a crawl they race. Here each one's frames are read out and shown on the page's clock
// (the one the recording steps), at their own timing: real speed in the video.
await context.addInitScript(() => {
  if (!('ImageDecoder' in window)) return;
  const done = new WeakSet();
  const play = async (img) => {
    const src = img.currentSrc || img.src;
    if (done.has(img) || !src || src.startsWith('blob:') || !/\.(gif|webp)(\?|#|$)/i.test(src)) return;
    done.add(img);
    try {
      const res = await fetch(src);
      const type = (res.headers.get('content-type') || '').split(';')[0] || (/gif/i.test(src) ? 'image/gif' : 'image/webp');
      const dec = new ImageDecoder({ data: res.body, type });
      await dec.tracks.ready;
      const n = Math.min(240, dec.tracks.selectedTrack.frameCount);
      if (n < 2) return;
      const frames = []; let total = 0;
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        const c = new OffscreenCanvas(image.displayWidth, image.displayHeight);
        c.getContext('2d').drawImage(image, 0, 0);
        const d = Math.max(20, (image.duration || 100000) / 1000);
        frames.push({ url: URL.createObjectURL(await c.convertToBlob({ type: 'image/png' })), d }); total += d;
        image.close();
      }
      await Promise.all(frames.map((f) => { const im = new Image(); im.src = f.url; return im.decode().catch(() => {}); }));
      let last = -1;
      const tick = () => {
        if (!img.isConnected) return;
        let t = performance.now() % total, k = 0;
        while (k < frames.length - 1 && t >= frames[k].d) { t -= frames[k].d; k++; }
        if (k !== last) { last = k; img.removeAttribute('srcset'); img.src = frames[k].url; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    } catch { /* left as it is */ }
  };
  document.addEventListener('load', (e) => { if (e.target instanceof HTMLImageElement) play(e.target); }, true);
});
// The recording has no wallet: on this page only (never on the site), the Memecoin Maker's
// "log in to create" check is skipped so the create flow can be shown. Nothing is launched.
await context.route('**/assets/*.js', async (route) => {
  const r = await route.fetch();
  let body = await r.text();
  const at = body.indexOf('Log in to create a coin');
  if (at > 0) { const i = body.lastIndexOf('if(!', at); if (i > at - 120) body = body.slice(0, i) + 'if(!1&&!' + body.slice(i + 4); }
  await route.fulfill({ response: r, body });
});

// The site's "Get MELTING FACE on your phone" sheet is shown as a visitor who already tapped
// "Not now" (it stays away a week), so it never covers the page being filmed.
await context.addInitScript(() => { try { for (const k of ['mf-install-later-3', 'mm-install-later', 'vent-install-later']) localStorage.setItem(k, String(Date.now())); } catch { /* storage blocked */ } });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
// Pin the screen to DSF device pixels a CSS pixel: the last runs came out at 390x790 (1x).
await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DSF, mobile: true });
await cdp.send('Animation.enable');

const DEMO = process.env.DEMO || 'maker'; // maker | web | nft | launch
const log = { demo: DEMO, size: [W, H], fps: FPS, taps: [], marks: {} };
// When each part of the demo starts (render.html times the captions from these).
const mark = (name) => { log.marks[name] = frame / FPS; };
let frame = 0, last = Date.now(), rate = 1;
const cur = { x: W / 2, y: H * 0.7, shown: 0, scale: 1 };
// The launch adverts draw their own pointer (a fingertip, a hand, a cursor), so their frames are
// recorded clean and the pointer's path is logged per frame instead.
const OWN_POINTER = /^launch/.test(process.env.DEMO || '');
const paintCursor = () => page.evaluate((c) => { const e = document.getElementById('promo-cursor'); if (e) { e.style.opacity = String(c.own ? 0 : c.shown); e.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.scale})`; } }, { ...cur, own: OWN_POINTER });

// One frame: the clock 1/60 s on, CSS animations at the matching speed, a screenshot.
let slow = 0, dsfNow = DSF;
const BUDGET = Number(process.env.BUDGET_MIN || 70) * 60000;
async function shoot() {
  await paintCursor();
  if (OWN_POINTER) (log.cur ||= []).push([+(cur.x / W).toFixed(4), +(cur.y / H).toFixed(4), +cur.shown.toFixed(2), +cur.scale.toFixed(2)]);
  await page.clock.runFor(STEP);
  // Straight from DevTools: Playwright's screenshot waits for the page's next animation frame,
  // which never comes while its clock is frozen.
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
  fs.writeFileSync(path.join(SHOTS, String(++frame).padStart(5, '0') + '.jpg'), Buffer.from(data, 'base64'));
  if (frame === 1) try { const b = Buffer.from(data, 'base64'); let i = 2; while (i < b.length && !(b[i] === 0xff && (b[i + 1] & 0xf0) === 0xc0 && b[i + 1] !== 0xc4)) i += 2 + b.readUInt16BE(i + 2); console.log(`record: frames are ${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}, dpr ${await page.evaluate(() => devicePixelRatio)}`); } catch { /* only a log line */ }
  const real = Date.now() - last; last = Date.now();
  if (frame % 60 === 0) console.log(`record: frame ${frame}, ${real} ms/frame, rate ${rate.toFixed(3)}, ${((Date.now() - T0) / 1000).toFixed(0)} s in`);
  if (frame >= MAX) throw new Error('promo test: frame cap reached');
  // Some screens (the NFT market's 3D holo card) take seconds a frame at 2x in software: after a
  // few slow frames the page drops to 1x (4x fewer pixels; the advert shows the screen at half size).
  slow = real > 3000 ? slow + 1 : 0;
  if (slow >= 10 && dsfNow > 1 && !process.env.KEEP_SHARP) { // a long stall only: the webs stay sharp at 2x
    dsfNow = 1; slow = 0;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: true });
    console.log(`record: frames slow (${real} ms), now at 1x from frame ${frame}`);
  }
  // A hard budget, so the recording always finishes and is saved before the job's time limit.
  if (Date.now() - T0 > BUDGET) throw Object.assign(new Error('promo: time budget reached, the demo ends here'), { budget: true });
  const want = Math.min(1, Math.max(0.005, STEP / real));
  if (Math.abs(want - rate) / rate > 0.15) { rate = want; await cdp.send('Animation.setPlaybackRate', { playbackRate: rate }); }
}
const hold = async (s) => { for (let i = 0, n = Math.round(s * FPS); i < n; i++) await shoot(); };
// Waits off camera (a page loading): the clock runs, nothing is recorded.
let clockOn = false;
async function offCamera(test, ms = 120000, arg, settle = 1200) {
  console.log('record: waiting off camera', ((Date.now() - T0) / 1000).toFixed(0), 's in');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 }); rate = 1;
  const end = Date.now() + ms;
  if (!clockOn) {
    // The site loads on real time; only then is its clock frozen and stepped frame by frame.
    while (Date.now() < end && !(await page.evaluate(test, arg).catch(() => false))) await sleep(250);
    await sleep(settle);
    await page.clock.install(); clockOn = true;
    // paused just ahead of the page's own time (its clock can run a little ahead of Node's)
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 500);
  } else {
    // Already frozen: step its clock along with real time (never jumped, so never into its past).
    let t = Date.now();
    const step = async () => { const now = Date.now(); await page.clock.runFor(Math.max(1, now - t)); t = now; };
    while (Date.now() < end && !(await page.evaluate(test, arg).catch(() => false))) { await sleep(250); await step(); }
    const until = Date.now() + settle;
    while (Date.now() < until) { await sleep(100); await step(); }
  }
  console.log('record: on camera', ((Date.now() - T0) / 1000).toFixed(0), 's in');
  last = Date.now();
}
// Everything on screen loaded: no visible "Loading…" text anywhere, every visible picture in,
// and (need) a selector that only exists once the chain data is there. Waited for off camera, so
// a video never films a half-loaded page.
const loadedTest = (need) => {
  const vis = (el) => { if (!el || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) if (/loading|reading the chain|fetching/i.test(n.nodeValue) && vis(n.parentElement)) return false;
  for (const img of document.images) if (vis(img) && !(img.complete && img.naturalWidth > 0)) return false;
  if (need && !document.querySelector(need)) return false;
  // collection stats (volume, owners) still showing a dash: not in yet
  for (const st of document.querySelectorAll('.stat')) if (vis(st) && /volume|owners/i.test(st.querySelector('dt')?.textContent || '') && /^[—…]/.test((st.querySelector('dd')?.textContent || '').trim())) return false;
  return !document.querySelector('.skeleton:not([hidden]), .skel:not([hidden]), .shimmer:not([hidden])');
};
const ready = (need, ms = 240000) => offCamera(loadedTest, ms, need, 800);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
async function moveTo(x, y, s = 0.55) {
  const x0 = cur.x, y0 = cur.y, n = Math.hypot(x - x0, y - y0) < 4 ? 0 : Math.round(s * FPS); // already there: no move
  for (let i = 1; i <= n; i++) { const k = ease(i / n); cur.x = x0 + (x - x0) * k; cur.y = y0 + (y - y0) * k; cur.shown = Math.min(1, cur.shown + 0.12); await page.mouse.move(cur.x, cur.y); await shoot(); }
}
async function tapAt(x, y) {
  await moveTo(x, y);
  log.taps.push({ t: frame / FPS, x: x / W, y: y / H });
  for (const s of [0.9, 0.8, 0.74]) { cur.scale = s; await shoot(); }
  await page.mouse.click(x, y);
  for (const s of [0.8, 0.9, 1]) { cur.scale = s; await shoot(); }
}
async function box(locator, ms = 8000) {
  const el = page.locator(locator).first();
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await el.isVisible().catch(() => false)) break; await page.clock.runFor(STEP); await sleep(30); }
  await el.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {});
  return el.boundingBox();
}
async function tap(locator) { const b = await box(locator); if (!b) throw new Error('not found: ' + locator); await tapAt(b.x + b.width / 2, b.y + b.height / 2); }
async function tryTap(locator) { const b = await box(locator, 4000).catch(() => null); if (b) await tapAt(b.x + b.width / 2, b.y + b.height / 2); return !!b; }
// A smooth scroll: the wheel in small steps, one per frame, eased.
async function scroll(x, y, dy, s = 0.9) {
  await moveTo(x, y, 0.35);
  log.taps.push({ t: frame / FPS, x: x / W, y: y / H, swipe: true });
  const n = Math.round(s * FPS); let done = 0;
  for (let i = 1; i <= n; i++) { const to = dy * ease(i / n); await page.mouse.wheel(0, to - done); done = to; await shoot(); }
}
// Press on a tile and scroll while still pressing, then let go: the page flashes that tile's colour
// on the press and drifts toward the NFT in the middle as it scrolls. Nothing opens.
async function pressScroll(x, y, dy, s = 0.9) {
  await moveTo(x, y, 0.3);
  log.taps.push({ t: frame / FPS, x: x / W, y: y / H, swipe: true });
  for (const sc of [0.9, 0.8, 0.74]) { cur.scale = sc; await shoot(); }
  await page.mouse.down();
  for (let i = 0; i < 8; i++) await shoot();
  const n = Math.round(s * FPS); let done = 0;
  for (let i = 1; i <= n; i++) { const to = dy * ease(i / n); await page.mouse.wheel(0, to - done); done = to; await shoot(); }
  await page.mouse.move(x + 6, y + 4); await page.mouse.up();
  for (const sc of [0.8, 0.9, 1]) { cur.scale = sc; await shoot(); }
}
async function typeText(text) { for (const ch of text) { await page.keyboard.type(ch); await hold(0.07); } }
async function typeInto(locator, text) { await tap(locator); await hold(0.15); await typeText(text); await hold(0.3); }

// A drag (a finger across the screen), eased, one step per frame.
async function drag(x0, y0, x1, y1, s = 1.2, button = 'left') {
  await moveTo(x0, y0, 0.35);
  log.taps.push({ t: frame / FPS, x: x0 / W, y: y0 / H, swipe: true });
  await page.mouse.down({ button });
  const n = Math.round(s * FPS);
  for (let i = 1; i <= n; i++) { const k = ease(i / n); cur.x = x0 + (x1 - x0) * k; cur.y = y0 + (y1 - y0) * k; await page.mouse.move(cur.x, cur.y); await shoot(); }
  await page.mouse.up({ button });
}

// The Memecoin Maker: the board, a coin made (never launched), a live coin.
async function maker() {
  // Scene 1: the Memecoin Maker board.
  await page.goto(`${SITE}/market/?c=coins`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => !!document.querySelector('.cn-card') && !document.body.classList.contains('booting'));
  await ready();
  mark('board');
  await hold(1.2);
  await moveTo(W * 0.5, H * 0.72, 0.6);
  await hold(0.6);
  await scroll(W * 0.5, H * 0.72, 260);
  await hold(0.6);
  await scroll(W * 0.5, H * 0.6, -260);
  await hold(0.4);

  // Scene 2: create a coin, every option, up to the first-buy step (never launched).
  mark('create');
  await tap('.cn-create-btn');
  await hold(0.9);
  await typeInto('input[placeholder="Melting Pepe"]', 'Melting Moon');
  await typeInto('input[placeholder="MPEPE"]', 'MMOON');
  const file = page.locator('.cn-pic input[type=file]').first();
  await file.setInputFiles(path.join(import.meta.dirname, 'coin.webp')).catch((e) => console.log('record: picture not set', e.message));
  await hold(0.8);
  await typeInto('textarea[placeholder="What is it?"]', 'Melts faces. Locked liquidity from the first block.');
  // The pair picker opened (any Starknet coin), then SCHIZODIO picked again.
  mark('pair');
  if (await tryTap('.cn-pp-btn')) { await hold(2.2); await tryTap('button.cn-pp-row.on'); await hold(0.5); }
  mark('cap');
  await scroll(W * 0.5, H * 0.65, 300);
  await hold(0.3);
  await tryTap('button.pill:text-is("$10k")'); await hold(0.6);
  await tryTap('button:has-text("Show more options")'); await hold(0.5);
  mark('curve');
  await scroll(W * 0.5, H * 0.65, 320);
  await tryTap('button.cn-curve:has-text("Deep")'); await hold(0.6);
  mark('fee');
  await scroll(W * 0.5, H * 0.65, 300);
  await tryTap('button.pill:text-is("2%")'); await hold(0.6);
  await scroll(W * 0.5, H * 0.65, 260);
  // No wallet here, so the fee wallet is filled in (on the site it is the creator's own).
  await page.fill('input[placeholder="0x… wallet"]', MELTY_DEPLOYER).catch(() => {});
  await hold(0.3);
  await tap('button.cn-go');
  await hold(1.2);
  await tryTap('input[placeholder="0"]');
  await typeText('25');
  await hold(2.2);

  // Scene 3: a live Melting Face coin, $MELTY.
  await page.goto(`${SITE}/market/?c=coins&coin=${MELTY}`, { waitUntil: 'domcontentloaded' });
  cur.shown = 0;
  await offCamera(() => !/Loading coin/.test(document.body.innerText) && /MELTY/.test(document.body.innerText) && !document.body.classList.contains('booting'));
  await ready();
  mark('coin');
  await hold(1.4);
  await scroll(W * 0.5, H * 0.7, 300, 1.1);
  await hold(1.2);
  await scroll(W * 0.5, H * 0.5, -300, 1.1);
  await hold(1.5);
}

// Spiderwebs on SCHIZODIO: the search, the chain read, the map building itself, turned and zoomed,
// a web tapped (its ties light up), the creator's egg tapped until it hatches, the dead wallet's
// skull, the silk pulled apart and mending, the holders.
const SCHIZODIO = '0x00acc2fa3bb7f6a6726c14d9e142d51fe3984dbfa32b5907e1e76425177875e2';
// Spiderwebs flies its camera right up to a wallet's web when that wallet is tapped in the holders
// list, and stays there once the card is closed: that's how the demo gets close to each web.
const SIDE = '.sw-side:not([hidden])';
const mapMid = () => page.evaluate(() => {
  const r = document.querySelector('.sw-labels').parentElement.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
// which: a holder's rank (0 = the biggest), 'creator' or 'dead'.
async function flyTo(which) {
  if (!(await page.locator(SIDE).count())) { await tap('button.sw-holders:not(.sw-play-btn)'); await hold(1.0); }
  // the row may be further down the list: more rows, scrolled into view (no frames pass)
  const idx = await page.evaluate((which) => {
    const find = () => {
      const rows = [...document.querySelectorAll('.sw-side button.sw-row')];
      const k = typeof which === 'number' ? (rows[which] ? which : -1)
        : rows.findIndex((r) => [...r.querySelectorAll('em')].some((e) => e.textContent.trim() === which));
      return [rows, k];
    };
    let [rows, k] = find();
    for (let n = 0; n < 12 && k < 0 && document.querySelector('.sw-more'); n++) { document.querySelector('.sw-more').click(); [rows, k] = find(); }
    if (k >= 0) rows[k].scrollIntoView({ block: 'center' });
    return k;
  }, which);
  if (idx < 0) { console.log('record: no row for', which); return false; }
  const row = `${SIDE} button.sw-row >> nth=${idx}`;
  await hold(0.4);
  await tap(row);
  await hold(0.6);
  await hold(0.6);
  // On a phone the list covers the whole screen (and its Holders button), so the list and the
  // card are put away directly; the camera stays at the web.
  await page.evaluate(() => {
    const side = document.querySelector('.sw-side');
    if (side && !side.hidden) document.querySelector('button.sw-holders:not(.sw-play-btn)')?.click();
    document.querySelector('.sw-card:not([hidden]) .sw-x')?.click();
  });
  await hold(1.8);                                  // the end of the flight
  if (await page.locator(SIDE).count()) console.log('record: the list is still open');
  return true;
}
async function zoom(dy, s) { const m = await mapMid(); await scroll(m.x, m.y, dy, s); }
// Where Spiderwebs has put its name tags this frame: the first translate() of each tag is its
// web's point on screen. lit: the tags of a lit web and the wallets tied to it (else the big labels).
const tagPts = (lit) => page.evaluate((lit) => {
  const box = document.querySelector('.sw-labels'); if (!box) return [];
  const r = box.parentElement.getBoundingClientRect();
  return [...box.querySelectorAll(lit ? '.sw-label.tag' : '.sw-label:not(.tag)')].map((el) => {
    const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform);
    return m && el.style.opacity !== '0' ? { x: r.left + Number(m[1]), y: r.top + Number(m[2]), me: el.classList.contains('me'), text: el.textContent } : null;
  }).filter(Boolean);
}, lit);
const inView = (p) => p && p.x > 40 && p.x < W - 40 && p.y > 200 && p.y < H - 150;
// Slide the map (two-finger pan, here the right button) so the point lands in the middle.
async function centre(p, s = 1.8) { const m = await mapMid(); if (Math.hypot(p.x - m.x, p.y - m.y) > 12) await drag(p.x, p.y, m.x, m.y, s, 'right'); await hold(0.3); }
// Light a web: bring it to the middle slowly, tap it, and let its ties and pulses show.
async function light(p, watch = 2.6) { await centre(p); const m = await mapMid(); await tapAt(m.x, m.y); await hold(watch); }
// The next wallet along the path: a tied wallet's tag on screen, not the lit one, not one seen yet.
async function nextOnPath(seen) {
  const tags = (await tagPts(true)).filter((t) => !t.me && inView(t) && !seen.has(t.text));
  const m = await mapMid();
  tags.sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
  return tags[Math.min(1, tags.length - 1)] || null; // the second nearest: a real hop, not a neighbour
}
async function web() {
  await page.goto(`${SITE}/market/?c=web`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => !!document.querySelector('.sw-input') && !document.body.classList.contains('booting'));
  mark('search');
  await hold(0.8);
  await typeInto('.sw-input', 'SCHIZODIO');
  await hold(1.6); // the suggestions
  // the coin, not the NFT collection of the same name
  if (!(await tryTap('.sw-sugg .find-row:has(small:has-text("$SCHIZODIO"))'))) {
    await page.fill('.sw-input', SCHIZODIO).catch(() => {});
    await tap('.sw-go');
  }
  mark('scan');
  await hold(2.4); // the chain being read
  // Off camera until the map exists, then straight back on: its build-up is filmed.
  await offCamera(() => { const b = document.querySelector('button.sw-holders:not(.sw-play-btn)'); const l = document.querySelector('.sw-loader'); return !!b && !b.hidden && (!l || l.hidden); }, 900000, undefined, 0);
  await ready();
  // The map from above (its own face-on view): the webs spin into place, then a slow zoom in.
  mark('map');
  await hold(3.4);
  await zoom(-1800, 4.0); // in close, still from above
  await hold(1.0);
  // Tap a big web: its ties light up and pulses run along them the way the coins went.
  mark('lit');
  const seen = new Set();
  const bigs = (await tagPts(false)).filter((t) => inView(t) && /%$/.test(t.text) && !/Dust|Dead|Creator/.test(t.text));
  const m0 = await mapMid();
  bigs.sort((a, b) => Math.hypot(a.x - m0.x, a.y - m0.y) - Math.hypot(b.x - m0.x, b.y - m0.y));
  if (bigs[0]) { seen.add(bigs[0].text); await light(bigs[0], 2.8); }
  else { await tapAt(m0.x, m0.y); await hold(2.8); }
  // In slowly on the pulses running along its ties, then back out to see where they all go.
  mark('flow');
  await zoom(-1100, 3.6);
  await hold(2.8);
  await zoom(600, 3.0); // out a little: its ties reaching the next wallets, still close
  await hold(1.0);
  // Follow the coins: tap a wallet it's tied to, then one tied to that.
  mark('path');
  for (let hop = 0; hop < 3; hop++) {
    const next = await nextOnPath(seen);
    if (!next) { console.log('record: no next wallet on the path', hop); break; }
    seen.add(next.text);
    await light(next, 2.6);
    if (hop === 1) { await zoom(-700, 2.8); await hold(2.0); await zoom(600, 2.6); await hold(0.6); }
  }
  // the creator's egg: flown to, tapped until it cracks open and hatches
  mark('egg');
  await page.evaluate(() => document.querySelector('.sw-card:not([hidden]) .sw-x')?.click());
  if (await flyTo('creator')) {
    await zoom(-400, 1.6);
    await hold(0.8);
    const m = await mapMid();
    for (let k = 0; k < 9; k++) { await tapAt(m.x + (k % 2 ? 3 : -3), m.y); await hold(k < 6 ? 0.35 : 0.8); }
    await hold(2.4); // the hatch
    await tapAt(m.x + 34, m.y + 30); // beside the snake: its web lights up round it
    await hold(3.2);
  }
  // pull the silk apart and watch it rebuild
  mark('pull');
  if (await flyTo(0)) {
    await zoom(-500, 1.8);
    const m = await mapMid();
    await tapAt(m.x, m.y); // lit, so the torn silk glows
    await hold(1.2);
    await drag(m.x + 6, m.y + 6, Math.min(W - 24, m.x + 140), Math.min(H - 130, m.y + 200), 1.6);
    await hold(0.5);
    await drag(m.x - 6, m.y - 4, Math.max(24, m.x - 140), Math.max(170, m.y - 170), 1.5);
    await hold(4.5); // the silk spins itself back
  }
  // the holders: ranks, bundles, PnL
  mark('holders');
  await tap('button.sw-holders:not(.sw-play-btn)');
  await hold(1.6);
  await scroll(W * 0.6, H * 0.6, 260, 1.2);
  await hold(0.8);
  mark('card');
  if (!(await tryTap(`${SIDE} button.sw-row >> nth=2`))) await tryTap(`${SIDE} button.sw-row >> nth=0`);
  await hold(0.3);
  await ready();
  await hold(2.3);
  await scroll(W * 0.5, H * 0.78, 260, 1.2);
  await hold(1.4);
  // back up to the whole map from above, slowly
  mark('end');
  await page.evaluate(() => { const side = document.querySelector('.sw-side'); if (side && !side.hidden) document.querySelector('button.sw-holders:not(.sw-play-btn)')?.click(); document.querySelector('.sw-card:not([hidden]) .sw-x')?.click(); });
  await hold(0.6);
  await zoom(2400, 3.6);
  await hold(2.0);
}

// The NFT market on Schizodio: the collection, listings, a holo card flipped to its traits, activity.
async function nft() {
  await page.goto(`${SITE}/market/?c=schizodio`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => document.querySelectorAll('#grid .nft').length > 6 && !document.body.classList.contains('booting') && document.getElementById('boot')?.offsetParent == null);
  await page.evaluate(() => document.getElementById('stats')?.scrollIntoView({ block: 'center' }));
  await ready('#grid .nft .pr:not(.none)', 420000); // the listings and the volume are in
  await page.evaluate(() => scrollTo(0, 0));
  mark('board');
  await hold(1.4);
  await moveTo(W * 0.5, H * 0.7, 0.6);
  await scroll(W * 0.5, H * 0.7, 420, 1.2);
  await hold(0.8);
  await scroll(W * 0.5, H * 0.7, 300, 1.0);
  await hold(0.6);
  mark('listed');
  await tryTap('button.view[data-view="listed"]');
  await hold(0.3);
  await ready('#grid .nft .pr:not(.none)');
  await hold(1.1);
  if (!(await page.locator('#grid button.nft').count())) { await tryTap('button.view[data-view="all"]'); await hold(0.8); }
  await scroll(W * 0.5, H * 0.7, 260, 1.0);
  await hold(0.6);
  mark('item');
  await tap('#grid button.nft >> nth=1');
  await hold(0.05);
  await ready(); // the price, owner and traits, not "Loading…"
  await hold(0.9);
  // tilt the card with a finger
  await drag(W * 0.35, H * 0.35, W * 0.65, H * 0.45, 1.0);
  await hold(0.5);
  mark('traits');
  if (await tryTap('.flip-btn')) { await hold(2.2); await tryTap('.flip-btn'); await hold(0.8); }
  mark('buy');
  await scroll(W * 0.5, H * 0.7, 380, 1.1);
  await hold(1.0);
  await scroll(W * 0.5, H * 0.7, 380, 1.1);
  await hold(1.0);
  await page.keyboard.press('Escape').catch(() => {});
  await hold(0.4);
  // the sheet covers the screen, so a tap can't reach its backdrop: close it the way a backdrop tap does
  await page.evaluate(() => { const b = document.getElementById('sheetBack'); if (b && !b.hidden) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await hold(0.6);
  mark('activity');
  await page.evaluate(() => document.querySelector('button.view[data-view="activity"]')?.scrollIntoView({ block: 'center' }));
  await hold(0.2);
  if (!(await tryTap('button.view[data-view="activity"]'))) console.log('record: no Activity button');
  await hold(0.3);
  await ready();
  await hold(1.3);
  await scroll(W * 0.5, H * 0.7, 300, 1.0);
  await hold(2.0);
}

// The MELTING FACE launch adverts (each under 20 s in all, so each recording is about 12-13 s).
// Three different tours of the live market, nothing staged: every screen is waited for off camera
// until it has fully loaded (prices, stats, pictures).
async function openMarket(slug = 'schizodio') {
  await page.goto(`${SITE}/market/?c=${slug}`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => document.querySelectorAll('#grid .nft').length > 6 && !document.body.classList.contains('booting') && document.getElementById('boot')?.offsetParent == null);
  await page.evaluate(() => document.getElementById('stats')?.scrollIntoView({ block: 'center' }));
  await ready('#grid .nft .pr:not(.none)', 420000);
  await page.evaluate(() => { document.getElementById('scroll')?.scrollTo(0, 0); scrollTo(0, 0); });
  await ready('#grid .nft .pr:not(.none)');
}
const toView = (v) => page.evaluate((v) => document.querySelector(`button.view[data-view="${v}"]`)?.scrollIntoView({ block: 'center' }), v);
const closeSheet = () => page.evaluate(() => { const b = document.getElementById('sheetBack'); if (b && !b.hidden) b.dispatchEvent(new MouseEvent('click', { bubbles: true })); });

// A sideways swipe on an open NFT: the site moves to the next one (a quick drag, under 0.9 s).
async function swipeCard(dir = 1) {
  await drag(W * (dir > 0 ? 0.78 : 0.22), H * 0.4, W * (dir > 0 ? 0.2 : 0.8), H * 0.42, 0.42);
  await hold(0.05);
  await ready();
}

// 1 (launch): the tour. The board, the listings scrolled, an NFT opened and swiped through, the
// Buy sheet with its token picker open (offers in any token).
async function launch() {
  await openMarket();
  mark('board');
  await hold(0.9);
  mark('listed');
  await toView('listed');
  await tryTap('button.view[data-view="listed"]');
  await ready('#grid .nft .pr:not(.none)');
  await hold(0.2);
  // the colour show: press tiles (left, right, left) and scroll on, no words over it
  mark('colour');
  await pressScroll(W * 0.27, H * 0.62, 620, 0.85);
  await ready('#grid .nft .pr:not(.none)');
  await pressScroll(W * 0.73, H * 0.66, 620, 0.85);
  await ready('#grid .nft .pr:not(.none)');
  await pressScroll(W * 0.27, H * 0.6, 620, 0.85);
  await ready('#grid .nft .pr:not(.none)');
  await hold(0.15);
  mark('item');
  await tap('#grid button.nft >> nth=0');
  await hold(0.05);
  await ready();
  await hold(0.5);
  mark('swipe');
  await swipeCard(1); await hold(0.35);
  await swipeCard(1); await hold(0.35);
  await closeSheet();
  await hold(0.2);
  mark('buy');
  await tap('#buyBtn');
  await hold(0.05);
  await ready();
  await hold(0.6);
  mark('tokens');
  if (await tryTap('.trade .coin-box')) await hold(1.3); else await hold(0.8);
}

// 2 (launch2): the activity feed. Sales, listings and offers filtered in turn, everything, then
// one NFT opened from it and swiped to the next.
async function launch2() {
  await openMarket();
  await page.evaluate(() => document.querySelector('button.view[data-view="activity"]')?.click());
  await ready('.act-row');
  await page.evaluate(() => { document.querySelector('button.view[data-view="activity"]')?.scrollIntoView({ block: 'start' }); });
  await ready('.act-row');
  mark('activity');
  await hold(0.7);
  for (const [label, m, dy] of [['Sales', 'sales', 0], ['Listings', 'listings', 520], ['Offers', 'offers', 0], ['All', 'all', 620]]) {
    if (dy === 0) await page.evaluate(() => document.querySelector('.act-filters')?.scrollIntoView({ block: 'center' }));
    else await page.evaluate(() => document.querySelector('.act-filters')?.scrollIntoView({ block: 'start' }));
    mark(m);
    await tryTap(`.act-filters button.pill:has-text("${label}")`);
    await ready('.act-row, .act-list .note');
    await hold(0.6);
    if (dy) { await scroll(W * 0.5, H * 0.7, dy, 1.0); await ready('.act-row'); await hold(0.2); }
  }
  mark('item');
  if (await tryTap('.act-row[role="button"] >> nth=1')) { await ready(); await hold(0.5); await swipeCard(1); await hold(0.6); } else await hold(0.8);
}

// 3 (launch3): every way in, every collection. The Login sheet's options shown (nothing signed
// in), then Schizodio and four more Starknet collections from the strip.
async function launch3() {
  await openMarket();
  mark('login');
  await hold(0.5);
  await tap('#wallet');
  await hold(0.05);
  await ready();
  await hold(1.7); // long enough to read every option
  await closeSheet();
  await hold(0.25);
  mark('c0');
  await scroll(W * 0.5, H * 0.7, 420, 0.8);
  await hold(0.2);
  const next = [['Bloberts', 'c1'], ['Bald Kings', 'c2'], ['Shielded Cat', 'c3'], ['Ducks Frens', 'c4']];
  for (const [name, m] of next) {
    await scroll(W * 0.5, H * 0.6, -420, 0.45);
    await page.evaluate((q) => { const el = [...document.querySelectorAll('#colls button.coll')].find((b) => b.textContent.includes(q)); el?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, name);
    if (!(await tryTap(`#colls button.coll:has-text("${name}")`))) { console.log('record: no chip', name); continue; }
    mark(m);
    await ready('#grid .nft');
    await hold(0.7);
    await scroll(W * 0.5, H * 0.7, 420, 0.75);
    await hold(0.15);
  }
}

// 4 (launch4): Spiderwebs mapping $BRRR, for the cinematic advert: the map builds itself, a whale's
// web lit with its ties, the coins followed wallet to wallet, the holders list. The advert draws
// the fingertip: map drags are logged as pans (the pointer really moves), and the finger lifts
// away while the map zooms.
const BRRR = '0x067737cbee9be3e3042ca86ef41598af7cc36fa6e109193c165b854de07d1df7';
async function lift() { for (let i = 0; i < 8 && cur.shown > 0; i++) { cur.shown = Math.max(0, cur.shown - 0.14); await shoot(); } }
async function zoomOff(dy, s) { await lift(); const m = await mapMid(); await page.mouse.move(m.x, m.y); const n = Math.round(s * FPS); let done = 0; for (let i = 1; i <= n; i++) { const to = dy * ease(i / n); await page.mouse.wheel(0, to - done); done = to; await shoot(); } }
async function pan(x0, y0, x1, y1, s = 1.2) {
  await moveTo(x0, y0, 0.35);
  log.taps.push({ t: frame / FPS, x: x0 / W, y: y0 / H, pan: true });
  for (const sc of [0.9, 0.8, 0.74]) { cur.scale = sc; await shoot(); }
  await page.mouse.down({ button: 'right' });
  const n = Math.round(s * FPS);
  for (let i = 1; i <= n; i++) { const k = ease(i / n); cur.x = x0 + (x1 - x0) * k; cur.y = y0 + (y1 - y0) * k; await page.mouse.move(cur.x, cur.y); await shoot(); }
  await page.mouse.up({ button: 'right' });
  for (const sc of [0.8, 0.9, 1]) { cur.scale = sc; await shoot(); }
}
async function lightAt(p, watch) { const m = await mapMid(); if (Math.hypot(p.x - m.x, p.y - m.y) > 12) await pan(p.x, p.y, m.x, m.y, 1.1); await hold(0.15); await tapAt(m.x, m.y); await hold(watch); }
async function launch4() {
  // The page's clock is frozen (offCamera) before the map is made: the map times its fade-in from
  // the clock it starts on, so a map built first and frozen after stays invisible.
  await page.goto(`${SITE}/spiderwebs/`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => !!document.querySelector('.sw-input') && !document.body.classList.contains('booting'));
  await page.fill('.sw-input', BRRR);
  await page.click('.sw-go');
  await offCamera(() => { const b = document.querySelector('button.sw-holders:not(.sw-play-btn)'); const l = document.querySelector('.sw-loader'); return !!b && !b.hidden && (!l || l.hidden); }, 900000, undefined, 0);
  await ready();
  mark('map');
  await hold(2.4);                 // the webs spin into place
  await zoomOff(-1500, 2.0);       // in close
  mark('lit');
  const seen = new Set();
  const bigs = (await tagPts(false)).filter((t) => inView(t) && /%$/.test(t.text) && !/Dust|Dead|Creator/.test(t.text));
  const m0 = await mapMid();
  bigs.sort((a, b) => Math.hypot(a.x - m0.x, a.y - m0.y) - Math.hypot(b.x - m0.x, b.y - m0.y));
  if (bigs[0]) { seen.add(bigs[0].text); await lightAt(bigs[0], 2.0); } else { await tapAt(m0.x, m0.y); await hold(2.0); }
  await zoomOff(-700, 1.4);        // in on the pulses running along its ties
  await hold(0.6);
  mark('path');
  for (let hop = 0; hop < 2; hop++) {
    const next = await nextOnPath(seen);
    if (!next) { console.log('record: no next wallet', hop); break; }
    seen.add(next.text);
    await lightAt(next, 1.5);
  }
  mark('holders');
  await page.evaluate(() => document.querySelector('.sw-card:not([hidden]) .sw-x')?.click());
  await tap('button.sw-holders:not(.sw-play-btn)');
  await hold(1.0);
  await scroll(W * 0.6, H * 0.6, 300, 1.0);
  await hold(1.2);
}

// 5 (launch5): the NFT market's tools, for the cinematic advert: the trait filter (rarest values
// first, with how many share each), the grid narrowing, an NFT's card flipped to its traits and
// rarity rank, then the Buy sheet's token picker (every token the market takes). The advert adds
// the buyback scene after it.
async function launch5() {
  await openMarket();
  mark('traits');
  await hold(0.4);
  await tap('#traitsBtn');
  await hold(0.35);
  await tap('.tf details:nth-of-type(1) summary');
  await hold(0.5);
  await tryTap('.tf details[open] .vals button.pill >> nth=2');
  await hold(0.5);
  await closeSheet();
  await hold(0.1);
  // undo it off camera if it left nothing to show
  if (!(await page.locator('#grid .nft').count())) { await page.evaluate(() => { document.querySelector('#traitsBtn').click(); [...document.querySelectorAll('.go-row button')].find((b) => b.textContent === 'Clear')?.click(); }); await offCamera(() => true, 5000, undefined, 600); }
  await hold(0.4);
  mark('rarity');
  await tap('#grid .nft >> nth=0');
  await hold(0.05);
  await ready();
  await hold(0.4);
  if (!(await tryTap('.flip-btn'))) await tryTap('.card');
  await hold(1.5);
  await closeSheet();
  await hold(0.1);
  mark('tokens');
  // clear the filter (off camera) so the Buy sheet has a floor to buy
  await page.evaluate(() => { document.querySelector('#traitsBtn').click(); [...document.querySelectorAll('.go-row button')].find((b) => b.textContent === 'Clear')?.click(); });
  await offCamera(() => true, 5000, undefined, 700);
  await tap('#buyBtn');
  await hold(0.05);
  await ready();
  await hold(0.3);
  if (await tryTap('.trade .coin-box')) await hold(1.6); else await hold(0.8);
}

try {
  // launch6 (the dance advert, launch-dance.html) shows the launch tour on the phone in the character's hand
  await { maker, web, nft, launch, launch2, launch3, launch4, launch5, launch6: launch }[DEMO]();
} catch (e) {
  if (!e.budget) throw e;
  console.log('record:', e.message);
} finally {
  log.frames = frame;
  fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log, null, 1));
  await browser.close();
  console.log(`record: ${frame} frames (${(frame / FPS).toFixed(1)} s), ${log.taps.length} taps`);
}
