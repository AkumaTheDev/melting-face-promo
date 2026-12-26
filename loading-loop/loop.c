// Seamless 4K loops of the schizod.io/mm loading screen on a phone, in Melting Face smoke.
// loop <variant> <W> <H> <frames> <tex.bin> [only frame]  → raw rgb24 on stdout
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef struct { float x, y, z; } V;
#define PI 3.14159265f
static inline V v3(float x, float y, float z) { return (V){x, y, z}; }
static inline V add(V a, V b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V mul(V a, float k) { return v3(a.x * k, a.y * k, a.z * k); }
static inline V had(V a, V b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V norm(V a) { return mul(a, 1 / sqrtf(dot(a, a) + 1e-20f)); }
static inline V mix(V a, V b, float t) { return add(mul(a, 1 - t), mul(b, t)); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = clampf((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static float LIN[256];
static V hex(int c) { return v3(LIN[c >> 16 & 255], LIN[c >> 8 & 255], LIN[c & 255]); }
static inline float srgb(float x) { return x <= .0031308f ? 12.92f * x : 1.055f * powf(x, 1 / 2.4f) - .055f; }

// ---------- textures with mip levels ----------
typedef struct { int w, h, n; float *m[12]; } Tex;
static Tex tex(const uint8_t *s, int w, int h) {
  Tex t = {w, h, 0}; t.m[0] = malloc(w * h * 4); for (int i = 0; i < w * h; i++) t.m[0][i] = s[i] / 255.f;
  for (t.n = 1; t.n < 7; t.n++) { int a = w >> t.n, b = h >> t.n, pw = w >> (t.n - 1); if (a < 4 || b < 4) break; float *p = t.m[t.n - 1], *q = t.m[t.n] = malloc(a * b * 4);
    for (int y = 0; y < b; y++) for (int x = 0; x < a; x++) q[y * a + x] = .25f * (p[2 * y * pw + 2 * x] + p[2 * y * pw + 2 * x + 1] + p[(2 * y + 1) * pw + 2 * x] + p[(2 * y + 1) * pw + 2 * x + 1]); }
  return t; }
static float bil(const Tex *t, int l, float u, float v) {
  int w = t->w >> l, h = t->h >> l; float x = u * w - .5f, y = v * h - .5f; int i = floorf(x), j = floorf(y); x -= i; y -= j; float *m = t->m[l], r = 0;
  for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { int X = i + a, Y = j + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; r += m[Y * w + X] * (a ? x : 1 - x) * (b ? y : 1 - y); }
  return r; }
static float samp(const Tex *t, float u, float v, float lod) { if (u < 0 || v < 0 || u > 1 || v > 1) return 0; lod = clampf(lod, 0, t->n - 1.001f); int l = lod; float f = lod - l; return bil(t, l, u, v) * (1 - f) + bil(t, l + 1, u, v) * f; }
static Tex TL, TG, TS;

// ---------- the phone ----------
#define HW .3575f
#define HH .748f
#define HZ .043f
#define RC .122f
#define RE .019f
#define BZ .034f
static float T; // 0..1 through the loop
static V ACC;   // colour of the light behind
static float PXCSS; // css px per screen px, for sharp text
static inline float box2(float x, float y, float w, float h, float r) { x = fabsf(x) - w + r; y = fabsf(y) - h + r; float a = x > 0 ? x : 0, b = y > 0 ? y : 0; return sqrtf(a * a + b * b) + fminf(fmaxf(x, y), 0) - r; }
static inline float extr(float d, float z, float h, float r) { d += r; z = fabsf(z) - h + r; float a = d > 0 ? d : 0, b = z > 0 ? z : 0; return sqrtf(a * a + b * b) + fminf(fmaxf(d, z), 0) - r; }
static const float LENS[3][2] = {{.225f, .625f}, {.225f, .475f}, {.095f, .55f}};
static float sdf(V p) {
  float d = extr(box2(p.x, p.y, HW, HH, RC), p.z, HZ, RE);
  if (p.x > HW - .05f) { d = fminf(d, extr(box2(p.y - .17f, p.z, .095f, .015f, .014f), p.x - HW, .0085f, .004f)); }
  if (p.x < -HW + .05f) { d = fminf(d, extr(box2(p.y - .27f, p.z, .058f, .015f, .014f), p.x + HW, .0085f, .004f)); d = fminf(d, extr(box2(p.y - .115f, p.z, .058f, .015f, .014f), p.x + HW, .0085f, .004f)); d = fminf(d, extr(box2(p.y - .41f, p.z, .028f, .015f, .014f), p.x + HW, .0085f, .004f)); }
  if (p.z < -HZ + .06f) { d = fminf(d, extr(box2(p.x - .165f, p.y - .55f, .16f, .165f, .062f), p.z + HZ, .016f, .008f));
    for (int i = 0; i < 3; i++) { float r = hypotf(p.x - LENS[i][0], p.y - LENS[i][1]) - .055f; d = fminf(d, extr(r, p.z + HZ, .030f, .006f)); } }
  return d; }
static V env(V r) { // a dark studio: one big soft box, a strip on the right, our smoke's light from behind
  float k = powf(fmaxf(dot(r, norm(v3(-.55f, .62f, .56f))), 0), 9) * 1.5f, s = ss(.80f, .97f, r.x) * .55f * ss(-.9f, .5f, r.y), t = ss(.35f, 1, r.y) * .4f, b = ss(.15f, -.75f, r.z);
  return add(mul(v3(1, 1.01f, 1.04f), .035f + k + s + t), mul(ACC, b * (.42f + .55f * ss(-.7f, .8f, r.y)) + .03f)); }
static V screen(float px, float py, float W, float H) { // css px, origin top left: the site's own .boot styles
  float ex = (px / W - .5f) / .70711f, ey = (py / H - .42f) / .82024f, g = sqrtf(ex * ex + ey * ey);
  static const float st[4] = {0, .38f, .70f, 1}; static const int cs[4] = {0x138aa6, 0x0a5670, 0x05303f, 0x03202b}; float c[3]; int i = g < st[1] ? 0 : g < st[2] ? 1 : 2; float f = clampf((g - st[i]) / (st[i + 1] - st[i]), 0, 1);
  for (int k = 0; k < 3; k++) { float a = cs[i] >> (16 - 8 * k) & 255, b = cs[i + 1] >> (16 - 8 * k) & 255; c[k] = (a + (b - a) * f) / 255; }
  float br = 1 - .45f * (.5f - .5f * cosf(2 * PI * T * 2)), top = H / 2 - 73.5f, lx = px - W / 2, ly = py - top - 48;
  float gl = samp(&TG, lx / 192 + .5f, ly / 192 + .5f, 0) * .55f * br, lo = samp(&TL, lx / 96 + .5f, ly / 96 + .5f, log2f(1024 / 96.f * PXCSS) - .35f) * br;
  const float gc[3] = {34 / 255.f, 228 / 255.f, 1}; for (int k = 0; k < 3; k++) { c[k] += (gc[k] - c[k]) * gl; c[k] += (1 - c[k]) * lo; }
  float by = py - (top + 115); if (fabsf(by) < 1.6f && fabsf(lx) < 71) { float in = clampf((1 - fabsf(by)) / PXCSS + .5f, 0, 1) * clampf((70 - fabsf(lx)) / PXCSS + .5f, 0, 1), s = T * 4 - floorf(T * 4), x0 = -56 + 196 * (s * s * (3 - 2 * s)), q = lx + 70 - x0; float on = clampf(q / PXCSS + .5f, 0, 1) * clampf((56 - q) / PXCSS + .5f, 0, 1), a = in * (.12f + .88f * on); for (int k = 0; k < 3; k++) c[k] += (1 - c[k]) * a; }
  if (py < 50) { float a = samp(&TS, px / 402, py / 50.25f, log2f(2048 / 402.f * PXCSS) - .3f); for (int k = 0; k < 3; k++) c[k] += (1 - c[k]) * a; }
  if (py > H - 16) { float a = clampf(-box2(lx, py - (H - 10.5f), 69, 2.5f, 2.5f) / PXCSS + .5f, 0, 1) * .9f; for (int k = 0; k < 3; k++) c[k] += (1 - c[k]) * a; }
  float is = box2(lx, py - 30, 61, 18, 18); float a = clampf(-is / PXCSS + .5f, 0, 1); for (int k = 0; k < 3; k++) c[k] *= 1 - a;
  V o; float *q = &o.x; for (int k = 0; k < 3; k++) { float x = clampf(c[k], 0, 1) * 255; int n = x; q[k] = n > 254 ? 1 : LIN[n] + (LIN[n + 1] - LIN[n]) * (x - n); }
  if (a > .5f) { float l = hypotf(lx - 42, py - 30); if (l < 6.5f) o = add(o, mul(v3(.010f, .014f, .03f), 1 + 2 * ss(3, 1, l))); }
  return o; }
typedef struct { V r0, r1, r2, pos; float dim; } Phone; // rows of local→world, transposed use for world→local
static V toL(const Phone *p, V a) { return v3(p->r0.x * a.x + p->r1.x * a.y + p->r2.x * a.z, p->r0.y * a.x + p->r1.y * a.y + p->r2.y * a.z, p->r0.z * a.x + p->r1.z * a.y + p->r2.z * a.z); }
static V toW(const Phone *p, V a) { return v3(dot(p->r0, a), dot(p->r1, a), dot(p->r2, a)); }
static Phone place(float yaw, float pitch, float roll, V pos, float dim) { // roll in the picture, after pitch, after yaw (degrees)
  float a = yaw * PI / 180, b = pitch * PI / 180, c = roll * PI / 180, ca = cosf(a), sa = sinf(a), cb = cosf(b), sb = sinf(b), cc = cosf(c), sc = sinf(c); Phone p; p.pos = pos; p.dim = dim;
  V y0 = v3(ca, 0, sa), y1 = v3(0, 1, 0), y2 = v3(-sa, 0, ca), q1 = add(mul(y1, cb), mul(y2, -sb)), q2 = add(mul(y1, sb), mul(y2, cb));
  p.r0 = add(mul(y0, cc), mul(q1, sc)); p.r1 = add(mul(y0, -sc), mul(q1, cc)); p.r2 = q2; return p; }
static int trace(const Phone *ph, V o, V d, float *tb, V *col) {
  V lo = toL(ph, add(o, mul(ph->pos, -1))), ld = toL(ph, d); float t0 = 0, t1 = *tb; const float B[3] = {HW + .012f, HH + .003f, HZ + .034f}; float *O = &lo.x, *D = &ld.x;
  for (int k = 0; k < 3; k++) { float iv = 1 / (fabsf(D[k]) < 1e-9f ? 1e-9f : D[k]), a = (-B[k] - O[k]) * iv, b = (B[k] - O[k]) * iv; if (a > b) { float s = a; a = b; b = s; } if (a > t0) t0 = a; if (b < t1) t1 = b; } if (t0 > t1) return 0;
  float t = t0; int hit = 0; V p; for (int i = 0; i < 90 && t <= t1; i++) { p = add(lo, mul(ld, t)); float s = sdf(p); if (s < 1.2e-4f) { hit = 1; break; } t += s * .96f; } if (!hit) return 0;
  const float e = 4e-4f; V n = norm(v3(sdf(v3(p.x + e, p.y, p.z)) - sdf(v3(p.x - e, p.y, p.z)), sdf(v3(p.x, p.y + e, p.z)) - sdf(v3(p.x, p.y - e, p.z)), sdf(v3(p.x, p.y, p.z + e)) - sdf(v3(p.x, p.y, p.z - e))));
  V wn = toW(ph, n), wr = add(d, mul(wn, -2 * dot(d, wn))); float cosv = clampf(-dot(d, wn), 0, 1), fr = powf(1 - cosv, 5), in = -box2(p.x, p.y, HW, HH, RC); V c;
  if (n.z > .97f && in > RE - .002f) { // front glass
    float W = 402, s = W / (2 * (HW - BZ)), H = 2 * (HH - BZ) * s, aa = PXCSS / s; c = v3(.0012f, .0014f, .0018f);
    float k = clampf((in - BZ) / aa + .5f, 0, 1); if (k > 0) c = mix(c, screen((p.x + HW - BZ) * s, (HH - BZ - p.y) * s, W, H), k);
    c = add(c, mul(env(wr), .012f + .5f * fr)); }
  else if (n.z < -.97f && in > RE - .002f && p.z > -HZ - .004f) { // back: satin glass with the face on it
    float a = samp(&TL, -p.x / .34f + .5f, -(p.y + .04f) / .34f + .5f, 1.2f); V e2 = env(wr); c = add(mul(v3(.010f, .030f, .038f), 1), mul(e2, .055f + .6f * fr)); c = mix(c, add(mul(e2, .5f), v3(.30f, .62f, .70f)), a); }
  else { V base = v3(.40f, .42f, .45f); float rough = 1; int lens = 0;
    if (p.z < -HZ - .004f) { for (int i = 0; i < 3; i++) { float r = hypotf(p.x - LENS[i][0], p.y - LENS[i][1]); if (r < .056f && n.z < -.9f) { lens = 1; c = add(v3(.002f, .003f, .006f), mul(env(wr), .05f + .7f * fr)); if (r > .043f) c = mul(env(wr), .35f); else if (r < .021f) c = add(c, mul(v3(.01f, .03f, .07f), ss(.021f, .004f, r))); } } base = v3(.16f, .20f, .22f); }
    if (!lens) { V a = env(wr), b = env(wn); c = had(base, add(mul(a, .85f), mul(b, .35f * rough))); c = add(c, mul(a, .25f * fr));
      float y = fabsf(p.y), x = fabsf(p.x); if ((fabsf(y - (HH - .165f)) < .0045f && x > HW - .012f) || (fabsf(x - (HW - .165f)) < .0045f && y > HH - .012f)) c = mul(c, .32f); } }
  *tb = t; *col = mul(c, ph->dim); return 1; }

// ---------- our smoke ----------
static inline uint32_t hs(int x, int y, uint32_t s) { uint32_t h = x * 374761393u + y * 668265263u + s * 2246822519u; h = (h ^ h >> 13) * 1274126177u; return h ^ h >> 16; }
static float SN[1024], CS[1024];
static inline float gn(float x, float y, uint32_t s, int ph) { // gradient noise whose gradients turn: it churns instead of sliding
  int i = floorf(x), j = floorf(y); x -= i; y -= j; float u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), g[4];
  for (int k = 0; k < 4; k++) { int a = k & 1, b = k >> 1; uint32_t h = hs(i + a, j + b, s); int q = ((h & 1023) + (h & 1024 ? ph : -ph)) & 1023; g[k] = CS[q] * (x - a) + SN[q] * (y - b); }
  float p = g[0] + u * (g[1] - g[0]), q = g[2] + u * (g[3] - g[2]); return p + v * (q - p); }
static float fbm(float x, float y, uint32_t s, int o, int ph) { float r = 0, a = .5f; for (int i = 0; i < o; i++) { r += a * gn(x, y, s + i, ph * (1 + i / 2)); float t = 1.62f * x + 1.18f * y; y = -1.18f * x + 1.62f * y; x = t; a *= .52f; } return r; }
typedef struct { float scale, dx, dy, grow, lo, hi; uint32_t seed; } Sm;
static float dens(const Sm *m, float x, float y, float a, uint32_t s) { // a = this layer's age, -.5 … .5
  float g = 1 - m->grow * a; x = x * g * m->scale - m->dx * a; y = y * g * m->scale - m->dy * a; int ph = (int)((a + 1) * 300);
  float qx = fbm(x, y, s, 4, ph), qy = fbm(x + 5.2f, y + 1.3f, s + 7, 4, ph), rx = fbm(x + 1.9f * qx + 1.7f, y + 1.9f * qy + 9.2f, s + 13, 5, ph), ry = fbm(x + 1.9f * qx + 8.3f, y + 1.9f * qy + 2.8f, s + 19, 5, ph);
  float f = fbm(x + 1.7f * rx, y + 1.7f * ry, s + 29, 7, ph), big = fbm(x * .45f + 3, y * .45f, s + 41, 2, ph);
  return f + .75f * big + .30f * sqrtf(rx * rx + ry * ry); }

static void blur(float *a, int w, int h, int r) { float *b = malloc(w * h * 4); for (int pass = 0; pass < 3; pass++) {
    for (int y = 0; y < h; y++) { float s = 0; for (int x = -r; x <= r; x++) s += a[y * w + (x < 0 ? 0 : x >= w ? w - 1 : x)]; for (int x = 0; x < w; x++) { b[y * w + x] = s / (2 * r + 1); int p = x + r + 1, q = x - r; s += a[y * w + (p >= w ? w - 1 : p)] - a[y * w + (q < 0 ? 0 : q)]; } }
    for (int x = 0; x < w; x++) { float s = 0; for (int y = -r; y <= r; y++) s += b[(y < 0 ? 0 : y >= h ? h - 1 : y) * w + x]; for (int y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); int p = y + r + 1, q = y - r; s += b[(p >= h ? h - 1 : p) * w + x] - b[(q < 0 ? 0 : q) * w + x]; } } } free(b); }
static float at(const float *a, int w, int h, float x, float y) { x = clampf(x, 0, w - 1.001f); y = clampf(y, 0, h - 1.001f); int i = x, j = y; x -= i; y -= j; a += j * w + i; return (a[0] * (1 - x) + a[1] * x) * (1 - y) + (a[w] * (1 - x) + a[w + 1] * x) * y; }

int main(int c, char **v) {
  int var = atoi(v[1]), W = atoi(v[2]), H = atoi(v[3]), N = atoi(v[4]), only = c > 6 ? atoi(v[6]) : -1; for (int i = 0; i < 256; i++) { float x = i / 255.f; LIN[i] = x <= .04045f ? x / 12.92f : powf((x + .055f) / 1.055f, 2.4f); }
  for (int i = 0; i < 1024; i++) { SN[i] = sinf(i * 2 * PI / 1024); CS[i] = cosf(i * 2 * PI / 1024); }
  uint8_t *tb = malloc(1024 * 1024 + 512 * 512 + 2048 * 256); FILE *f = fopen(v[5], "rb"); if (!f || !fread(tb, 1, 1024 * 1024 + 512 * 512 + 2048 * 256, f)) return 1; fclose(f); TL = tex(tb, 1024, 1024); TG = tex(tb + 1024 * 1024, 512, 512); TS = tex(tb + 1024 * 1024 + 512 * 512, 2048, 256);
  int sw = W / 2, sh = H / 2, hw = W / 8, hh = H / 8; float *img = malloc(W * H * 16), *sm = malloc(sw * sh * 4), *h1 = malloc(hw * hh * 4), *h2 = malloc(hw * hh * 4); uint8_t *out = malloc(W * H * 3);
  for (int fr = only < 0 ? 0 : only; fr < (only < 0 ? N : only + 1); fr++) {
    T = fr / (float)N; float s1 = sinf(2 * PI * T), c1 = cosf(2 * PI * T); Phone P[3]; int np = 1; float D = 5, zoom = .84f; int light = 0; float fog = 0, floorY = 0; ACC = hex(0x22e4ff); V acc2 = hex(0x0b6f8c), hot = v3(.75f, 1, 1), base = v3(.0008f, .0022f, .003f);
    Sm m = {1.25f, 0, .8f, 0, -.10f, .46f, 11}; float haloK = 1, gain = 1;
    switch (var) {
      case 0: P[0] = place(-27 + 3.5f * s1, 9 + 1.5f * c1, 17 + 1.0f * c1, v3(0, .018f * s1, 0), 1); zoom = .80f; break;                         // tilted, like the picture
      case 1: P[0] = place(4 * s1, 2 * c1, 0, v3(0, .012f * s1, 0), 1); m.dy = 0; m.grow = .55f; m.scale = 1.75f; m.seed = 53; zoom = .84f; break;   // straight on, smoke bursting out from behind
      case 2: P[0] = place(-360 * T, 5, 7, v3(0, .015f * s1, 0), 1); m.dx = .9f; m.dy = .25f; m.seed = 90; zoom = .80f; break;                     // full turn
      case 3: P[0] = place(-30 + 3 * s1, -47 + 1.5f * c1, 26, v3(0, .02f, 0), 1); D = 2.7f; zoom = 1.03f; m.dx = 1.1f; m.dy = .1f; m.scale = 1.3f; m.seed = 131; fog = .85f; break; // lying back, smoke rolling over it
      case 4: np = 3; P[0] = place(3 * s1, 2, 0, v3(0, .012f * s1, .25f), 1); P[1] = place(34 + 2 * s1, 3, -5, v3(-.92f, .012f * c1, -.75f), .62f); P[2] = place(-34 + 2 * s1, 3, 5, v3(.92f, -.012f * c1, -.75f), .62f); zoom = .76f; m.seed = 171; fog = .35f; break; // three
      case 5: light = 1; P[0] = place(27 - 3.5f * s1, 9 + 1.5f * c1, -16 - 1.0f * c1, v3(0, .018f * s1, 0), 1); zoom = .80f; m.seed = 211; m.scale = 1.35f; break; // brand cyan
      case 6: P[0] = place(-34 + 3 * s1, 24 + 2 * c1, 36 + 1.2f * c1, v3(0, .012f * s1, 0), 1); D = 3; zoom = .82f; m.dy = .5f; m.dx = -.7f; m.seed = 251; acc2 = v3(.10f, .13f, .15f); hot = v3(1, 1, 1); ACC = v3(.50f, .72f, .80f); gain = .85f; break; // wide, silver smoke
      default: np = 2; P[0] = place(-24 + 3 * s1, 6, 10, v3(-.44f, -.02f + .014f * s1, .2f), 1); P[1] = place(180 + 26 + 3 * s1, 6, 12, v3(.46f, .04f - .014f * s1, -.25f), .95f); zoom = .74f; m.seed = 291; m.dx = -.6f; break; } // front and back
    float F = zoom * H * D / 1.5f; PXCSS = 402 / (2 * (HW - BZ)) * D / F; V o = v3(0, 0, D); memset(img, 0, W * H * 16);
    #pragma omp parallel for schedule(dynamic, 8)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { V d = norm(v3(x + .5f - W / 2.f, H / 2.f - y - .5f, -F)), col; float t = 1e9f; float *q = img + 4 * (y * W + x); int id = 0; for (int k = 0; k < np; k++) if (trace(&P[k], o, d, &t, &col)) id = k + 1; if (id) { q[0] = col.x; q[1] = col.y; q[2] = col.z; q[3] = id; } }
    uint8_t *edge = calloc(W * H, 1);
    #pragma omp parallel for schedule(static)
    for (int y = 1; y < H - 1; y++) for (int x = 1; x < W - 1; x++) { float *q = img + 4 * (y * W + x); int e = 0; for (int k = 0; k < 4 && !e; k++) { float *r = q + (k == 0 ? 4 : k == 1 ? -4 : k == 2 ? 4 * W : -4 * W); if (r[3] != q[3]) e = 1; else if (q[3]) { float a = sqrtf(q[1]), b = sqrtf(r[1]); if (fabsf(a - b) > .03f) e = 1; } } edge[y * W + x] = e; }
    #pragma omp parallel for schedule(dynamic, 8)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { float *q = img + 4 * (y * W + x); if (!edge[y * W + x]) { q[3] = q[3] > 0; continue; } float r = 0, g = 0, b = 0, a = 0; const int S = 16; for (int s = 0; s < S; s++) { float jx = (s % 4 + .5f + ((s / 4) % 4 - 1.5f) * .22f) / 4, jy = (s / 4 + .5f + (s % 4 - 1.5f) * .22f) / 4; V d = norm(v3(x + jx - W / 2.f, H / 2.f - y - jy, -F)), col; float t = 1e9f; int id = 0; for (int k = 0; k < np; k++) id |= trace(&P[k], o, d, &t, &col); if (id) { r += fminf(col.x, 1.2f); g += fminf(col.y, 1.2f); b += fminf(col.z, 1.2f); a += 1; } } q[0] = r / S; q[1] = g / S; q[2] = b / S; q[3] = a / S; } // colour already times cover
    free(edge);
    #pragma omp parallel for
    for (int y = 0; y < hh; y++) for (int x = 0; x < hw; x++) { float s = 0; for (int j = 0; j < 8; j += 2) for (int i = 0; i < 8; i += 2) s += img[4 * ((y * 8 + j) * W + x * 8 + i) + 3]; h1[y * hw + x] = h2[y * hw + x] = s / 16; }
    blur(h1, hw, hh, hw / 60); blur(h2, hw, hh, hw / 11);
    #pragma omp parallel for schedule(dynamic, 4)
    for (int y = 0; y < sh; y++) for (int x = 0; x < sw; x++) { float X = (x - sw / 2.f) / sh * 2, Y = (y - sh / 2.f) / sh * 2, r = 0, wsum = 0; for (int k = 0; k < 2; k++) { float a = T + .5f * k; a -= floorf(a); float w = .5f - .5f * cosf(2 * PI * a); if (w < .002f) continue; r += w * dens(&m, X, Y, a - .5f, m.seed + 100 * k); wsum += w; } sm[y * sw + x] = r / wsum; }
    float mixn = .5f - .5f * cosf(4 * PI * T); (void)mixn; // two layers averaged are flatter: stretch the contrast back
    float wa = .5f - .5f * cosf(2 * PI * T), k2 = 1 / sqrtf(wa * wa + (1 - wa) * (1 - wa)), mean = .08f;
    #pragma omp parallel for schedule(static)
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
      float X = x * .5f - .25f, Y = y * .5f - .25f, e = 5.f * H / 2160, n0 = mean + (at(sm, sw, sh, X, Y) - mean) * k2, n1 = mean + (at(sm, sw, sh, X - e, Y - e * 1.4f) - mean) * k2, n2 = mean + (at(sm, sw, sh, X - 5 * e, Y - 7 * e) - mean) * k2; float dn = ss(m.lo, m.hi, n0), rim = clampf((n0 - n1) * 3.0f + (n0 - n2) * 1.5f + .42f, 0, 1.5f);
      float hx = x / 8.f - .5f, hy = y / 8.f - .5f, a1 = at(h1, hw, hh, hx, hy - hh * .012f), a2 = at(h2, hw, hh, hx, hy); float u = (x + .5f) / W - .5f, vv = (y + .5f) / H - .5f, vig = 1 - 1.1f * (u * u + vv * vv * .8f); V col;
      if (!light) { float lit = (.16f + 1.9f * a2 + 1.1f * a1 * haloK) * gain, body = dn * (.22f + .95f * rim); col = add(base, mul(acc2, .10f * a2)); col = add(col, mul(mix(acc2, ACC, ss(.15f, .85f, dn * rim)), body * lit * .95f)); col = add(col, mul(hot, powf(clampf(dn * rim, 0, 1.3f), 5) * lit * .42f)); col = add(col, mul(ACC, a1 * a1 * .34f * haloK + a2 * a2 * .10f)); col = mul(col, vig); }
      else { V cy = hex(0x22e4ff), deep = hex(0x0aa3c4); float body = dn * (.45f + .75f * rim); col = mix(cy, deep, clampf(.55f * (1 - vig) + .5f * dn * clampf(.75f - rim, 0, 1), 0, 1)); col = mix(col, v3(1, 1, 1), clampf(body * body * .85f, 0, .93f)); col = mul(col, 1 - .62f * clampf(at(h1, hw, hh, hx - hw * .012f, hy - hh * .03f), 0, 1) - .25f * a2); }
      float *q = img + 4 * (y * W + x); float a = q[3]; col = add(mul(col, 1 - a), v3(q[0], q[1], q[2]));
      if (fog > 0) { float ny = y / (float)H, nf = mean + (at(sm, sw, sh, sw - 1 - X * .8f, clampf(Y * .8f + sh * .1f, 0, sh - 1)) - mean) * k2, w = ss(.52f, 1.0f, ny + .10f * nf) * fog, dd = ss(-.05f, .55f, nf) * w; col = add(mul(col, 1 - .80f * dd), mul(mix(acc2, ACC, ss(.2f, 1, dd)), dd * (.12f + .75f * a2))); }
      float *C = &col.x; uint8_t *p = out + 3 * (y * W + x); for (int k = 0; k < 3; k++) { float z = C[k]; if (z > .8f) z = .8f + .2f * (1 - expf(-(z - .8f) / .2f)); p[k] = clampf(srgb(z < 0 ? 0 : z) * 255 + .5f, 0, 255); } }
    fwrite(out, 1, W * H * 3, stdout); fflush(stdout); }
  return 0; }
