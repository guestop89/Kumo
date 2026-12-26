'use strict';
// Couleurs de profil : dégradé lisible et palette tirée d'une photo, sans rien envoyer.
const KumoColors = (() => {
  const parse = (hex) => hex.slice(1).match(/../g).map((v) => parseInt(v, 16));
  const format = (rgb) =>
    '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const [x, y] = [parse(a), parse(b)];
    return format(x.map((v, i) => v + (y[i] - v) * t));
  };
  function luminance(hex) {
    const [r, g, b] = parse(hex).map((v) => {
      v /= 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return r * 0.2126 + g * 0.7152 + b * 0.0722;
  }
  const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  // Les deux couleurs glissent vers l'ombre ou la clarté jusqu'à ce que le texte
  // secondaire reste lisible (AA) sur tout le dégradé, milieu compris.
  function tone(first, second, light = false) {
    const ground = light ? '#ffffff' : '#0b0c12';
    const ink = light ? '#10131c' : '#ffffff';
    const samples = [0, 0.25, 0.5, 0.75, 1];
    let a = first,
      b = second,
      sub = ink;
    for (let t = light ? 0.35 : 0.2; t <= 1; t += 0.04) {
      a = mix(first, ground, t);
      b = mix(second, ground, t);
      const middle = mix(a, b, 0.5);
      sub = mix(ink, middle, 0.22);
      if (samples.every((at) => contrast(sub, mix(a, b, at)) >= 5)) break;
    }
    const middle = mix(a, b, 0.5);
    // L'accent garde la teinte choisie, éclaircie ou assombrie jusqu'à être lisible.
    let accent = first;
    for (let t = 0; t <= 1; t += 0.06) {
      accent = mix(first, ink, t);
      if (contrast(accent, a) >= 4.6 && contrast(accent, b) >= 4.6) break;
    }
    return { a, b, ink, sub, soft: mix(ink, middle, 0.1), raised: mix(middle, ink, light ? 0.04 : 0.09), accent, light };
  }
  function style(first, second, light) {
    const v = tone(first, second, light);
    const veil = (n) => `color-mix(in srgb, ${v.ink} ${n}%, transparent)`;
    return (
      `--pc-a:${v.a};--pc-b:${v.b};--first:${first};--second:${second};--tint:${first};` +
      `--white:${v.ink};--text:${v.ink};--soft:${v.soft};--sub:${v.sub};--accent:${v.accent};--raised:${v.raised};` +
      `--hover:${veil(9)};--interactive:${veil(16)};--line:${veil(15)};--outline:${veil(30)};--control:${veil(8)}`
    );
  }
  function hsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      d = max - min,
      l = (max + min) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  // Regroupe les pixels par teinte et retient les plus présentes et les plus vives.
  function suggest(pixels) {
    const bins = Array.from({ length: 24 }, () => ({ weight: 0, r: 0, g: 0, b: 0 }));
    const grey = { weight: 0, r: 0, g: 0, b: 0 };
    for (let i = 0; i + 3 < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const [h, s, l] = hsl(r, g, b);
      const vivid = s * (1 - Math.abs(2 * l - 1));
      const bin = vivid < 0.1 ? grey : bins[Math.min(23, Math.floor(h / 15))];
      const weight = vivid < 0.1 ? 0.2 : vivid + 0.1;
      bin.weight += weight;
      bin.r += r * weight;
      bin.g += g * weight;
      bin.b += b * weight;
    }
    const color = (bin) => format([bin.r / bin.weight, bin.g / bin.weight, bin.b / bin.weight]);
    const ranked = bins.map((bin, at) => ({ ...bin, at })).filter((bin) => bin.weight > 0).sort((x, y) => y.weight - x.weight);
    if (!ranked.length) return grey.weight ? [[mix(color(grey), '#ffffff', 0.25), mix(color(grey), '#000000', 0.35)]] : [];
    const first = ranked[0];
    const gap = (x, y) => Math.min(Math.abs(x.at - y.at), 24 - Math.abs(x.at - y.at));
    const others = ranked.filter((bin) => gap(bin, first) >= 3 && bin.weight > first.weight * 0.05);
    const main = color(first);
    const pairs = others.slice(0, 2).map((bin) => [main, color(bin)]);
    pairs.push([mix(main, '#ffffff', 0.32), mix(main, '#0a0a18', 0.38)]);
    return pairs;
  }
  return { mix, luminance, contrast, tone, style, suggest };
})();
if (typeof module !== 'undefined') module.exports = KumoColors;
