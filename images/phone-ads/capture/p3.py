p='still.c'; s=open(p).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(a,s.count(a)); s=s.replace(a,b)
sub('static Tex TL, TG, TS;','static Tex TL, TG, TS, SH[3][3]; static int NS; static __thread int CUR; // SH: real screens for each phone')
sub("  float ex = (px / W - .5f)","""  if (CUR < NS) { float c[3], v = (py - 50) / (W * SH[CUR][0].h / SH[CUR][0].w), l = log2f(SH[CUR][0].w / W * PXCSS) - .5f; for (int k = 0; k < 3; k++) c[k] = v < .002f ? samp(&SH[CUR][k], .5f, .002f, 3) : v > .998f ? .02f : samp(&SH[CUR][k], px / W, v, l);
    float lx = px - W / 2; if (py < 50) { float a = samp(&TS, px / 402, py / 50.25f, log2f(2048 / 402.f * PXCSS) - .3f); for (int k = 0; k < 3; k++) c[k] += (1 - c[k]) * a; }
    float a = clampf(-box2(lx, py - 30, 61, 18, 18) / PXCSS + .5f, 0, 1); for (int k = 0; k < 3; k++) c[k] *= 1 - a;
    V o; float *q = &o.x; for (int k = 0; k < 3; k++) { float x = clampf(c[k], 0, 1) * 255; int n = x; q[k] = n > 254 ? 1 : LIN[n] + (LIN[n + 1] - LIN[n]) * (x - n); } if (a > .5f) { float r = hypotf(lx - 42, py - 30); if (r < 6.5f) o = add(o, mul(v3(.010f, .014f, .03f), 1 + 2 * ss(3, 1, r))); } return o; }
  float ex = (px / W - .5f)""")
# which phone is being traced
s=s.replace('for (int k = 0; k < np; k++) if (trace(&P[k]','for (int k = 0; k < np; k++) if (CUR = k, trace(&P[k]').replace('for (int k = 0; k < np; k++) id |= trace(','for (int k = 0; k < np; k++) id |= (CUR = k, 0) | trace(')
# scene from the command line: SCENE="wall light sx zoom;yaw pitch roll x y z dim;…"  SHOTS=a.rgb,b.rgb (1000 x SHH)  ALPHA=file
sub("    ACC = light ?","""    if (getenv("SCENE")) { char *e = strdup(getenv("SCENE")), *t = strtok(e, ";"); need = .1f; sscanf(t, "%d %d %f %f %f", &wall, &light, &sx, &zoom, &D); np = 0; while ((t = strtok(0, ";"))) { float a[7]; sscanf(t, "%f %f %f %f %f %f %f", a, a + 1, a + 2, a + 3, a + 4, a + 5, a + 6); P[np++] = place(a[0], a[1], a[2], v3(a[3], a[4], a[5]), a[6]); } if (wall) cG = v3(.06f, .60f, .82f); }
    ACC = light ?""")
sub("  int sw = W / 4,","""  if (getenv("SHOTS")) { char *e = strdup(getenv("SHOTS")); int hh0 = atoi(getenv("SHH")); for (char *t = strtok(e, ","); t; t = strtok(0, ",")) { uint8_t *b = malloc(3000 * hh0), *o = malloc(1000 * hh0); FILE *g = fopen(t, "rb"); if (!g || !fread(b, 1, 3000 * hh0, g)) return 2; fclose(g); for (int k = 0; k < 3; k++) { for (int i = 0; i < 1000 * hh0; i++) o[i] = b[3 * i + k]; SH[NS][k] = tex(o, 1000, hh0); } NS++; free(b); free(o); } }
  int sw = W / 4,""")
sub("    fwrite(out","""    if (getenv("ALPHA")) { FILE *g = fopen(getenv("ALPHA"), "wb"); for (int i = 0; i < W * H; i++) fputc(clampf(img[4 * i + 3], 0, 1) * 255, g); fclose(g); }
    fwrite(out""")
open(p,'w').write(s)
