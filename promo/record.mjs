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
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, isMobile: true, hasTouch: true });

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
// The recording has no wallet: on this page only (never on the site), the Memecoin Maker's
// "log in to create" check is skipped so the create flow can be shown. Nothing is launched.
await context.route('**/assets/*.js', async (route) => {
  const r = await route.fetch();
  let body = await r.text();
  const at = body.indexOf('Log in to create a coin');
  if (at > 0) { const i = body.lastIndexOf('if(!', at); if (i > at - 120) body = body.slice(0, i) + 'if(!1&&!' + body.slice(i + 4); }
  await route.fulfill({ response: r, body });
});

const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Animation.enable');

const DEMO = process.env.DEMO || 'maker'; // maker | web | nft
const log = { demo: DEMO, size: [W, H], fps: FPS, taps: [], marks: {} };
// When each part of the demo starts (render.html times the captions from these).
const mark = (name) => { log.marks[name] = frame / FPS; };
let frame = 0, last = Date.now(), rate = 1;
const cur = { x: W / 2, y: H * 0.7, shown: 0, scale: 1 };
const paintCursor = () => page.evaluate((c) => { const e = document.getElementById('promo-cursor'); if (e) { e.style.opacity = String(c.shown); e.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.scale})`; } }, cur);

// One frame: the clock 1/60 s on, CSS animations at the matching speed, a screenshot.
let slow = 0, dsfNow = DSF;
const BUDGET = Number(process.env.BUDGET_MIN || 70) * 60000;
async function shoot() {
  await paintCursor();
  await page.clock.runFor(STEP);
  // Straight from DevTools: Playwright's screenshot waits for the page's next animation frame,
  // which never comes while its clock is frozen.
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
  fs.writeFileSync(path.join(SHOTS, String(++frame).padStart(5, '0') + '.jpg'), Buffer.from(data, 'base64'));
  const real = Date.now() - last; last = Date.now();
  if (frame % 60 === 0) console.log(`record: frame ${frame}, ${real} ms/frame, rate ${rate.toFixed(3)}, ${((Date.now() - T0) / 1000).toFixed(0)} s in`);
  if (frame >= MAX) throw new Error('promo test: frame cap reached');
  // Some screens (the NFT market's 3D holo card) take seconds a frame at 2x in software: after a
  // few slow frames the page drops to 1x (4x fewer pixels; the advert shows the screen at half size).
  slow = real > 1500 ? slow + 1 : 0;
  if (slow >= 5 && dsfNow > 1) {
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
  if (clockOn) await page.clock.resume();
  const end = Date.now() + ms;
  while (Date.now() < end && !(await page.evaluate(test, arg).catch(() => false))) await sleep(250);
  await sleep(settle);
  // The site loads on real time; only now is its clock frozen and stepped frame by frame.
  if (!clockOn) { await page.clock.install(); clockOn = true; }
  await page.clock.pauseAt(Date.now() + 50);
  console.log('record: on camera', ((Date.now() - T0) / 1000).toFixed(0), 's in');
  last = Date.now();
}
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
async function typeText(text) { for (const ch of text) { await page.keyboard.type(ch); await hold(0.07); } }
async function typeInto(locator, text) { await tap(locator); await hold(0.15); await typeText(text); await hold(0.3); }

// A drag (a finger across the screen), eased, one step per frame.
async function drag(x0, y0, x1, y1, s = 1.2) {
  await moveTo(x0, y0, 0.35);
  log.taps.push({ t: frame / FPS, x: x0 / W, y: y0 / H, swipe: true });
  await page.mouse.down();
  const n = Math.round(s * FPS);
  for (let i = 1; i <= n; i++) { const k = ease(i / n); cur.x = x0 + (x1 - x0) * k; cur.y = y0 + (y1 - y0) * k; await page.mouse.move(cur.x, cur.y); await shoot(); }
  await page.mouse.up();
}

// The Memecoin Maker: the board, a coin made (never launched), a live coin.
async function maker() {
  // Scene 1: the Memecoin Maker board.
  await page.goto(`${SITE}/market/?c=coins`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => !!document.querySelector('.cn-card') && !document.body.classList.contains('booting'));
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
// Where a labelled web is on screen right now: Spiderwebs moves each label onto its web every
// frame (translate(x, y) is the web's projected centre), so the label says where to tap.
const webAt = (re) => page.evaluate((src) => {
  const re = new RegExp(src);
  for (const el of document.querySelectorAll('.sw-labels .sw-label:not(.tag)')) {
    if (!re.test(el.textContent)) continue;
    const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform), r = el.parentElement.getBoundingClientRect();
    if (m) return { x: r.left + Number(m[1]), y: r.top + Number(m[2]), dead: /Dead wallet/.test(el.textContent) };
  }
  return null;
}, re.source);
const onScreen = (p) => p && p.x > 20 && p.x < W - 20 && p.y > 150 && p.y < H - 120;
async function closeCard() { await tryTap('.sw-card:not([hidden]) .sw-x'); await hold(0.5); }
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
  mark('map');
  await hold(3.2); // the webs spin themselves into place
  // turn the whole map, then in close and back out
  mark('move');
  await drag(W * 0.2, H * 0.62, W * 0.82, H * 0.5, 1.8);
  await hold(0.5);
  await scroll(W * 0.5, H * 0.5, -700, 1.4);
  await hold(0.8);
  await scroll(W * 0.5, H * 0.5, 500, 1.2);
  await hold(0.5);
  // a big holder's web: its ties to other wallets light up
  mark('lit');
  const big = await webAt(/^\d+(\.\d+)?%$/);
  if (onScreen(big)) { await tapAt(big.x, big.y); await hold(3.0); await closeCard(); }
  // the creator: its label flies the camera to its web, then the egg is tapped until it hatches
  mark('egg');
  if (await tryTap('.sw-label:has-text("Creator")')) {
    await hold(2.2); // the flight to its web
    await closeCard();
    for (let k = 0; k < 9; k++) {
      const egg = await webAt(/^Creator/);
      if (!onScreen(egg)) break;
      await tapAt(egg.x, egg.y);
      await hold(k < 6 ? 0.25 : 0.6);
    }
    await hold(2.4); // the hatch
  }
  // the dead wallet: the fire skull (its label sits just under it)
  mark('dead');
  await scroll(W * 0.5, H * 0.5, 600, 1.0); // back out to find it
  await hold(0.5);
  const dead = await webAt(/^Dead wallet/);
  if (onScreen(dead)) { await tapAt(dead.x, dead.y - 26); await hold(3.0); await closeCard(); }
  // pull the silk: grab near a web, drag hard so threads snap, let go, and watch it mend
  mark('pull');
  const w2 = (await webAt(/^\d+(\.\d+)?%$/)) || { x: W * 0.5, y: H * 0.5 };
  if (onScreen(w2)) {
    await drag(w2.x + 10, w2.y + 10, Math.min(W - 30, w2.x + 170), Math.min(H - 140, w2.y + 230), 1.6);
    await hold(0.6);
    await drag(w2.x - 12, w2.y - 8, Math.max(30, w2.x - 170), Math.max(170, w2.y - 200), 1.4);
    await hold(4.0); // the silk spins itself back
  }
  // the holders: ranks, bundles, PnL
  mark('holders');
  await tap('button.sw-holders:not(.sw-play-btn)');
  await hold(1.6);
  await scroll(W * 0.6, H * 0.6, 260, 1.0);
  await hold(0.8);
  mark('card');
  if (!(await tryTap('.sw-side button.sw-row >> nth=2'))) await tryTap('.sw-side button.sw-row >> nth=0');
  await hold(2.6);
  await scroll(W * 0.5, H * 0.78, 260, 1.0);
  await hold(1.6);
  // the whole map once more, turning slowly
  mark('end');
  await closeCard();
  await drag(W * 0.75, H * 0.55, W * 0.3, H * 0.5, 2.0);
  await hold(2.0);
}

// The NFT market on Schizodio: the collection, listings, a holo card flipped to its traits, activity.
async function nft() {
  await page.goto(`${SITE}/market/?c=schizodio`, { waitUntil: 'domcontentloaded' });
  await offCamera(() => document.querySelectorAll('#grid .nft').length > 6 && !document.body.classList.contains('booting') && document.getElementById('boot')?.offsetParent == null);
  mark('board');
  await hold(1.4);
  await moveTo(W * 0.5, H * 0.7, 0.6);
  await scroll(W * 0.5, H * 0.7, 420, 1.2);
  await hold(0.8);
  await scroll(W * 0.5, H * 0.7, 300, 1.0);
  await hold(0.6);
  mark('listed');
  await tryTap('button.view[data-view="listed"]');
  await hold(1.4);
  if (!(await page.locator('#grid button.nft').count())) { await tryTap('button.view[data-view="all"]'); await hold(0.8); }
  await scroll(W * 0.5, H * 0.7, 260, 1.0);
  await hold(0.6);
  mark('item');
  await tap('#grid button.nft >> nth=1');
  await hold(1.2);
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
  await hold(0.6);
  if (await page.locator('#sheetBack').isVisible().catch(() => false)) { await tapAt(W * 0.5, 30); await hold(0.6); }
  mark('activity');
  await tryTap('button.view[data-view="activity"]');
  await hold(1.6);
  await scroll(W * 0.5, H * 0.7, 300, 1.0);
  await hold(2.0);
}

try {
  await { maker, web, nft }[DEMO]();
} catch (e) {
  if (!e.budget) throw e;
  console.log('record:', e.message);
} finally {
  log.frames = frame;
  fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log, null, 1));
  await browser.close();
  console.log(`record: ${frame} frames (${(frame / FPS).toFixed(1)} s), ${log.taps.length} taps`);
}
