# Lit les trois réseaux ONNX de DeepFilterNet3 et les range dans l'ordre attendu par moteur.c.
# Les grandes matrices passent en 8 bits avec une échelle par ligne : 2,2 Mo au lieu de 8,6.
#   python3 poids.py <dossier avec enc.onnx, erb_dec.onnx, df_dec.onnx> ../../dist/assets/voix-nette.bin
import sys, numpy as np
from onnx_lire import load
d, dest = sys.argv[1:3]
exact = len(sys.argv) > 3
out = []
err = []
def nets(name):
    W, N, _ = load(f'{d}/{name}.onnx')
    for n in N:
        if n['op'] == 'Constant': W[n['o'][0]] = list(n['a'].values())[0]
    return W, N
def raw(a): out.append(np.ascontiguousarray(a, np.float32).tobytes())
def dense(w, b=None):
    w = w.reshape(w.shape[0], -1)
    # Échelle qui minimise l'erreur de chaque ligne, pas seulement le maximum.
    best = np.abs(w).max(1) / 127; best[best == 0] = 1e-9
    low = ((np.clip(np.round(w / best[:, None]), -127, 127) * best[:, None] - w) ** 2).sum(1)
    top = best.copy()
    for r in np.linspace(0.5, 0.98, 25):
        s = top * r; e = ((np.clip(np.round(w / s[:, None]), -127, 127) * s[:, None] - w) ** 2).sum(1)
        take = e < low; best[take] = s[take]; low[take] = e[take]
    err.append(low.sum() / (w ** 2).sum())
    raw(best); out.append(np.clip(np.round(w / best[:, None]), -127, 127).astype(np.int8).tobytes())
    if b is not None: raw(b)
def groups(w): # [groupe][entrée][sortie]
    for g in w: dense(g.T)
def gru(W, n):
    w, r, b = (W[x][0] for x in n['i'][1:4])
    dense(w, b[:768]); dense(r, b[768:])
def taps(w): return w.reshape(w.shape[0], -1).T # [pas][canal]
def conv(N, W, ops=('Conv', 'ConvTranspose')): return [[W[x] for x in n['i'][1:]] for n in N if n['op'] in ops]
def lin(N, W): return [W[n['i'][1]] for n in N if n['op'] == 'Einsum']
W, N = nets('enc')
c, l, g = conv(N, W), lin(N, W), [n for n in N if n['op'] == 'GRU']
raw(taps(c[0][0])); raw(c[0][1])
for i in (1, 3, 5): raw(taps(c[i][0])); dense(*c[i + 1])
raw(taps(c[7][0])); dense(*c[8]); raw(taps(c[9][0])); dense(*c[10])
groups(l[0]); groups(l[1]); gru(W, g[0]); groups(l[2])
m = [n for n in N if n['op'] == 'MatMul'][0]; raw(W[m['i'][1]])
raw(W['lsnr_fc.0.bias'])
W, N = nets('erb_dec')
c, l, g = conv(N, W), lin(N, W), [n for n in N if n['op'] == 'GRU']
groups(l[0]); gru(W, g[0]); gru(W, g[1]); groups(l[1])
for i in (0, 3, 6): raw(c[i][0]); raw(c[i][1]); raw(taps(c[i + 1][0])); dense(*c[i + 2])
raw(c[9][0]); raw(c[9][1]); raw(taps(c[10][0].reshape(64, 3))); raw(c[10][1])
W, N = nets('df_dec')
c, l, g = conv(N, W), lin(N, W), [n for n in N if n['op'] == 'GRU']
groups(l[0]); gru(W, g[0]); gru(W, g[1]); groups(l[1])
raw(c[0][0].reshape(10, 32, 5).transpose(0, 2, 1)); dense(*c[1]); groups(l[2])
blob = b''.join(out)
open(dest, 'wb').write(blob)
print(len(blob), 'octets, erreur moyenne des matrices', 10 * np.log10(np.mean(err)), 'dB')
