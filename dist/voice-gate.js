'use strict';
// Chaîne de la voix, dans le circuit audio : coupe-bas, porte de bruit qui s'adapte à la pièce,
// clarté, niveau régulier et limiteur. Indépendante du rafraîchissement de l'interface.

// Débruiteur : le son est découpé en 128 bandes toutes les 5 ms. Pour chacune, on suit le bruit de fond
// (ce qui reste quand la voix s'arrête) et on ne garde que ce qui en dépasse. Il agit aussi pendant
// que tu parles, contrairement à la porte. 10,7 ms de retard à 48 kHz, tout reste sur l'appareil.
class KumoDenoise {
  constructor(size = 512) {
    this.n = size;
    this.hop = size / 4;
    this.bins = size / 2 + 1;
    const f = (k) => new Float32Array(k);
    this.win = f(size).map((_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
    this.cos = f(size / 2).map((_, i) => Math.cos((2 * Math.PI * i) / size));
    this.sin = f(size / 2).map((_, i) => Math.sin((2 * Math.PI * i) / size));
    this.rev = new Uint16Array(size);
    const bits = Math.log2(size);
    for (let i = 0; i < size; i++) for (let b = 0; b < bits; b++) if (i & (1 << b)) this.rev[i] |= 1 << (bits - 1 - b);
    this.input = f(size);
    this.output = f(size);
    this.re = f(size);
    this.im = f(size);
    this.smooth = f(this.bins);
    this.noise = f(this.bins).fill(1e-9);
    this.low = f(this.bins).fill(1);
    this.lower = f(this.bins).fill(1);
    this.clean = f(this.bins);
    this.gain = f(this.bins).fill(1);
    this.frames = 0;
    this.at = 0;
    this.voice = 0;
    this.body = 0;
  }
  fft(back) {
    const { n, re, im, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        let t = re[i];
        re[i] = re[j];
        re[j] = t;
        t = im[i];
        im[i] = im[j];
        im[j] = t;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1,
        step = n / len;
      for (let i = 0; i < n; i += len)
        for (let k = 0; k < half; k++) {
          const c = cos[k * step],
            s = back ? sin[k * step] : -sin[k * step],
            a = i + k,
            b = a + half;
          const x = re[b] * c - im[b] * s,
            y = re[b] * s + im[b] * c;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
    }
  }
  // Traite sur place. `force` : 0 rien, 1 normal, 2 fort (clics de clavier compris).
  run(block, force) {
    const { n, hop } = this;
    for (let i = 0; i < block.length; i++) {
      this.input[n - hop + this.at] = block[i];
      block[i] = this.output[this.at];
      if (++this.at === hop) {
        this.at = 0;
        this.frame(force);
        this.input.copyWithin(0, hop);
      }
    }
  }
  frame(force) {
    const { n, hop, bins, re, im, win, smooth, noise, low, lower, clean, gain } = this;
    for (let i = 0; i < n; i++) {
      re[i] = this.input[i] * win[i];
      im[i] = 0;
    }
    this.fft(false);
    const f = ++this.frames,
      floor = force > 1 ? 0.035 : 0.1;
    let over = 0,
      body = 0,
      hiss = 0;
    // Minimum glissant sur 1,4 s environ, relancé par moitiés.
    const turn = f % 260 === 0;
    for (let k = 0; k < bins; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      smooth[k] = f < 4 ? p : smooth[k] * 0.86 + p * 0.14;
      low[k] = Math.min(low[k], smooth[k]);
      lower[k] = Math.min(lower[k], smooth[k]);
      if (turn) {
        low[k] = lower[k];
        lower[k] = smooth[k];
      }
      // Bande calme : proche de son minimum, le bruit se met à jour vite. Sinon il ne suit que le minimum.
      const quiet = smooth[k] < low[k] * 4.5;
      const goal = quiet ? p : low[k] * 1.6;
      noise[k] += (goal - noise[k]) * (f < 40 ? 0.2 : quiet ? 0.045 : 0.01);
      const post = Math.min(p / (noise[k] + 1e-12), 1000);
      // Rapport voix/bruit lissé dans le temps : évite le « bruit musical ».
      const prior = 0.96 * (clean[k] / (noise[k] + 1e-12)) + 0.04 * Math.max(0, post - 1);
      let g = prior / (1 + prior);
      g = Math.max(floor, g * (force > 1 ? Math.min(1, 0.35 + g) : 1));
      clean[k] = g * g * p;
      gain[k] = g;
      const e = p;
      if (k > 1 && k < 40) body += e;
      if (k > 48) hiss += e;
      if (k > 2 && k < 70 && post > 6) over++;
    }
    this.voice += ((over > 9 ? 1 : 0) - this.voice) * (over > 9 ? 0.5 : 0.06);
    // Clic sec (clavier, souris) : une bouffée d'aigus soudaine sans corps de voix autour.
    let click = 1;
    if (force > 1 && hiss > body * 0.8 && body < this.body * 3 + 1e-3 && this.voice < 0.75) click = 0.12;
    this.body += (body - this.body) * 0.1;
    // Quand personne ne parle, on descend encore.
    const calm = force > 1 ? 0.25 + 0.75 * Math.min(1, this.voice * 1.6) : 1;
    let before = gain[0];
    for (let k = 0; k < bins; k++) {
      const next = k + 1 < bins ? gain[k + 1] : gain[k],
        g = ((before + 2 * gain[k] + next) / 4) * click * calm;
      before = gain[k];
      re[k] *= g;
      im[k] *= g;
      if (k && k < n / 2) {
        re[n - k] = re[k];
        im[n - k] = -im[k];
      }
    }
    this.fft(true);
    // Fenêtre appliquée deux fois, quatre recouvrements : la somme des carrés vaut 1,5.
    this.output.copyWithin(0, hop);
    this.output.fill(0, n - hop);
    for (let i = 0; i < n; i++) this.output[i] += (re[i] * win[i]) / (n * 1.5);
  }
}
// Voix nette : réseau de neurones DeepFilterNet3 (Hendrik Schröter et al., MIT ou Apache 2.0), dans
// assets/voix-nette.bin. Il reconnaît la voix et retire le reste, clavier compris. Une autre voix proche du micro passe encore.
// 48 kHz seulement, 40 ms de retard. Le moteur vient de tools/voix-nette.
class KumoNet {
  constructor(bytes) {
    const size = new DataView(bytes).getUint32(0, true),
      weights = new Uint8Array(bytes, 4 + size);
    const api = (this.api = new WebAssembly.Instance(new WebAssembly.Module(new Uint8Array(bytes, 4, size))).exports);
    const place = api.reserver(weights.length);
    new Uint8Array(api.memory.buffer, place, weights.length).set(weights);
    if (api.demarrer() !== weights.length) throw Error('weights');
    api.vider();
    // Nettoyage final léger : enlève les derniers restes entre les mots.
    api.regler(0, 0.02);
    this.input = new Float32Array(api.memory.buffer, api.entree(), 480);
    this.output = new Float32Array(api.memory.buffer, api.sortie(), 480);
    this.at = 0;
    this.spent = this.frames = 0;
    this.heavy = false;
  }
  run(block) {
    for (let i = 0; i < block.length; i++) {
      const x = block[i];
      block[i] = this.output[this.at];
      this.input[this.at] = x;
      if (++this.at === 480) {
        this.at = 0;
        const start = Date.now();
        this.api.image();
        this.spent += Date.now() - start;
        // Appareil trop lent : plus de la moitié du temps disponible sur deux secondes. L'autre filtre prend le relais.
        if (++this.frames === 200) {
          if (this.spent > 1000) this.heavy = true;
          this.spent = this.frames = 0;
        }
      }
    }
  }
}
class KumoVoiceChain {
  constructor(rate, options = {}) {
    this.rate = rate;
    this.set(options);
    // 8 ms d'avance : la porte s'ouvre avant le début du mot, la première syllabe n'est pas coupée.
    this.line = new Float32Array(Math.round(rate * 0.008));
    this.at = 0;
    this.power = this.squash = 0;
    this.floor = -65;
    this.dips = [];
    this.dip = 0;
    this.span = 0.25;
    this.hold = 0;
    this.gain = 1;
    this.open = true;
    this.db = -100;
    this.low = this.filter('high', 85, 0.707);
    this.air = this.filter('peak', 3400, 0.8, 2.6);
    this.cleaner = new KumoDenoise();
    this.work = new Float32Array(128);
  }
  set({ gate = 'auto', threshold = -48, clear = true, noise = 0 }) {
    Object.assign(this, { gate, threshold, clear, noise });
  }
  learn(bytes) {
    if (this.rate !== 48000 || this.net) return !!this.net;
    try {
      this.net = new KumoNet(bytes);
    } catch {
      return false;
    }
    return true;
  }
  // Filtres du second ordre (formules RBJ).
  filter(kind, hz, q, db = 0) {
    const w = (2 * Math.PI * hz) / this.rate,
      c = Math.cos(w),
      a = Math.sin(w) / (2 * q),
      g = 10 ** (db / 40);
    const k =
      kind === 'high'
        ? [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a]
        : [1 + a * g, -2 * c, 1 - a * g, 1 + a / g, -2 * c, 1 - a / g];
    return { k: [k[0] / k[3], k[1] / k[3], k[2] / k[3], k[4] / k[3], k[5] / k[3]], x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  pass(f, x) {
    const [b0, b1, b2, a1, a2] = f.k,
      y = b0 * x + b1 * f.x1 + b2 * f.x2 - a1 * f.y1 - a2 * f.y2;
    f.x2 = f.x1;
    f.x1 = x;
    f.y2 = f.y1;
    f.y1 = y;
    return y;
  }
  process(input, output) {
    const { rate, line } = this,
      n = input.length;
    const fast = 1 - Math.exp(-1 / (rate * 0.008)),
      attack = 1 - Math.exp(-1 / (rate * 0.003)),
      release = 1 - Math.exp(-1 / (rate * 0.09)),
      grab = 1 - Math.exp(-1 / (rate * 0.006)),
      relax = 1 - Math.exp(-1 / (rate * 0.16));
    if (this.noise) {
      if (this.work.length !== n) this.work = new Float32Array(n);
      this.work.set(input);
      if (this.noise > 2 && this.net && !this.net.heavy) this.net.run(this.work);
      else this.cleaner.run(this.work, Math.min(2, this.noise));
      input = this.work;
    }
    for (let i = 0; i < n; i++) {
      let x = this.pass(this.low, input[i]);
      this.power += (x * x - this.power) * fast;
      const ahead = line[this.at];
      line[this.at] = x;
      this.at = (this.at + 1) % line.length;
      x = ahead * (this.gain += (this.wanted() - this.gain) * (this.open ? attack : release));
      if (this.clear) {
        x = this.pass(this.air, x);
        // Compression douce : les chuchotements remontent, les éclats de voix descendent.
        const level = Math.abs(x);
        this.squash += (level - this.squash) * (level > this.squash ? grab : relax);
        const over = 20 * Math.log10(this.squash + 1e-6) + 24;
        if (over > 0) x *= 10 ** ((-over * 0.6) / 20);
        x *= 1.6;
      }
      // Limiteur : transparent sous 0,8, jamais de saturation.
      const a = Math.abs(x);
      output[i] = a <= 0.8 ? x : Math.sign(x) * (0.8 + 0.17 * Math.tanh((a - 0.8) / 0.17));
    }
    this.db = 10 * Math.log10(this.power + 1e-10);
    this.decide(n);
  }
  // Fermée, la porte automatique baisse le fond de 26 dB : plus naturel qu'un silence complet.
  wanted() {
    return this.open || this.gate === 'non' ? 1 : this.gate === 'auto' ? 0.05 : 0;
  }
  decide(n) {
    const step = n / this.rate;
    let limit = this.threshold;
    if (this.gate !== 'manuel') {
      // Bruit de la pièce : le niveau le plus bas des deux dernières secondes. La parole a toujours
      // de petits creux, un ventilateur non. Il monte doucement et redescend tout de suite.
      if (this.db > -95) {
        this.span -= step;
        this.dip = Math.min(this.dip, this.db);
        if (this.span <= 0) {
          this.dips.push(this.dip);
          if (this.dips.length > 8) this.dips.shift();
          this.span = 0.25;
          this.dip = 0;
        }
        const quiet = Math.min(this.dip, ...this.dips);
        if (quiet < this.floor) this.floor += (quiet - this.floor) * Math.min(1, step * 12);
        else if (this.dips.length > 5) this.floor = Math.min(quiet, this.floor + step * 12);
      }
      this.floor = Math.max(-78, Math.min(-34, this.floor));
      limit = Math.max(-62, this.floor + (this.open ? 7 : 11));
    } else if (this.open) limit -= 4;
    if (this.db >= limit) this.hold = 0.32;
    else this.hold -= step;
    this.open = this.hold > 0;
  }
}
if (typeof registerProcessor === 'function') {
  class KumoGate extends AudioWorkletProcessor {
    constructor({ processorOptions }) {
      super();
      this.chain = new KumoVoiceChain(sampleRate, processorOptions);
      this.wait = 0;
      this.port.onmessage = ({ data }) => {
        if (data.net) this.port.postMessage({ net: this.chain.learn(data.net) });
        else this.chain.set(data);
      };
    }
    process(inputs, outputs) {
      const input = inputs[0][0],
        output = outputs[0][0];
      if (!input || !output) return true;
      this.chain.process(input, output);
      if ((this.wait -= input.length) <= 0) {
        this.wait = sampleRate * 0.05;
        this.port.postMessage({ db: this.chain.db, open: this.chain.open, clean: !!this.chain.net && !this.chain.net.heavy, heavy: !!this.chain.net?.heavy });
      }
      return true;
    }
  }
  registerProcessor('kumo-gate', KumoGate);
} else if (typeof module !== 'undefined') module.exports = Object.assign(KumoVoiceChain, { KumoDenoise, KumoNet });
