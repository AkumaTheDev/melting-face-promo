// The launch advert's soundtrack, made from nothing (no samples, nothing licensed): a moody A-minor
// pad and sub, a beat that drops when the phone lands, a soft arpeggio, and sound effects on the
// advert's own moments (launch.html's window.events(), saved by render.mjs as events.json):
// a shimmer as the particles gather, a riser and an impact at the burst, whooshes on scene changes,
// soft taps, a chime when the Starknet account is made, coin pings in the buyback, the outro hit.
//   node promo/audio.mjs <events.json> <out.wav>
import fs from 'fs';

const [, , EV = 'promo/out/events.json', OUT = 'promo/out/audio.wav'] = process.argv;
const ev = JSON.parse(fs.readFileSync(EV, 'utf8'));
const SR = 48000, N = Math.ceil((ev.total + 0.2) * SR);
const L = new Float32Array(N), R = new Float32Array(N); // dry
const VL = new Float32Array(N), VR = new Float32Array(N); // reverb send
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const TAU = Math.PI * 2;
const at = (t) => Math.max(0, Math.round(t * SR));
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
function add(i, l, r, send = 0) { if (i < 0 || i >= N) return; L[i] += l; R[i] += r; VL[i] += l * send; VR[i] += r * send; }

// ── music clock: 96 BPM, chords Am – F – C – G, two bars each
const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4;
const CHORDS = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]; // A3 minor, F, C, G
const ROOTS = [45, 41, 48, 43];
const chordAt = (t) => Math.floor(Math.max(0, t) / (BAR * 2)) % 4;
const beatStart = ev.land; // the beat drops as the phone lands
const musicEnd = ev.total - 0.3;

// pad: detuned saws through a soft low-pass, a slow swell, the chord crossfading every two bars
{
  const lp = [0, 0, 0, 0, 0, 0, 0, 0], ph = new Float64Array(32);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const vol = 0.055 * ss(0.0, 1.0, t) * (1 - 0.35 * ss(ev.rise - 0.4, ev.rise, t) * (1 - ss(ev.rise, ev.land + 0.4, t))) * (1 - ss(musicEnd - 2.5, musicEnd, t));
    if (vol <= 0) continue;
    const pos = t / (BAR * 2), c = Math.floor(pos) % 4, f = pos - Math.floor(pos), next = (c + 1) % 4;
    const xf = ss(0.92, 1, f); // crossfade into the next chord
    // the filter opens over the advert and breathes with the bar
    const cut = 0.035 + 0.05 * ss(0, ev.land, t) + 0.03 * ss(ev.land, ev.outro, t) + 0.012 * Math.sin(t * TAU / BAR);
    let sl = 0, sr = 0;
    for (let v = 0; v < 4; v++) for (const [ci, w] of [[c, 1 - xf], [next, xf]]) {
      if (w < 0.001) continue;
      const fr = hz(CHORDS[ci][v]);
      for (let d = 0; d < 2; d++) {
        const k = (ci * 4 + v) * 2 + d; // own phase per voice
        ph[k] = (ph[k] + fr * (d ? 1.0041 : 0.9959) / SR) % 1;
        const saw = ph[k] * 2 - 1;
        if (d) sr += saw * w; else sl += saw * w;
      }
    }
    lp[0] += cut * (sl - lp[0]); lp[1] += cut * (lp[0] - lp[1]);
    lp[2] += cut * (sr - lp[2]); lp[3] += cut * (lp[2] - lp[3]);
    add(i, lp[1] * vol, lp[3] * vol, 0.5);
  }
}
// sub bass: the chord's root, ducked under each kick
const kicks = [];
for (let t = beatStart; t < ev.outro + BAR; t += BEAT) kicks.push(t);
{
  let p = 0;
  for (let i = at(beatStart - 0.2); i < N; i++) {
    const t = i / SR;
    const vol = 0.16 * ss(beatStart - 0.2, beatStart + 0.3, t) * (1 - ss(musicEnd - 2.5, musicEnd, t));
    const kb = Math.floor((t - beatStart) / BEAT), since = t - (beatStart + kb * BEAT);
    const duck = since >= 0 ? 1 - 0.75 * Math.exp(-since * 9) : 1;
    p = (p + hz(ROOTS[chordAt(t)] - 12) / SR) % 1;
    const s = Math.sin(p * TAU) + 0.18 * Math.sin(p * TAU * 2);
    add(i, s * vol * duck, s * vol * duck);
  }
}
// drums: kick on every beat, a soft clap on 2 and 4, closed hats on the offbeats (not in the buyback's first bar)
function kick(t, g = 1) {
  const i0 = at(t);
  for (let j = 0; j < SR * 0.45; j++) {
    const x = j / SR, f = 42 + 90 * Math.exp(-x * 28), a = Math.exp(-x * 7) * g;
    const ph = TAU * (42 * x + (90 / 28) * (1 - Math.exp(-x * 28)));
    const s = Math.sin(ph) * a * 0.5 + (j < 200 ? (rnd() * 2 - 1) * 0.08 * g * (1 - j / 200) : 0);
    add(i0 + j, s, s);
    void f;
  }
}
function noiseHit(t, len, g, tone, send = 0.2, pan = 0) {
  const i0 = at(t); let b = 0, lp2 = 0;
  for (let j = 0; j < SR * len; j++) {
    const x = j / SR, a = Math.exp(-x / (len * 0.25)) * g;
    const n = rnd() * 2 - 1; b += tone * (n - b); lp2 = n - b; // tone: low = darker
    add(i0 + j, lp2 * a * (1 - pan) , lp2 * a * (1 + pan), send);
  }
}
kicks.forEach((t, k) => {
  if (t > ev.outro + 0.1) return;
  const quiet = ev.bb != null && t > ev.bb && t < ev.bb + BAR ? 0.0 : 1; // a breath as the buyback starts
  const build = t > ev.outro - BAR ? 0.6 : 1;
  kick(t, 0.9 * quiet * build);
  if (k % 2 === 1) noiseHit(t, 0.22, 0.09 * quiet, 0.35, 0.35);
  noiseHit(t + BEAT / 2, 0.04, 0.016 * quiet, 0.75, 0.05, (k % 2 ? 0.3 : -0.3));
});
// arp: soft plucks of the chord, 8ths, from the account scene to the outro
function pluck(t, midi, g, pan = 0) {
  const i0 = at(t), f = hz(midi);
  for (let j = 0; j < SR * 0.6; j++) { const x = j / SR, a = Math.exp(-x * 7) * g * Math.min(1, j / 60); const s = (Math.sin(TAU * f * x) + 0.3 * Math.sin(TAU * f * 2 * x) * Math.exp(-x * 14)) * a; add(i0 + j, s * (1 - pan), s * (1 + pan), 0.45); }
}
for (let t = beatStart + BAR, k = 0; t < ev.outro - 0.2; t += BEAT / 2, k++) {
  if (ev.account != null && t < ev.account) continue;
  const ch = CHORDS[chordAt(t)], n = ch[[0, 2, 1, 3, 2, 1, 3, 2][k % 8]] + 12;
  pluck(t, n, 0.035, (k % 2 ? 0.35 : -0.35));
}

