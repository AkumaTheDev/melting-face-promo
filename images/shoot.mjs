// node shoot.mjs "id1,id2" "cyan,black" → out/<id>-<theme>.png (1080, downscaled from 2160 by PIL later)
import fs from 'fs';
const B = 'http://127.0.0.1:4444';
const j = async (m, p, b) => (await fetch(B + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })).json();
const sess = await j('POST', '/session', { capabilities: { alwaysMatch: { 'moz:firefoxOptions': { prefs: { 'webgl.force-enabled': true } } } } });
const id = sess.value.sessionId; const S = (m, p, b) => j(m, `/session/${id}${p}`, b);
const ids = process.argv[2].split(','), themes = (process.argv[3] || 'cyan,black').split(',');
fs.mkdirSync('/tmp/claude-0/s/226561400190/scratchpad/ads/out', { recursive: true });
try {
  await S('POST', '/timeouts', { script: 600000 });
  await S('POST', '/url', { url: 'http://127.0.0.1:8766/ads.html' });
  const r = await S('POST', '/execute/async', { script: `const done = arguments[0]; (async () => { try { while (!window.ready) await new Promise(r => setTimeout(r, 200)); done(JSON.stringify(await window.init())); } catch (e) { done('ERR ' + e.message); } })();`, args: [] });
  console.log(r.value);
  for (const s of ids) for (const t of themes) {
    const f = await S('POST', '/execute/async', { script: `const done = arguments[0]; window.make('${s}', '${t}').then(done, e => done('ERR ' + e.message + e.stack));`, args: [] });
    if (typeof f.value !== 'string' || f.value.startsWith('ERR')) { console.log(s, t, JSON.stringify(f.value).slice(0, 400)); continue; }
    fs.writeFileSync(`/tmp/claude-0/s/226561400190/scratchpad/ads/out/${s}-${t}.png`, Buffer.from(f.value.split(',')[1], 'base64'));
    console.log('ok', s, t);
  }
} finally { await j('DELETE', `/session/${id}`); }
