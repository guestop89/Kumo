// Voix nette : DeepFilterNet3 (Hendrik Schröter et al., licence MIT ou Apache 2.0) réécrit pour tourner
// image par image dans le circuit audio du navigateur, en WebAssembly SIMD. 48 kHz, 10 ms par image,
// 40 ms de retard. Aucune bibliothèque. Construit par construire.sh, poids préparés par poids.py.
#include <wasm_simd128.h>
#define API(n) __attribute__((export_name(#n)))
typedef float f32;
typedef v128_t v4;
#define LD(p) wasm_v128_load(p)
#define ST(p, v) wasm_v128_store(p, v)
#define SP(x) wasm_f32x4_splat(x)
#define ADD wasm_f32x4_add
#define MUL wasm_f32x4_mul
static inline f32 sqrtf_(f32 x) { return __builtin_sqrtf(x); }
void *memset(void *d, int c, unsigned long n) { unsigned char *p = d; while (n--) *p++ = c; return d; }
void *memcpy(void *d, const void *s, unsigned long n) { unsigned char *p = d; const unsigned char *q = s; while (n--) *p++ = *q++; return d; }

// ---- Fonctions usuelles
static f32 exp_(f32 x) {
  if (x < -87) return 0;
  if (x > 88) x = 88;
  f32 k = __builtin_floorf(x * 1.44269504f + 0.5f);
  f32 r = x - k * 0.693359375f + k * 2.12194440e-4f;
  f32 p = 1 + r * (1 + r * (0.5f + r * (0.16666667f + r * (0.041666668f + r * (0.0083333f + r * 0.00138889f)))));
  union { int i; f32 f; } u = {((int)k + 127) << 23};
  return p * u.f;
}
static v4 exp4(v4 x) {
  x = wasm_f32x4_max(wasm_f32x4_min(x, SP(88)), SP(-87));
  v4 k = wasm_f32x4_floor(ADD(MUL(x, SP(1.44269504f)), SP(0.5f)));
  v4 r = ADD(ADD(x, MUL(k, SP(-0.693359375f))), MUL(k, SP(2.12194440e-4f)));
  v4 p = ADD(MUL(r, SP(0.00138889f)), SP(0.0083333f));
  p = ADD(MUL(p, r), SP(0.041666668f));
  p = ADD(MUL(p, r), SP(0.16666667f));
  p = ADD(MUL(p, r), SP(0.5f));
  p = ADD(MUL(p, r), SP(1));
  p = ADD(MUL(p, r), SP(1));
  v4 e = wasm_i32x4_shl(wasm_i32x4_add(wasm_i32x4_trunc_sat_f32x4(k), wasm_i32x4_splat(127)), 23);
  return MUL(p, e);
}
static v4 sig4(v4 x) { return wasm_f32x4_div(SP(1), ADD(SP(1), exp4(wasm_f32x4_neg(x)))); }
static v4 tanh4(v4 x) { v4 e = exp4(MUL(x, SP(2))); return wasm_f32x4_div(wasm_f32x4_sub(e, SP(1)), ADD(e, SP(1))); }
static f32 log10_(f32 x) {
  union { f32 f; int i; } u = {x};
  int e = ((u.i >> 23) & 255) - 127;
  u.i = (u.i & 0x7fffff) | 0x3f800000;
  f32 m = u.f;
  if (m > 1.41421356f) { m *= 0.5f; e++; }
  f32 t = (m - 1) / (m + 1), q = t * t;
  f32 l = 2 * t * (1 + q * (0.33333333f + q * (0.2f + q * (0.14285714f + q * 0.11111111f))));
  return (l + e * 0.69314718f) * 0.43429448f;
}
static double sin_(double x) { // 0 <= x <= 2 pi, seulement au démarrage et pour le filtre final
  const double P = 3.14159265358979323846;
  double s = 1;
  if (x > P) { x -= P; s = -1; }
  if (x > P / 2) x = P - x;
  double q = x * x, t = x, r = x;
  for (int i = 1; i < 10; i++) { t *= -q / ((2 * i) * (2 * i + 1)); r += t; }
  return s * r;
}
static double cos_(double x) { const double P = 3.14159265358979323846; x += P / 2; if (x > 2 * P) x -= 2 * P; return sin_(x); }

