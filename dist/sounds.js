'use strict';
// Tous les petits sons de Kumo : notifications et appels. Ils sont synthétisés ici, sans fichier.
// Une seule sortie : niveau +20 %, puis limiteur. Aucun son ne peut donc saturer.
const KumoSounds = (() => {
  const BOOST = 1.2,
    KNEE = 0.8,
    CEILING = 0.97;
  // Transparent sous 0,8, puis arrondi progressif qui n'atteint jamais 0,97.
  function limiterCurve(size = 4097) {
    return Float32Array.from({ length: size }, (_, i) => {
      const x = (i / (size - 1)) * 2 * LIMIT - LIMIT,
        a = Math.abs(x);
      const y = a <= KNEE ? a : KNEE + (CEILING - KNEE) * Math.tanh((a - KNEE) / (CEILING - KNEE));
      return Math.sign(x) * y;
    });
  }
  // La courbe d'un WaveShaper couvre [-1, 1] : le signal y entre divisé par LIMIT.
  const LIMIT = 4;
  function output(ctx) {
    const input = ctx.createGain(),
      shaper = ctx.createWaveShaper();
    input.gain.value = BOOST / LIMIT;
    shaper.curve = limiterCurve();
    input.connect(shaper).connect(ctx.destination);
    return input;
  }
  // [fréquence de départ, d'arrivée, début, durée, niveau, timbre]
  const recipes = {
    message: [
      [660, 660, 0, 0.09, 0.035, 'sine'],
      [880, 880, 0.08, 0.26, 0.035, 'sine'],
    ],
    // Micro : une goutte qui tombe ou qui remonte, courte.
    mute: [[620, 310, 0, 0.13, 0.07, 'triangle']],
    unmute: [[380, 760, 0, 0.13, 0.07, 'triangle']],
    // Casque : deux notes graves qui s'enfoncent, ou qui s'ouvrent.
    deafen: [
      [294, 280, 0, 0.12, 0.08, 'sine'],
      [196, 165, 0.09, 0.24, 0.09, 'sine'],
    ],
    undeafen: [
      [196, 208, 0, 0.12, 0.08, 'sine'],
      [294, 392, 0.09, 0.24, 0.08, 'sine'],
    ],
    // Salon : trois étoiles qui s'allument, ou deux qui s'éteignent.
    // Assez forts pour passer au-dessus d'un jeu, sans jamais saturer.
    join: [
      [523, 523, 0, 0.18, 0.17, 'triangle'],
      [784, 784, 0.09, 0.2, 0.17, 'triangle'],
      [1175, 1175, 0.18, 0.42, 0.13, 'sine'],
    ],
    leave: [
      [784, 784, 0, 0.18, 0.17, 'triangle'],
      [440, 392, 0.12, 0.42, 0.18, 'triangle'],
    ],
  };
  // Réglage de cet appareil : volume des arrivées et des départs, de 0 à 200 %.
  let visits = 100;
  try {
    const saved = Number(localStorage.getItem('kumo.arrivees') ?? 100);
    if (saved >= 0 && saved <= 200) visits = saved;
  } catch {}
  function render(ctx, name, at = ctx.currentTime, target = output(ctx), scale = 1) {
    let end = at;
    if (scale <= 0) return 0;
    for (const [from, to, start, length, base, type] of recipes[name]) {
      const level = base * scale;
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = at + start;
      osc.type = type;
      osc.frequency.setValueAtTime(from, t);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, t + length);
      // Attaque de 6 ms et fin en douceur : pas de claquement.
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(gain).connect(target);
      osc.start(t);
      osc.stop(t + length + 0.02);
      end = Math.max(end, t + length);
    }
    return end - at;
  }
  let context, out;
  function play(name) {
    try {
      context ||= new AudioContext();
      out ||= output(context);
      if (context.state === 'suspended') context.resume().catch(() => {});
      render(context, name, context.currentTime, out, name === 'join' || name === 'leave' ? visits / 100 : 1);
    } catch {
      /* Pas de sortie audio : l'interface reste utilisable. */
    }
  }

  // Sons et effets d'appel. Quand on est en sourdine, les allées et venues des autres restent muettes.
  const settings = () => (typeof data === 'undefined' ? null : data?.settings) || {};
  const still = () => document.body.classList.contains('opt-reducedMotion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function call(kind, self = true) {
    if (settings().callSounds !== false && (self || !Voice.deaf)) play(kind);
    if (!self || settings().callEffects === false) return;
    const act = { mute: 'mic', unmute: 'mic', deafen: 'sound', undeafen: 'sound' }[kind];
    if (!act) return;
    // Le bouton vient d'être redessiné : poser l'effet sur le nouvel élément.
    const button = document.querySelector('#account [data-act=' + act + ']');
    if (!button) return;
    const ring = document.createElement('i');
    ring.className = 'kc-fx kc-' + kind + (still() ? ' kc-still' : '');
    ring.setAttribute('aria-hidden', 'true');
    button.append(ring);
    setTimeout(() => ring.remove(), 700);
  }
  const setting = (description) =>
    `<label class="st-row">${description('Volume des arrivées et départs', 'Quand quelqu’un rejoint ou quitte le vocal.')}<input type="range" min="0" max="200" step="10" value="${visits}" id="st-visits"><output>${visits}%</output></label>`;
  if (typeof document !== 'undefined') {
    document.addEventListener('input', (e) => {
      if (e.target.id !== 'st-visits') return;
      visits = Number(e.target.value);
      e.target.nextElementSibling.textContent = visits + '%';
    });
    document.addEventListener('change', (e) => {
      if (e.target.id !== 'st-visits') return;
      try {
        localStorage.setItem('kumo.arrivees', String(visits));
      } catch {}
      play('join');
    });
  }
  return { setting, play, call, render, output, limiterCurve, recipes, BOOST };
})();