// ── sound effects
// shimmer: tiny high pings while the particle face gathers
for (let k = 0; k < 90; k++) {
  const t = 0.2 + rnd() * 2.3, midi = [81, 84, 88, 93, 96][Math.floor(rnd() * 5)], g = 0.012 + rnd() * 0.018, pan = rnd() * 1.6 - 0.8;
  const i0 = at(t), f = hz(midi);
  for (let j = 0; j < SR * 0.5; j++) { const x = j / SR, s = Math.sin(TAU * f * x) * Math.exp(-x * 9) * g; add(i0 + j, s * (1 - pan), s * (1 + pan), 0.8); }
}
// riser: filtered noise climbing into a moment
function riser(t0, t1, g) {
  let b = 0;
  for (let i = at(t0); i < at(t1); i++) {
    const k = (i / SR - t0) / (t1 - t0), tone = 0.02 + 0.5 * k * k, n = rnd() * 2 - 1;
    b += tone * (n - b); const s = b * g * k * k;
    add(i, s, s, 0.4);
  }
}
// impact: a deep boom with a burst of air
function impact(t, g) {
  const i0 = at(t);
  for (let j = 0; j < SR * 1.6; j++) {
    const x = j / SR, ph = TAU * (34 * x + (110 / 6) * (1 - Math.exp(-x * 6)));
    const s = Math.sin(ph) * Math.exp(-x * 2.6) * g;
    add(i0 + j, s, s, 0.3);
  }
  noiseHit(t, 0.9, 0.22 * g, 0.12, 0.6);
}
// whoosh: band-passed noise sweeping across
function whoosh(t, g, len = 0.7, dir = 1) {
  let b1 = 0, b2 = 0;
  for (let j = 0; j < SR * len; j++) {
    const k = j / (SR * len), env = Math.sin(Math.PI * k) ** 2 * g, tone = 0.03 + 0.25 * (dir > 0 ? k : 1 - k);
    const n = rnd() * 2 - 1; b1 += tone * (n - b1); b2 += tone * 0.5 * (b1 - b2); const s = (b1 - b2) * env;
    const pan = (k - 0.5) * 1.4 * dir;
    add(at(t) + j, s * (1 - pan), s * (1 + pan), 0.35);
  }
}
// chime: a bright bell (two partials and a shimmer)
function chime(t, notes, g) {
  for (const [m, w] of notes) {
    const i0 = at(t), f = hz(m);
    for (let j = 0; j < SR * 2.2; j++) { const x = j / SR, a = Math.exp(-x * 2.2) * g * w * Math.min(1, j / 40); const s = (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * f * 2.76 * x) * Math.exp(-x * 5)) * a; add(i0 + j, s, s, 0.7); }
  }
}
riser(0.05, ev.rise, 0.22);
impact(ev.rise, 0.6);
whoosh(ev.rise + 0.05, 0.22, 1.0, 1);
impact(ev.land, 0.35);
for (const t of ev.scenes.slice(1)) whoosh(t - 0.55, 0.11, 0.75, Math.sign(Math.sin(t * 7.3)) || 1);
for (const t of ev.taps) { const i0 = at(t); for (let j = 0; j < SR * 0.06; j++) { const x = j / SR, s = (Math.sin(TAU * 1900 * x) * 0.6 + (rnd() * 2 - 1) * 0.4) * Math.exp(-x * 90) * 0.09; add(i0 + j, s, s, 0.15); } }
for (const t of ev.swipes) whoosh(t, 0.035, 0.45, 1);
if (ev.google != null) chime(ev.google + 1.25, [[88, 1], [95, 0.6], [100, 0.35]], 0.05);
// buyback: a coin ping for every fee that lands
ev.coinHits.forEach((t, k) => { const m = [96, 98, 100, 103, 105][k % 5]; const i0 = at(t), f = hz(m); for (let j = 0; j < SR * 0.35; j++) { const x = j / SR, s = (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 2.4 * x)) * Math.exp(-x * 14) * 0.018; add(i0 + j, s * (k % 2 ? 0.7 : 1.3), s * (k % 2 ? 1.3 : 0.7), 0.5); } });
if (ev.bb != null) whoosh(ev.bb - 0.3, 0.16, 0.9, -1);
// the outro: a riser, the hit, the logo chime, the last chord ringing out
riser(ev.outro - 1.6, ev.outro, 0.26);
impact(ev.outro, 0.7);
chime(ev.outro + 1.65, [[69, 1], [76, 0.7], [81, 0.5], [88, 0.3]], 0.06);
{
  const ph = new Float64Array(8);
  for (let i = at(ev.outro); i < N; i++) {
    const t = i / SR, k = t - ev.outro, a = 0.05 * Math.min(1, k / 0.1) * Math.exp(-k * 0.35) * (1 - ss(ev.total - 0.8, ev.total, t));
    let s = 0;
    [45, 57, 64, 69, 72].forEach((m, v) => { ph[v] = (ph[v] + hz(m) / SR) % 1; s += Math.sin(ph[v] * TAU) * (v ? 0.6 : 1); });
    add(i, s * a, s * a, 0.6);
  }
}