// ---- Mémoire : les poids et l'état, réservés une fois
extern unsigned char __heap_base;
static unsigned long top;
static void *take(unsigned long bytes) {
  if (!top) top = ((unsigned long)&__heap_base + 15) & ~15ul;
  void *p = (void *)top;
  top += (bytes + 15) & ~15ul;
  unsigned long need = (top + 65535) >> 16, have = __builtin_wasm_memory_size(0);
  if (need > have) __builtin_wasm_memory_grow(0, need - have);
  return p;
}
static unsigned char *blob, *cur;
API(reserver) unsigned char *reserver(int n) { return blob = take(n); }

// ---- Briques du réseau
// Matrice [sorties][entrées] rangée par paquets de 8 sorties : une seule passe sur les entrées.
typedef struct { int out, in; f32 *w, *b; } Dense;
static f32 *floats(int n) { f32 *p = take(n * 4); for (int i = 0; i < n; i++) { union { unsigned char c[4]; f32 f; } u; for (int k = 0; k < 4; k++) u.c[k] = *cur++; p[i] = u.f; } return p; }
static Dense dense(int out, int in, int bias) {
  Dense d = {out, in, 0, 0};
  int pad = (out + 7) & ~7;
  f32 *s = floats(out);
  d.w = take(pad * in * 4);
  memset(d.w, 0, pad * in * 4);
  for (int o = 0; o < out; o++) for (int i = 0; i < in; i++) d.w[(o & ~7) * in + i * 8 + (o & 7)] = (f32)(signed char)*cur++ * s[o];
  if (bias) { f32 *b = floats(out); d.b = take(pad * 4); memset(d.b, 0, pad * 4); memcpy(d.b, b, out * 4); }
  return d;
}
static void mul(const Dense *d, const f32 *x, f32 *y, int relu) {
  for (int o = 0; o < d->out; o += 8) {
    const f32 *w = d->w + o * d->in;
    v4 a = d->b ? LD(d->b + o) : SP(0), b = d->b ? LD(d->b + o + 4) : SP(0), a2 = SP(0), b2 = SP(0);
    int i = 0;
    for (; i + 1 < d->in; i += 2, w += 16) {
      v4 p = SP(x[i]), q = SP(x[i + 1]);
      a = ADD(a, MUL(LD(w), p)); b = ADD(b, MUL(LD(w + 4), p));
      a2 = ADD(a2, MUL(LD(w + 8), q)); b2 = ADD(b2, MUL(LD(w + 12), q));
    }
    if (i < d->in) { v4 p = SP(x[i]); a = ADD(a, MUL(LD(w), p)); b = ADD(b, MUL(LD(w + 4), p)); }
    a = ADD(a, a2); b = ADD(b, b2);
    if (relu) { a = wasm_f32x4_max(a, SP(0)); b = wasm_f32x4_max(b, SP(0)); }
    ST(y + o, a); ST(y + o + 4, b);
  }
}
// Linéaire par groupes : chaque groupe a sa petite matrice.
typedef struct { int g; Dense d[32]; } Groups;
static Groups groups(int g, int in, int out) { Groups r; r.g = g; for (int i = 0; i < g; i++) r.d[i] = dense(out, in, 0); return r; }
static void gmul(const Groups *l, const f32 *x, f32 *y, int relu) {
  f32 t[64] __attribute__((aligned(16)));
  for (int i = 0; i < l->g; i++) {
    int out = l->d[i].out;
    mul(&l->d[i], x + i * l->d[i].in, t, relu);
    memcpy(y + i * out, t, out * 4);
  }
}
typedef struct { Dense w, r; f32 h[256] __attribute__((aligned(16))); } Gru;
static void gru_init(Gru *g) { g->w = dense(768, 256, 1); g->r = dense(768, 256, 1); memset(g->h, 0, sizeof g->h); }
static void gru(Gru *g, const f32 *x, f32 *y) {
  static f32 a[768] __attribute__((aligned(16))), b[768] __attribute__((aligned(16)));
  mul(&g->w, x, a, 0);
  mul(&g->r, g->h, b, 0);
  for (int i = 0; i < 256; i += 4) {
    v4 z = sig4(ADD(LD(a + i), LD(b + i))), r = sig4(ADD(LD(a + 256 + i), LD(b + 256 + i)));
    v4 n = tanh4(ADD(LD(a + 512 + i), MUL(r, LD(b + 512 + i))));
    v4 h = ADD(MUL(wasm_f32x4_sub(SP(1), z), n), MUL(z, LD(g->h + i)));
    ST(g->h + i, h);
    ST(y + i, h);
  }
}
// Convolutions sur la fréquence, canal par canal. Données rangées [bande][64 canaux].
#define C 64
static void along(const f32 *x, f32 *y, const f32 *w, int n, int stride) { // w[3][64]
  for (int i = 0; i * stride < n; i++) {
    f32 *o = y + i * C;
    for (int c = 0; c < C; c += 4) {
      v4 s = MUL(LD(x + i * stride * C + c), LD(w + C + c));
      if (i * stride > 0) s = ADD(s, MUL(LD(x + (i * stride - 1) * C + c), LD(w + c)));
      if (i * stride + 1 < n) s = ADD(s, MUL(LD(x + (i * stride + 1) * C + c), LD(w + 2 * C + c)));
      ST(o + c, s);
    }
  }
}
static void spread(const f32 *x, f32 *y, const f32 *w, int n) { // transposée, pas de 2
  memset(y, 0, n * 2 * C * 4);
  for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) {
    int at = 2 * i + k - 1;
    if (at < 0 || at >= 2 * n) continue;
    for (int c = 0; c < C; c += 4) ST(y + at * C + c, ADD(LD(y + at * C + c), MUL(LD(x + i * C + c), LD(w + k * C + c))));
  }
}
static void point(const Dense *d, const f32 *x, f32 *y, int n) { for (int i = 0; i < n; i++) mul(d, x + i * d->in, y + i * d->out, 1); }

