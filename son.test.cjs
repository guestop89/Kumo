'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Chain = require('./dist/voice-gate.js');

const rate = 48000;
const db = (x) => 10 * Math.log10(x.reduce((n, v) => n + v * v, 0) / x.length + 1e-12);
// Bruit régulier et reproductible, puis une « voix » : fondamentale, harmoniques et syllabes.
let seed = 1;
const noise = (level) => ((seed = (seed * 16807) % 2147483647) / 1073741823 - 1) * level;
const voice = (i, level) => {
  const t = i / rate;
  return level * (0.6 + 0.4 * Math.sin(2 * Math.PI * 4 * t)) * [1, 2, 3, 5, 8, 13].reduce((n, k) => n + Math.sin(2 * Math.PI * 150 * k * t) / k, 0) * 0.5;
};
function run(options, signal) {
  const chain = new Chain(rate, options),
    out = new Float32Array(signal.length),
    open = [];
  for (let i = 0; i + 128 <= signal.length; i += 128) {
    chain.process(signal.subarray(i, i + 128), out.subarray(i, i + 128));
    open.push(chain.open);
  }
  return { out, open, chain };
}
const scene = (seconds, make) => Float32Array.from({ length: Math.round((seconds * rate) / 128) * 128 }, (_, i) => make(i, i / rate));
const cut = (x, a, b) => x.subarray(a * rate, b * rate);

test('Porte automatique : baisse un ventilateur, laisse passer la voix, même faible', () => {
  for (const [fan, talk] of [[0.004, 0.12], [0.02, 0.2], [0.0008, 0.015]]) {
    const signal = scene(9, (i, t) => noise(fan) + (t >= 5 && t < 7 ? voice(i, talk) : 0));
    const { out } = run({ gate: 'auto', clear: false }, signal);
    assert(db(cut(out, 3.5, 4.8)) < db(cut(signal, 3.5, 4.8)) - 18, 'fond baissé ' + fan);
    assert(Math.abs(db(cut(out, 5.2, 6.8)) - db(cut(signal, 5.2, 6.8))) < 1.5, 'voix intacte ' + talk);
    assert(db(cut(out, 8, 8.9)) < db(cut(signal, 8, 8.9)) - 18, 'refermée après la phrase');
  }
});

test('Porte : le début du premier mot n’est pas coupé et les pauses restent ouvertes', () => {
  const start = 4 * rate;
  const signal = scene(8, (i, t) => noise(0.002) + (t >= 4 && (t < 5 || t >= 5.25) && t < 7 ? voice(i, 0.12) : 0));
  const { out, open } = run({ gate: 'auto', clear: false }, signal);
  const delay = Math.round(rate * 0.008);
  const kept = db(out.subarray(start + delay, start + delay + 960)) - db(signal.subarray(start, start + 960));
  assert(kept > -4, 'premières 20 ms gardées : ' + kept.toFixed(1) + ' dB');
  assert(open.slice(Math.ceil((4.1 * rate) / 128), Math.floor((6.9 * rate) / 128)).every(Boolean), 'pas de hachage');
});

test('Clarté : rapproche les niveaux, enlève les grondements, ne sature jamais', () => {
  const level = (amp) => db(cut(run({ gate: 'non', clear: true }, scene(3, (i) => voice(i, amp))).out, 1, 3));
  const span = level(0.5) - level(0.05);
  assert(span < 15 && span > 5, 'écart de 20 dB ramené à ' + span.toFixed(1));
  assert(level(0.05) > db(cut(scene(3, (i) => voice(i, 0.05)), 1, 3)) + 2, 'voix faible relevée');
  const hum = scene(2, (i) => 0.2 * Math.sin((2 * Math.PI * 35 * i) / rate));
  assert(db(cut(run({ gate: 'non', clear: false }, hum).out, 1, 2)) < db(cut(hum, 1, 2)) - 12);
  const loud = run({ gate: 'non', clear: true }, scene(2, (i) => voice(i, 4))).out;
  assert(loud.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.971));
});

test('Seuil manuel : silence complet dessous, réglage appliqué en direct', () => {
  const signal = scene(3, (i) => voice(i, 0.01));
  assert(db(cut(run({ gate: 'manuel', threshold: -30, clear: false }, signal).out, 1, 3)) < -90);
  const chain = new Chain(rate, { gate: 'manuel', threshold: -30, clear: false }),
    out = new Float32Array(128);
  chain.set({ gate: 'manuel', threshold: -60, clear: false });
  for (let i = 0; i + 128 <= signal.length; i += 128) chain.process(signal.subarray(i, i + 128), out);
  assert(chain.open);
});

test('Débruiteur : le bruit de fond baisse d’au moins 12 dB, la voix reste au même niveau', () => {
  const D = Chain.KumoDenoise, rate = 48000, n = rate * 6;
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const level = (a) => 10 * Math.log10(a.reduce((s, v) => s + v * v, 0) / a.length + 1e-12);
  const speaking = (t) => t > 1 && t % 1.2 < 0.7;
  const input = Float32Array.from({ length: n }, (_, i) => {
    const t = i / rate;
    let v = rnd() * 0.008;
    if (speaking(t)) for (let h = 1; h < 16; h++) v += (Math.sin(2 * Math.PI * 140 * h * t) / h) * 0.09;
    return v;
  });
  const cleaner = new D(), out = new Float32Array(n);
  for (let i = 0; i < n; i += 128) {
    const block = input.slice(i, i + 128);
    cleaner.run(block, 1);
    out.set(block, i);
  }
  const quiet = [[], []], voice = [[], []];
  for (let i = rate * 3; i < n - 600; i++) {
    const p = (i / rate) % 1.2;
    const to = p > 0.85 && p < 1.15 ? quiet : p > 0.1 && p < 0.6 ? voice : null;
    if (to) to[0].push(input[i]), to[1].push(out[i + 512]);
  }
  assert.ok(level(quiet[0]) - level(quiet[1]) > 12);
  assert.ok(Math.abs(level(voice[0]) - level(voice[1])) < 1);
});

test('Voix nette : le bruit de clavier et de souffle disparaît, une voix passe, et le moteur tient le rythme', () => {
  const fs = require('node:fs'), rate = 48000;
  const file = fs.readFileSync(__dirname + '/dist/assets/voix-nette.bin');
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
  const chain = new Chain(rate, { gate: 'non', clear: false, noise: 3 });
  assert.equal(chain.learn(bytes), true);
  assert.equal(new Chain(44100, {}).learn(bytes), false);
  assert.equal(new Chain(rate, {}).learn(new ArrayBuffer(64)), false);
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const level = (a) => 10 * Math.log10(a.reduce((s, v) => s + v * v, 0) / a.length + 1e-12);
  const noisy = Float32Array.from({ length: rate * 5 }, (_, i) => rnd() * (0.01 + 0.3 * Math.exp(-(i % 9000) / 130)));
  const out = new Float32Array(noisy.length), start = performance.now();
  for (let i = 0; i + 128 <= noisy.length; i += 128) chain.process(noisy.subarray(i, i + 128), out.subarray(i, i + 128));
  assert.ok(performance.now() - start < 4000);
  assert.ok(level(noisy.subarray(rate * 2)) - level(out.subarray(rate * 2)) > 30);
});
