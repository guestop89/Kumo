'use strict';
// Réaction locale au texte déjà reçu. Aucun signal séparé, même en conversation chiffrée.
// Chaque /sana ajoute une salve à la scène en cours, sans délai d'attente. Le nombre d'images
// vivantes est borné : au-delà, les plus anciennes laissent leur place.
const KumoCelebrate = (() => {
  const DURATION = 5200;
  let scene, timeout, sky, counter;
  let live = [],
    combo = 0,
    calm = 0,
    turn = 0,
    slow = false;
  function dismiss() {
    clearTimeout(timeout);
    scene?.remove();
    scene = null;
    live = [];
    combo = 0;
  }
  // Passer : les surprises des autres se taisent quelques secondes, les siennes restent possibles.
  function skip() {
    calm = Date.now() + 8000;
    dismiss();
  }
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const at = (x, y, turn = 0, size = 1) => `translate3d(${x}vw,${y}vh,0) rotate(${turn}deg) scale(${size})`;
  // Trajets, en vw et vh depuis le coin supérieur gauche. Seuls transform et opacity bougent.
  const paths = [
    // Traversée ondulante, dans un sens ou dans l'autre.
    () => {
      const y = rand(4, 82),
        back = Math.random() < 0.5,
        wave = rand(6, 16);
      const xs = back ? [106, 78, 50, 22, -18] : [-18, 22, 50, 78, 106];
      return xs.map((x, i) => at(x, y + (i % 2 ? wave : -wave), (back ? -1 : 1) * i * 14));
    },
    // Montée, comme une bulle.
    () => {
      const x = rand(2, 90);
      return [at(x, 108), at(x + rand(-10, 10), 68, 12), at(x + rand(-10, 10), 34, -12), at(x + rand(-14, 14), -24, 8)];
    },
    // Pluie.
    () => {
      const x = rand(0, 94),
        slide = rand(-18, 18);
      return [at(x, -24, 0), at(x + slide / 2, 40, 160), at(x + slide, 108, 320)];
    },
    // Rebonds sur le bas de l'écran.
    () => {
      const x = rand(-6, 40),
        side = Math.random() < 0.5 ? 1 : -1;
      const from = side > 0 ? x : 92 - x;
      return [at(from, -20), at(from + side * 14, 78, 40), at(from + side * 28, 30, 80), at(from + side * 42, 78, 120), at(from + side * 56, 48, 160), at(from + side * 70, 108, 220)];
    },
    // Éclosion depuis le centre.
    () => {
      const a = rand(0, Math.PI * 2);
      const x = 46 + Math.cos(a) * 62,
        y = 44 + Math.sin(a) * 66;
      return [at(46, 44, 0, 0.1), at(46 + Math.cos(a) * 20, 44 + Math.sin(a) * 22, 60, 1.15), at(x, y, 200, 0.9)];
    },
    // Grande orbite.
    () => {
      const start = rand(0, 6.28),
        rx = rand(26, 46),
        ry = rand(22, 40);
      return Array.from({ length: 9 }, (_, i) =>
        at(46 + Math.cos(start + i * 0.72) * rx, 42 + Math.sin(start + i * 0.72) * ry, i * 24),
      );
    },
  ];
  function throwOne(hero) {
    const { images, heroes, sky: others } = KumoFestivalArt;
    const img = document.createElement('img');
    const small = Math.min(innerWidth, innerHeight) < 620;
    img.alt = '';
    img.decoding = 'async';
    img.src = images[pick(hero ? heroes : others)];
    const size = (hero ? rand(74, 150) : rand(26, 88)) * (small ? 0.66 : 1);
    img.style.width = img.style.height = size + 'px';
    // Chaque trajet est utilisé à son tour : l'écran entier est toujours couvert.
    const frames = paths[turn++ % paths.length]().map((transform) => ({ transform }));
    frames[0].opacity = 0;
    frames[1].opacity = 1;
    frames.at(-2).opacity = 1;
    frames.at(-1).opacity = 0;
    sky.append(img);
    const motion = img.animate(frames, {
      duration: rand(2900, 4600),
      delay: rand(0, 700),
      fill: 'both',
      easing: 'linear',
    });
    const item = { img };
    live.push(item);
    motion.onfinish = () => {
      img.remove();
      live = live.filter((x) => x !== item);
    };
  }
  // Sur un appareil lent, garder moitié moins d'images plutôt que de saccader.
  function watch(mine, last = performance.now(), average = 16) {
    requestAnimationFrame((now) => {
      if (scene !== mine) return;
      average = average * 0.92 + Math.min(200, now - last) * 0.08;
      if (average > 32) slow = true;
      watch(mine, now, average);
    });
  }
  function build() {
    scene = document.createElement('section');
    scene.id = 'kumo-festival';
    scene.innerHTML = `<div class="nova-sky" aria-hidden="true"></div>
      <div class="nova-announce" role="status"><div>${esc(KumoI18n.t('Et bien…'))}</div><strong>${esc(KumoI18n.t('c’est {nom}')).replace('{nom}', () => '<em>' + esc(KumoI18n.t('Sana !')) + '</em>')}</strong><span class="nova-combo" aria-hidden="true"></span></div>
      <button type="button" aria-label="${esc(KumoI18n.t('Fermer la surprise'))}">${esc(KumoI18n.t('Passer'))} ${icon('X', 17)}</button>`;
    sky = scene.querySelector('.nova-sky');
    counter = scene.querySelector('.nova-combo');
    scene.querySelector('button').onclick = skip;
    document.body.append(scene);
    watch(scene);
  }
  function play(times = 1, own = false) {
    if (document.hidden || !data || document.querySelector('dialog[open]') || $('#chat').hidden || home()) return;
    if (me().status === 'busy' || muted[profileKey(cid)] || (!own && Date.now() < calm)) return;
    // Animations réduites : la phrase seule, sans mouvement.
    if (!KumoThemes.motion() || data.settings.reducedMotion) return notify(KumoI18n.t('Et bien… c’est Sana !'));
    if (!scene) build();
    const small = innerWidth < 620;
    const limit = small || slow ? 48 : 96;
    combo += times;
    for (let n = Math.min(times, 3) * (small || slow ? 14 : 26); n > 0; n--) throwOne(n % 3 === 0);
    while (live.length > limit) live.shift().img.remove();
    counter.textContent = combo > 1 ? '×' + combo : '';
    scene.querySelector('.nova-announce').animate(
      [{ transform: 'rotate(-5deg) scale(.86)' }, { transform: 'rotate(-3deg) scale(1.08)' }, { transform: 'rotate(-5deg) scale(1)' }],
      { duration: 380, easing: 'ease-out' },
    );
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      // Une scène relancée pendant sa sortie est simplement reconstruite.
      const old = scene;
      scene = null;
      live = [];
      combo = 0;
      old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).onfinish = () => old.remove();
    }, DURATION);
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (scene && e.key === 'Escape') {
        e.stopImmediatePropagation();
        skip();
      }
    },
    true,
  );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) dismiss();
  });
  return { play, dismiss, stats: () => ({ live: live.length, combo }) };
})();