// ---- Modèle
#define BIG(name, n) static f32 name[n] __attribute__((aligned(16)))
static f32 *ec0, *ec0b, *ec1, *ec2, *ec3, *dc0, *dc1, *lw, *lb, *t3, *t2, *t1, *p3, *p3b, *p2, *p2b, *p1, *p1b, *p0, *p0b, *ow, *ob, *cp;
static Dense e1p, e2p, e3p, d0p, d1p, t3p, t2p, t1p, cpp;
static Groups fc, ein, eout, bin, bout, din, skip, dout;
static Gru g0, b0, b1, d0, d1;
static int ready;
API(demarrer) int demarrer(void) {
  cur = blob;
  ec0 = floats(576); ec0b = floats(64); ec1 = floats(192); e1p = dense(64, 64, 1); ec2 = floats(192); e2p = dense(64, 64, 1); ec3 = floats(192); e3p = dense(64, 64, 1);
  dc0 = floats(576); d0p = dense(64, 64, 1); dc1 = floats(192); d1p = dense(64, 64, 1);
  fc = groups(32, 96, 16); ein = groups(16, 32, 16); gru_init(&g0); eout = groups(16, 16, 32); lw = floats(512); lb = floats(1);
  bin = groups(16, 32, 16); gru_init(&b0); gru_init(&b1); bout = groups(16, 16, 32);
  p3 = floats(64); p3b = floats(64); t3 = floats(192); t3p = dense(64, 64, 1);
  p2 = floats(64); p2b = floats(64); t2 = floats(192); t2p = dense(64, 64, 1);
  p1 = floats(64); p1b = floats(64); t1 = floats(192); t1p = dense(64, 64, 1);
  p0 = floats(64); p0b = floats(64); ow = floats(192); ob = floats(1);
  din = groups(8, 64, 32); gru_init(&d0); gru_init(&d1); skip = groups(16, 32, 16); cp = floats(1600); cpp = dense(10, 10, 1); dout = groups(16, 16, 60);
  ready = 1;
  return cur - blob;
}

