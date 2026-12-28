'use strict';
// Chaîne de la voix, dans le circuit audio : coupe-bas, porte de bruit qui s'adapte à la pièce,
// clarté, niveau régulier et limiteur. Indépendante du rafraîchissement de l'interface.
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
  }
  set({ gate = 'auto', threshold = -48, clear = true }) {
    Object.assign(this, { gate, threshold, clear });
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
      this.port.onmessage = ({ data }) => this.chain.set(data);
    }
    process(inputs, outputs) {
      const input = inputs[0][0],
        output = outputs[0][0];
      if (!input || !output) return true;
      this.chain.process(input, output);
      if ((this.wait -= input.length) <= 0) {
        this.wait = sampleRate * 0.05;
        this.port.postMessage({ db: this.chain.db, open: this.chain.open });
      }
      return true;
    }
  }
  registerProcessor('kumo-gate', KumoGate);
} else if (typeof module !== 'undefined') module.exports = KumoVoiceChain;