// ── reverb (Schroeder: four combs, two all-passes per side) on the send, then the mix
function reverb(x, offs) {
  const y = new Float32Array(N);
  for (const [d0, fb] of [[1557, 0.84], [1617, 0.83], [1491, 0.85], [1422, 0.84]]) {
    const d = d0 + offs, buf = new Float32Array(d); let k = 0, lp = 0;
    for (let i = 0; i < N; i++) { const o = buf[k]; lp = o * 0.7 + lp * 0.3; buf[k] = x[i] + lp * fb; k = (k + 1) % d; y[i] += o * 0.25; }
  }
  for (const d0 of [225, 556]) {
    const d = d0 + offs, buf = new Float32Array(d); let k = 0;
    for (let i = 0; i < N; i++) { const b = buf[k], o = -y[i] + b; buf[k] = y[i] + b * 0.5; k = (k + 1) % d; y[i] = o; }
  }
  return y;
}
const wl = reverb(VL, 0), wr = reverb(VR, 23);
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = Math.tanh((L[i] + wl[i] * 0.55) * 1.3); R[i] = Math.tanh((R[i] + wr[i] * 0.55) * 1.3);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const gain = 0.89 / (peak || 1), fadeIn = at(0.05);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const f = Math.min(1, i / fadeIn);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain * f)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain * f)) * 32767), 46 + i * 4);
}
fs.writeFileSync(OUT, buf);
console.log(`audio: ${(N / SR).toFixed(1)} s, peak ${peak.toFixed(2)} → ${OUT}`);