// ---- Son
#define N 960
#define H 480
#define F 481
#define ND 96
static const int erb[32] = {2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 5, 5, 7, 7, 8, 10, 12, 13, 15, 18, 20, 24, 28, 31, 37, 42, 50, 56, 67};
BIG(win, N); BIG(twr, N); BIG(twi, N); BIG(fr, N); BIG(fi, N); BIG(gr, N); BIG(gi, N);
BIG(past, H); BIG(tail, H); BIG(in, H); BIG(out, H);
static f32 xr[5][F], xi[5][F], yr[3][F], yi[3][F]; // spectres bruités et masqués, du plus ancien au plus récent
static f32 mean[32], unit[ND];
static f32 fe[3][34], fs[3][2][98]; // entrées des trois dernières images, avec une bande vide de chaque côté
static f32 cold[5][ND * C] __attribute__((aligned(16)));
static int silent, made;
static f32 floor_ = 0, beta = 0;
static void tables(void) {
  const double P = 3.14159265358979323846;
  for (int i = 0; i < N; i++) {
    double s = sin_(0.5 * P * (i + 0.5) / H > P ? P : 0.5 * P * (i + 0.5) / H);
    win[i] = sin_(0.5 * P * s * s);
    twr[i] = cos_(2 * P * i / N);
    twi[i] = -sin_(2 * P * i / N);
  }
}
// Transformée mixte 4·4·4·3·5, de (fr, fi) vers (fr, fi). Inverse : parties échangées par l'appelant.
static void fft(f32 *re, f32 *im) {
  static const int radix[5] = {4, 4, 4, 3, 5};
  f32 *ar = re, *ai = im, *br = gr, *bi = gi;
  int l = 1;
  for (int s = 0; s < 5; s++) {
    int p = radix[s], m = N / (l * p);
    for (int j = 0; j < l; j++) for (int k = 0; k < m; k++) {
      f32 tr[5], ti[5];
      for (int q = 0; q < p; q++) {
        int from = (j * p * 0) + j + l * (k + q * m), t = (q * j * m) % N;
        f32 a = ar[from], b = ai[from];
        tr[q] = a * twr[t] - b * twi[t];
        ti[q] = a * twi[t] + b * twr[t];
      }
      for (int r = 0; r < p; r++) {
        f32 sr = tr[0], si = ti[0];
        for (int q = 1; q < p; q++) { int t = (q * r * (N / p)) % N; sr += tr[q] * twr[t] - ti[q] * twi[t]; si += tr[q] * twi[t] + ti[q] * twr[t]; }
        int to = j + l * r + l * p * k;
        br[to] = sr; bi[to] = si;
      }
    }
    f32 *t = ar; ar = br; br = t; t = ai; ai = bi; bi = t;
    l *= p;
  }
  if (ar != re) { memcpy(re, ar, N * 4); memcpy(im, ai, N * 4); }
}
API(vider) void vider(void) {
  if (!made) { tables(); made = 1; }
  memset(past, 0, sizeof past); memset(tail, 0, sizeof tail);
  memset(xr, 0, sizeof xr); memset(xi, 0, sizeof xi); memset(yr, 0, sizeof yr); memset(yi, 0, sizeof yi);
  memset(fe, 0, sizeof fe); memset(fs, 0, sizeof fs); memset(cold, 0, sizeof cold);
  memset(g0.h, 0, 1024); memset(b0.h, 0, 1024); memset(b1.h, 0, 1024); memset(d0.h, 0, 1024); memset(d1.h, 0, 1024);
  for (int i = 0; i < 32; i++) mean[i] = -60 - 30.f * i / 31;
  for (int i = 0; i < ND; i++) unit[i] = 0.001f - 0.0009f * i / 95;
  silent = 0;
}
API(entree) f32 *entree(void) { return in; }
API(sortie) f32 *sortie(void) { return out; }
// `plancher` : part du son d'origine gardée (0 = tout retirer). `filtre` : nettoyage final des restes.
API(regler) void regler(f32 plancher, f32 filtre) { floor_ = plancher; beta = filtre; }

static void synth(const f32 *re, const f32 *im) {
  // Inverse par échange des parties : fft(im + i·re) = i·conj(...)
  for (int k = 0; k < F; k++) { fi[k] = re[k]; fr[k] = im[k]; }
  fr[0] = fr[H] = 0;
  for (int k = 1; k < H; k++) { fi[N - k] = re[k]; fr[N - k] = -im[k]; }
  fft(fr, fi);
  for (int i = 0; i < H; i++) { out[i] = fi[i] * win[i] + tail[i]; tail[i] = fi[i + H] * win[i + H]; }
}
BIG(e0, 32 * C); BIG(e1, 16 * C); BIG(e2, 8 * C); BIG(e3, 8 * C); BIG(c1, 48 * C); BIG(t, 96 * C); BIG(u, 96 * C); BIG(emb, 512); BIG(v, 512); BIG(hid, 256); BIG(hid2, 256);
static void side(const f32 *x, const f32 *w, const f32 *b, f32 *y, int n) { // y += relu(x·w + b)
  for (int i = 0; i < n; i++) for (int c = 0; c < C; c += 4) ST(y + i * C + c, ADD(LD(y + i * C + c), wasm_f32x4_max(ADD(MUL(LD(x + i * C + c), LD(w + c)), LD(b + c)), SP(0))));
}
static f32 encode(void) {
  for (int f = 0; f < 32; f++) for (int c = 0; c < C; c += 4) {
    v4 s = LD(ec0b + c);
    for (int a = 0; a < 3; a++) for (int k = 0; k < 3; k++) s = ADD(s, MUL(SP(fe[a][f + k]), LD(ec0 + (a * 3 + k) * C + c)));
    ST(e0 + f * C + c, wasm_f32x4_max(s, SP(0)));
  }
  along(e0, t, ec1, 32, 2); point(&e1p, t, e1, 16);
  along(e1, t, ec2, 16, 2); point(&e2p, t, e2, 8);
  along(e2, t, ec3, 8, 1); point(&e3p, t, e3, 8);
  for (int i = 0; i < 4; i++) memcpy(cold[i], cold[i + 1], sizeof cold[0]);
  f32 *c0 = cold[4];
  for (int f = 0; f < ND; f++) for (int c = 0; c < C; c += 4) {
    v4 s = SP(0);
    for (int a = 0; a < 3; a++) for (int k = 0; k < 3; k++) s = ADD(s, MUL(SP(fs[a][c >= 32][f + k]), LD(dc0 + (a * 3 + k) * C + c)));
    ST(t + f * C + c, s);
  }
  point(&d0p, t, c0, ND);
  along(c0, t, dc1, ND, 2); point(&d1p, t, c1, 48);
  gmul(&fc, c1, v, 1);
  for (int i = 0; i < 512; i++) v[i] += e3[i];
  gmul(&ein, v, hid, 1);
  gru(&g0, hid, hid2);
  gmul(&eout, hid2, emb, 1);
  f32 s = lb[0];
  for (int i = 0; i < 512; i++) s += emb[i] * lw[i];
  return 50 / (1 + exp_(-s)) - 15;
}
static void gains(f32 *m) {
  gmul(&bin, emb, hid, 1); gru(&b0, hid, hid2); gru(&b1, hid2, hid); gmul(&bout, hid, v, 1);
  side(e3, p3, p3b, v, 8); along(v, t, t3, 8, 1); point(&t3p, t, u, 8);
  side(e2, p2, p2b, u, 8); spread(u, t, t2, 8); point(&t2p, t, u, 16);
  side(e1, p1, p1b, u, 16); spread(u, t, t1, 16); point(&t1p, t, u, 32);
  side(e0, p0, p0b, u, 32);
  for (int f = 0; f < 32; f++) {
    f32 s = ob[0];
    for (int k = 0; k < 3; k++) { int at = f + k - 1; if (at < 0 || at > 31) continue; for (int c = 0; c < C; c++) s += u[at * C + c] * ow[k * C + c]; }
    m[f] = 1 / (1 + exp_(-s));
  }
}
static f32 co[960] __attribute__((aligned(16)));
static void filters(void) {
  gmul(&din, emb, hid, 1); gru(&d0, hid, hid2); gru(&d1, hid2, hid);
  gmul(&skip, emb, hid2, 0);
  for (int i = 0; i < 256; i++) hid[i] += hid2[i];
  gmul(&dout, hid, co, 0);
  for (int i = 0; i < 960; i += 4) ST(co + i, tanh4(LD(co + i)));
  f32 a[16] __attribute__((aligned(16))), b[16] __attribute__((aligned(16)));
  for (int f = 0; f < ND; f++) {
    for (int o = 0; o < 10; o++) {
      const f32 *w = cp + o * 160; // [5 images][32 canaux]
      v4 s = SP(0);
      for (int k = 0; k < 5; k++) for (int c = 0; c < 32; c += 4) s = ADD(s, MUL(LD(cold[k] + f * C + (o >= 5) * 32 + c), LD(w + k * 32 + c)));
      a[o] = wasm_f32x4_extract_lane(s, 0) + wasm_f32x4_extract_lane(s, 1) + wasm_f32x4_extract_lane(s, 2) + wasm_f32x4_extract_lane(s, 3);
    }
    mul(&cpp, a, b, 1);
    for (int o = 0; o < 10; o++) co[f * 10 + o] += b[o];
  }
}
// Une image de 480 échantillons. Rend le rapport voix/bruit estimé, en dB (-15 : aucune voix).
API(image) f32 image(void) {
  if (!ready) return -99;
  f32 power = 0;
  for (int i = 0; i < H; i++) { fr[i] = past[i] * win[i]; fr[i + H] = in[i] * win[i + H]; past[i] = in[i]; power += in[i] * in[i]; }
  silent = power / H < 1e-7f ? silent + 1 : 0;
  if (silent > 8) { memset(out, 0, sizeof out); return -15; }
  memset(fi, 0, sizeof fi);
  fft(fr, fi);
  memcpy(xr, xr[1], 4 * sizeof xr[0]); memcpy(xi, xi[1], 4 * sizeof xi[0]);
  memcpy(yr, yr[1], 2 * sizeof yr[0]); memcpy(yi, yi[1], 2 * sizeof yi[0]);
  for (int k = 0; k < F; k++) { yr[2][k] = xr[4][k] = fr[k] * (1.f / N); yi[2][k] = xi[4][k] = fi[k] * (1.f / N); }
  // Entrées du réseau : énergie par bande et début du spectre, ramenés au niveau moyen.
  memcpy(fe, fe[1], 2 * sizeof fe[0]); memcpy(fs, fs[1], 2 * sizeof fs[0]);
  for (int b = 0, k = 0; b < 32; b++) {
    f32 e = 0;
    for (int j = 0; j < erb[b]; j++, k++) e += xr[4][k] * xr[4][k] + xi[4][k] * xi[4][k];
    e = log10_(e / erb[b] + 1e-10f) * 10;
    mean[b] = e * 0.01f + mean[b] * 0.99f;
    fe[2][b + 1] = (e - mean[b]) / 40;
  }
  for (int k = 0; k < ND; k++) {
    unit[k] = sqrtf_(xr[4][k] * xr[4][k] + xi[4][k] * xi[4][k]) * 0.01f + unit[k] * 0.99f;
    f32 g = 1 / sqrtf_(unit[k]);
    fs[2][0][k + 1] = xr[4][k] * g;
    fs[2][1][k + 1] = xi[4][k] * g;
  }
  f32 snr = encode(), m[32];
  static f32 or[F], oi[F];
  f32 *nr = xr[2], *ni = xi[2];
  // La version d'origine saute la seconde étape quand le son est presque propre : dans les graves, le premier
  // masque seul affaiblit alors la voix. Ici, les deux étapes tournent toujours dès qu'une voix est possible.
  if (snr < -10) memset(m, 0, sizeof m);
  else gains(m);
  for (int b = 0, k = 0; b < 32; b++) for (int j = 0; j < erb[b]; j++, k++) { or[k] = yr[0][k] * m[b]; oi[k] = yi[0][k] * m[b]; }
  if (snr >= -10) {
    filters();
    for (int f = 0; f < ND; f++) {
      f32 a = 0, b = 0;
      for (int k = 0; k < 5; k++) { f32 p = co[f * 10 + k * 2], q = co[f * 10 + k * 2 + 1]; a += xr[k][f] * p - xi[k][f] * q; b += xr[k][f] * q + xi[k][f] * p; }
      or[f] = a; oi[f] = b;
    }
  }
  if (beta > 0 && snr >= -10)
    for (int k = 0; k < F; k++) {
      f32 g = sqrtf_(or[k] * or[k] + oi[k] * oi[k]) / (sqrtf_(nr[k] * nr[k] + ni[k] * ni[k]) + 1e-12f);
      g = g > 1 ? 1 : g < 1e-6f ? 1e-6f : g;
      f32 s = sin_(g * 1.5707963f), p = (beta + 1) / (1 + beta / (s * s));
      or[k] *= p; oi[k] *= p;
    }
  for (int k = 0; k < F; k++) { or[k] = or[k] * (1 - floor_) + nr[k] * floor_; oi[k] = oi[k] * (1 - floor_) + ni[k] * floor_; }
  synth(or, oi);
  return snr;
}
// Pour les essais : sorties du réseau.
API(coefs) f32 *coefs(void) { return co; }
