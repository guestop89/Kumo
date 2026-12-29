'use strict';
// Salle de jeux : l'entrée dans le mur, trois niches, et Blockrun, un puzzle de nuages sur 8 × 8. Snake vit dans snake.js.
// Les règles sont dans jeux-model.js. Ici : dessin, gestes, sons et panneaux. Tout reste sur l'appareil.
const KumoJeux = (() => {
  const M = KumoJeuxModel,
    N = M.SIZE;
  const t = (s) => KumoI18n.t(s);
  const tr = (s, values) => t(s).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
  const number = (n) => new Intl.NumberFormat(KumoI18n.code).format(n);
  const moving = () => KumoThemes.motion() && !document.hidden;
  const level = () => me()?.level || 1;
  const modes = [
    ['classique', 'Classique', 'Le ciel se remplit, fais de la place le plus longtemps possible.'],
    ['zen', 'Zen', 'Sans fin : quand plus rien n’entre, une brise dégage le ciel.'],
    ['jour', 'Défi du jour', 'Douze tirages, les mêmes pour tout le monde aujourd’hui.'],
  ];

  // ---- Mémoire, propre à chaque compte
  const key = () => 'kumo.jeux.' + who + '.' + (me().createdAt || me().trackedAt || 0);
  const today = () => M.dayOf(new Date());
  let slotKey = '',
    memory;
  function load() {
    let raw = {};
    slotKey = key();
    try {
      raw = JSON.parse(localStorage.getItem(slotKey)) || {};
    } catch {
      /* Sauvegarde illisible : on repart d'une page blanche. */
    }
    memory = { skin: raw.skin, muted: raw.muted === true, mode: raw.mode, stats: M.stats(raw.stats), games: {} };
    if (!M.modes.includes(memory.mode)) memory.mode = 'classique';
    for (const mode of M.modes) {
      const game = M.restore(raw.games?.[mode], today());
      if (game?.mode === mode) memory.games[mode] = game;
    }
  }
  function save() {
    try {
      localStorage.setItem(slotKey, JSON.stringify(memory));
    } catch {
      /* Stockage plein : la partie continue, sans reprise possible. */
    }
  }
  const skinId = () => (M.unlocked(memory.skin, level()) ? memory.skin : 'ouate');

  // ---- Habillages : ciel, six teintes et un motif dessiné sur chaque case
  const seeded = (seed) => {
    const box = { rng: seed | 0 };
    return () => M.random(box);
  };
  const disc = (c, x, y, r) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  const looks = {
    ouate: { sky: ['#182844', '#2c4468'], tint: ['#f4c3b0', '#f29a86', '#fbdc98', '#a5d6c0', '#a3c1f0', '#d8c0ee'] },
    terrazzo: {
      sky: ['#1d2f2b', '#31493f'],
      tint: ['#efe5d6', '#e38b6c', '#86bd9f', '#e6b64f', '#a5bacf', '#cd90a5'],
      motif(c, s, tint, rand) {
        const chips = ['#ffffffb0', '#2b3a36a0', '#b4553c90', '#f6d27ab0'];
        for (let i = 0; i < 9; i++) {
          c.save();
          c.translate(rand() * s, rand() * s);
          c.rotate(rand() * 6);
          c.fillStyle = chips[i % 4];
          const r = s * (0.04 + rand() * 0.055);
          c.beginPath();
          c.moveTo(-r, -r * 0.6);
          c.lineTo(r * 0.8, -r);
          c.lineTo(r, r * 0.7);
          c.lineTo(-r * 0.5, r);
          c.fill();
          c.restore();
        }
      },
    },
    papier: {
      sky: ['#2b2333', '#4a3548'],
      tint: ['#ff8a5c', '#ffd166', '#f3f0e4', '#62bdb4', '#ea6d8f', '#869ff2'],
      motif(c, s) {
        const fold = (points, fill) => {
          c.fillStyle = fill;
          c.beginPath();
          points.forEach(([x, y]) => c.lineTo(x * s, y * s));
          c.fill();
        };
        fold([[0, 0], [1, 0], [0.5, 0.5]], '#ffffff52');
        fold([[1, 0], [1, 1], [0.5, 0.5]], '#0000001c');
        fold([[0, 1], [1, 1], [0.5, 0.5]], '#00000034');
      },
    },
    lune: {
      sky: ['#0f141e', '#232c3d'],
      tint: ['#e8ebf1', '#bfc8d6', '#98a5ba', '#ddd4bf', '#aec4d6', '#8292ae'],
      motif(c, s, tint, rand) {
        for (let i = 0; i < 4; i++) {
          const x = s * (0.18 + rand() * 0.64),
            y = s * (0.2 + rand() * 0.6),
            r = s * (0.05 + rand() * 0.1);
          c.fillStyle = '#ffffff66';
          disc(c, x + r * 0.18, y + r * 0.22, r);
          c.fillStyle = '#18203044';
          disc(c, x, y, r);
        }
      },
    },
    comete: {
      sky: ['#1b1220', '#43202c'],
      tint: ['#ffb13c', '#ff7646', '#ffda72', '#f3567a', '#ffe7bf', '#cf6bd6'],
      motif(c, s, tint, rand) {
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const x = s * (0.3 + rand() * 0.6),
            y = s * (0.12 + i * 0.22),
            l = s * (0.25 + rand() * 0.3);
          const g = c.createLinearGradient(x, y, x - l, y + l * 0.45);
          g.addColorStop(0, '#ffffffd8');
          g.addColorStop(1, '#ffffff00');
          c.strokeStyle = g;
          c.lineWidth = s * 0.055;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - l, y + l * 0.45);
          c.stroke();
        }
      },
    },
    planete: {
      sky: ['#0e1f2c', '#1d4152'],
      tint: ['#e2a462', '#62b7cb', '#db7d60', '#adc97e', '#ecce90', '#9095da'],
      motif(c, s) {
        for (const [y, h, fill] of [[0.2, 0.1, '#ffffff4a'], [0.42, 0.16, '#00000026'], [0.68, 0.06, '#ffffff52'], [0.82, 0.08, '#00000020']]) {
          c.fillStyle = fill;
          c.fillRect(0, y * s, s, h * s);
        }
      },
    },
    constellation: {
      sky: ['#070c1a', '#141f3d'],
      tint: ['#9fd0ff', '#ffd98a', '#ffa9b8', '#a6f0d0', '#d2b8ff', '#f4f6ff'],
      dark: true,
      motif(c, s, tint) {
        c.strokeStyle = tint + '88';
        c.lineWidth = Math.max(1, s * 0.03);
        c.beginPath();
        c.moveTo(0, s / 2);
        c.lineTo(s, s / 2);
        c.moveTo(s / 2, 0);
        c.lineTo(s / 2, s);
        c.stroke();
        c.fillStyle = tint + '40';
        disc(c, s / 2, s / 2, s * 0.2);
        c.fillStyle = '#fff';
        disc(c, s / 2, s / 2, s * 0.085);
      },
    },
    aurore: {
      sky: ['#071b1f', '#123c3d'],
      tint: ['#62efb3', '#45cfd9', '#a2ef80', '#b993f4', '#ef8fd0', '#e9f5a2'],
      motif(c, s) {
        for (const [x, w, a] of [[0, 0.16, '60'], [0.27, 0.1, '38'], [0.46, 0.2, '68'], [0.78, 0.12, '48']]) {
          c.fillStyle = '#ffffff' + a;
          c.fillRect(x * s, 0, w * s, s);
          c.fillStyle = '#06283a2e';
          c.fillRect((x + w) * s, 0, s * 0.05, s);
        }
      },
    },
    lactee: {
      sky: ['#090816', '#261c4b'],
      tint: ['#8d7bf5', '#f98ac3', '#69cdf8', '#fbd29c', '#c6b4fb', '#76e6d1'],
      motif(c, s, tint, rand) {
        c.fillStyle = '#140c3c26';
        c.fillRect(0, 0, s, s);
        for (let i = 0; i < 11; i++) {
          c.fillStyle = i % 3 ? '#ffffffa8' : '#fff';
          disc(c, rand() * s, rand() * s, s * (0.012 + rand() * 0.026));
        }
      },
    },
  };

  // Une pièce est un seul nuage : ses cases se soudent, et l'arrondi suit le bord restant.
  // Voisines soudées : 1 haut, 2 droite, 4 bas, 8 gauche.
  function cloudPath(c, s, links, grow = 0) {
    const [n, e, b, w] = [links & 1, links & 2, links & 4, links & 8];
    const gap = s * 0.045,
      r = s * 0.27,
      puff = s * 0.075;
    const x0 = w ? -grow : gap,
      x1 = e ? s + grow : s - gap,
      y0 = n ? -grow : gap + puff,
      y1 = b ? s + grow : s - gap;
    const a = !n && !w ? r : 0,
      d = !n && !e ? r : 0,
      f = !b && !e ? r : 0,
      g = !b && !w ? r : 0;
    const mid = s * 0.46;
    c.beginPath();
    c.moveTo(x0, y0 + a);
    if (a) c.quadraticCurveTo(x0, y0 - puff * 0.4, x0 + a, y0 - puff * 0.7);
    // Dessus bosselé : deux bourrelets inégaux.
    if (!n) {
      c.quadraticCurveTo((x0 + a + mid) / 2, y0 - puff * (a ? 1.3 : 2), mid, y0);
      c.quadraticCurveTo((mid + x1 - d) / 2, y0 - puff * 1.5, x1 - d, d ? y0 - puff * 0.3 : y0);
    } else c.lineTo(x1, y0);
    if (d) c.quadraticCurveTo(x1, y0, x1, y0 + d);
    c.lineTo(x1, y1 - f);
    if (f) c.quadraticCurveTo(x1, y1, x1 - f, y1);
    c.lineTo(x0 + g, y1);
    if (g) c.quadraticCurveTo(x0, y1, x0, y1 - g);
    c.closePath();
  }
  let sprites = new Map();
  function sprite(skin, color, links, s, ratio) {
    const id = [skin, color, links, s, ratio].join();
    let made = sprites.get(id);
    if (made) return made;
    const look = looks[skin],
      tint = look.tint[color - 1];
    made = document.createElement('canvas');
    made.width = made.height = Math.round(s * ratio);
    const c = made.getContext('2d');
    c.scale(ratio, ratio);
    cloudPath(c, s, links);
    c.fillStyle = look.dark ? '#1a2850' : tint;
    c.fill();
    c.save();
    c.clip();
    look.motif?.(c, s, tint, seeded(color * 97 + links * 13));
    // Lumière du dessus, ombre du dessous, seulement sur les vrais bords.
    if (!look.dark) {
      if (!(links & 1)) {
        const g = c.createLinearGradient(0, 0, 0, s * 0.42);
        g.addColorStop(0, '#ffffff8c');
        g.addColorStop(1, '#ffffff00');
        c.fillStyle = g;
        c.fillRect(-1, 0, s + 2, s * 0.42);
      }
      if (!(links & 4)) {
        const g = c.createLinearGradient(0, s * 0.62, 0, s);
        g.addColorStop(0, '#1b1f4a00');
        g.addColorStop(1, '#1b1f4a4a');
        c.fillStyle = g;
        c.fillRect(-1, s * 0.62, s + 2, s * 0.38);
      }
    }
    c.restore();
    if (look.dark) {
      // Le contour ne suit que les vrais bords : les côtés soudés sortent du cadre.
      cloudPath(c, s, links, s * 0.2);
      c.save();
      c.clip();
      c.strokeStyle = tint;
      c.lineWidth = Math.max(2.4, s * 0.1);
      c.stroke();
      c.restore();
    }
    sprites.set(id, made);
    return made;
  }
  const stamp = (c, skin, color, links, x, y, s, ratio) => c.drawImage(sprite(skin, color, links, s, ratio), x, y, s, s);
  const boardLinks = (board, i) => {
    const x = i % N,
      y = (i / N) | 0,
      id = board[i];
    return (
      (y && board[i - N] === id ? 1 : 0) | (x < N - 1 && board[i + 1] === id ? 2 : 0) |
      (y < N - 1 && board[i + N] === id ? 4 : 0) | (x && board[i - 1] === id ? 8 : 0)
    );
  };
  const shapeLinks = (shape, [x, y]) => {
    const has = (a, b) => shape.cells.some((c) => c[0] === a && c[1] === b);
    return (has(x, y - 1) ? 1 : 0) | (has(x + 1, y) ? 2 : 0) | (has(x, y + 1) ? 4 : 0) | (has(x - 1, y) ? 8 : 0);
  };
  // La pièce entière est assemblée une fois à taille réelle : aucun trait entre ses cases quand elle change d'échelle.
  function drawShape(c, skin, piece, x, y, size, s, ratio) {
    const shape = M.shapes[piece.s],
      id = [skin, piece.s, piece.c, s, ratio].join();
    let made = sprites.get(id);
    if (!made) {
      made = document.createElement('canvas');
      made.width = Math.round(shape.w * s * ratio);
      made.height = Math.round(shape.h * s * ratio);
      const inner = made.getContext('2d');
      inner.scale(ratio, ratio);
      for (const cell of shape.cells) stamp(inner, skin, piece.c, shapeLinks(shape, cell), cell[0] * s, cell[1] * s, s, ratio);
      sprites.set(id, made);
    }
    c.drawImage(made, x, y, shape.w * size, shape.h * size);
  }
  function skyFill(c, skin, x, y, w, h) {
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, looks[skin].sky[0]);
    g.addColorStop(1, looks[skin].sky[1]);
    return g;
  }

  // ---- Mur de briques, peint une fois sur une toile
  function paintWall(canvas, w, h, tones, seed = 11, brick = 34) {
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d'),
      rand = seeded(seed);
    c.fillStyle = tones.mortar;
    c.fillRect(0, 0, w, h);
    const long = brick * 2.35;
    for (let row = 0; row * brick < h; row++)
      for (let x = row % 2 ? -long / 2 : 0; x < w; x += long) {
        const y = row * brick,
          g = 2;
        c.beginPath();
        c.roundRect(x + g + rand(), y + g + rand(), long - g * 2 - rand() * 2, brick - g * 2 - rand(), 3 + rand() * 4);
        c.fillStyle = tones.brick;
        c.fill();
        const shade = rand();
        c.fillStyle = shade > 0.5 ? `rgba(255,255,255,${(shade - 0.5) * 0.13})` : `rgba(0,0,0,${(0.5 - shade) * 0.42})`;
        c.fill();
        c.fillStyle = 'rgba(255,255,255,.055)';
        c.fillRect(x + 6, y + 3, long - 12, 1.5);
        c.fillStyle = 'rgba(0,0,0,.16)';
        c.fillRect(x + 6, y + brick - 5, long - 12, 2);
        for (let i = 0; i < 3; i++) {
          c.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.07)';
          c.fillRect(x + 6 + rand() * (long - 14), y + 6 + rand() * (brick - 14), 1 + rand() * 3, 1 + rand() * 2);
        }
      }
    return canvas;
  }

  // ---- L'entrée, dans le coin de la barre du haut
  function button() {
    const label = esc(t('Salle de jeux'));
    return `<button type="button" class="jx-porte" data-jeux-open aria-haspopup="dialog" title="${label}" aria-label="${label}"><span class="jx-trou" aria-hidden="true"><i class="jx-lueur"></i></span>
      <svg viewBox="0 0 56 66" width="56" height="66" aria-hidden="true">
      <g class="jx-joints"><path d="M4 11h9M0 22h12M6 33h12M10 44h16M18 55h38M7 0v11M-1 11v11M7 22v11M14 33v11M22 44v11M43 55v11M30 55v11"/></g>
      <g class="jx-briques"><path d="M8 1.5 19 .5l1.5 9-12 .8z"/><path d="M1 12.4l9.5-.6 2 8.8-11 .3z"/><path d="M8.6 23.4l9-.4-1.2 9-7.6-.2z"/><path d="M27.4 45.6l11.2-.4 1.6 8.2-12.4.2z"/><path d="M42 51.6l14-.8v3.4H42.4z"/></g>
      <path class="jx-libre" d="M15.6 34.4l9.6-.8 2 9.4-10.8.4z"/>
      <path class="jx-bord" d="M19 0l1.8 10.6-9.6.8 2 10.2 5 .8-1.6 10.4 8.6.6 2.4 10.6 11.4-.2 2.4 7L56 50"/>
      <g class="jx-fissures"><path pathLength="1" d="M11 12 5 15l-3-2-7 5"/><path pathLength="1" d="M17 33l-6 3-1 5-6 2-2 6-7 2"/><path pathLength="1" d="M38 45l-2 7-5 3 1 6-4 5"/></g>
      <g class="jx-eclats"><path d="M22 37l4-1 1 4-3 1z"/><path d="M33 46l3-2 2 3-3 1z"/><path d="M14 24l3-1v3z"/></g></svg></button>`;
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-jeux-open]')) open();
  });

  // ---- Sons : synthétisés, doux, plus aigus quand le combo monte
  let audio = null,
    out = null;
  const inCall = () => !!Voice.room;
  const silent = () => memory.muted || me()?.status === 'busy' || Voice.deaf;
  function notes(list) {
    if (silent()) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        out = audio.createGain();
        out.connect(KumoSounds.output(audio));
      }
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      // En appel, le jeu reste loin derrière les voix.
      out.gain.value = inCall() ? 0.3 : 0.9;
      for (const [from, to, start, length, volume, type = 'sine'] of list) {
        const osc = audio.createOscillator(),
          gain = audio.createGain(),
          at = audio.currentTime + start;
        osc.type = type;
        osc.frequency.setValueAtTime(from, at);
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        osc.connect(gain).connect(out);
        osc.start(at);
        osc.stop(at + length + 0.03);
      }
    } catch {
      /* Pas de sortie audio : le jeu reste muet. */
    }
  }
  const scale = [0, 2, 4, 7, 9];
  const tone = (step) => 330 * 2 ** ((scale[step % 5] + 12 * Math.floor(step / 5)) / 12);
  const sounds = {
    take: () => notes([[300, 360, 0, 0.06, 0.035]]),
    drop: () => notes([[210, 150, 0, 0.1, 0.09, 'triangle'], [420, 380, 0, 0.05, 0.025]]),
    no: () => notes([[170, 140, 0, 0.12, 0.05, 'triangle']]),
    lines(count, chain) {
      const base = Math.min(9, chain - 1);
      const list = [];
      for (let i = 0; i < Math.min(5, count + 2); i++) {
        const f = tone(base + i);
        list.push([f, f, i * 0.055, 0.42, 0.06], [f * 2, f * 2, i * 0.055, 0.2, 0.018]);
      }
      notes(list);
    },
    sky: () => notes([0, 2, 4, 5, 7, 9].map((s, i) => [tone(s + 2), tone(s + 2), 0.2 + i * 0.08, 0.7, 0.045])),
    wind: () => notes([[260, 520, 0, 0.5, 0.03], [390, 780, 0.1, 0.5, 0.02]]),
    end: () => notes([[392, 392, 0, 0.35, 0.05], [330, 330, 0.18, 0.4, 0.05], [262, 262, 0.36, 0.7, 0.05]]),
  };
  let fingers = false;
  function buzz(pattern) {
    if (fingers && me()?.status !== 'busy') navigator.vibrate?.(pattern);
  }

  // ---- Fenêtre
  let box = null,
    watch = null,
    sizes = null,
    entering = null,
    closing = false;
  const q = (s) => box?.querySelector(s);
  let g, // partie en cours
    skin = 'ouate';
  const say = (text) => {
    const live = q('.jx-voix');
    // Un même texte répété doit être relu.
    if (live) live.textContent = live.textContent === text ? text + '\u00a0' : text;
  };
  function hint(text) {
    const bar = q('.jx-avis');
    if (!bar) return;
    clearTimeout(bar.timer);
    bar.textContent = text;
    bar.classList.add('on');
    bar.timer = setTimeout(() => bar.classList.remove('on'), 3200);
    say(text);
  }
  const tool = (act, glyph, label, cls = '') =>
    `<button type="button" class="jx-outil ${cls}" data-jx="${act}" title="${esc(label)}" aria-label="${esc(label)}">${icon(glyph, 20)}</button>`;

  // Voûte en pierres autour d'une niche de w × h.
  function arch(w, h, seed) {
    const rand = seeded(seed),
      r = w / 2,
      n = 11,
      deep = 22;
    let stones = '';
    const at = (a, radius) => [r - Math.cos(a) * radius, r - Math.sin(a) * radius].map((v) => v.toFixed(1)).join(' ');
    const tones = ['#3f5260', '#4b6070', '#364854', '#54697a'];
    const stone = (points) =>
      (stones += `<path d="M${points.join('L')}Z" fill="${tones[Math.floor(rand() * 4)]}"/>`);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI / n) * i + 0.014,
        b = (Math.PI / n) * (i + 1) - 0.014,
        out = r - rand() * 4 + (i === 5 ? 4 : 0),
        inside = r - deep - rand() * 3;
      stone([at(a, out), at((a + b) / 2, out + 1.5), at(b, out), at(b, inside), at(a, inside)]);
    }
    for (let y = r + 1; y < h; ) {
      const tall = Math.min(h - y, 26 + rand() * 18),
        wide = deep - rand() * 5,
        other = deep - rand() * 5;
      stone([`1 ${y}`, `${wide} ${y}`, `${wide} ${y + tall - 2}`, `1 ${y + tall - 2}`]);
      stone([`${w - 1} ${y}`, `${w - other} ${y}`, `${w - other} ${y + tall - 2}`, `${w - 1} ${y + tall - 2}`]);
      y += tall;
    }
    return `<svg class="jx-voute" viewBox="0 0 ${w} ${h}" aria-hidden="true">${stones}</svg>`;
  }
  const plank = (y, angle, tone, w = 244) => {
    const x = (300 - w) / 2;
    return `<g transform="rotate(${angle} 150 ${y})"><path d="M${x} ${y - 15}l5-3 ${w - 12} 2 7 3-3 8 4 7-6 10-${w - 11} 1-6-5 3-9z" fill="${tone}"/><path d="M${x + 14} ${y - 6}q60 5 ${w * 0.4} 0t${w * 0.42} 1M${x + 20} ${y + 5}q50-4 ${w * 0.3} 1t${w * 0.4}-2" fill="none" stroke="#00000040" stroke-width="1.6" stroke-linecap="round"/><path d="M${x + 12} ${y - 14}h${w - 30}" stroke="#ffffff30" stroke-width="2" stroke-linecap="round"/><g fill="#20262c"><circle cx="${x + 15}" cy="${y}" r="3.4"/><circle cx="${x + w - 15}" cy="${y}" r="3.4"/></g></g>`;
  };
  function soon(name, act, planks, inside) {
    return `<li class="jx-niche jx-close-off" data-niche="${act}">${arch(300, 360, act === 'memoire' ? 5 : 9)}
      <div class="jx-fond">${inside}</div>
      <svg class="jx-planches" viewBox="0 0 300 360" aria-hidden="true">${planks}</svg>
      <div class="jx-pancarte"><strong>${esc(t(name))}</strong><span>${esc(t('Bientôt'))}</span></div></li>`;
  }
  const eyes = '<span class="jx-yeux"><i></i><i></i></span>';
  function markup() {
    const pebble = '<i class="jx-lampe" aria-hidden="true"></i>';
    return `<canvas class="jx-pierre" aria-hidden="true"></canvas>
      <section class="jx-salle" aria-labelledby="jx-titre">
        <header class="jx-tete"><h2 id="jx-titre">${esc(t('Salle de jeux'))}</h2>${tool('fermer', 'X', t('Fermer la salle de jeux'))}</header>
        <ul class="jx-niches">
          <li class="jx-niche jx-ouverte">${arch(300, 360, 3)}<div class="jx-fond">${pebble}<canvas class="jx-vitrine" width="440" height="440" aria-hidden="true"></canvas></div>
            <div class="jx-carte"><strong>Blockrun</strong><p>${esc(t('Pose les nuages, complète une ligne et le ciel se dégage.'))}</p>
            <button type="button" class="jx-jouer" data-jx="jouer"></button></div></li>
          <li class="jx-niche jx-ouverte">${arch(300, 360, 9)}<div class="jx-fond">${pebble}<canvas class="sn-vitrine" width="88" height="88" aria-hidden="true"></canvas></div>
            <div class="jx-carte"><strong>Snake</strong><p>${esc(t('Mange des pommes, allonge-toi, ne te mords pas. Avec un mode infini.'))}</p>
            <button type="button" class="jx-jouer" data-jx="snake">${esc(t('Jouer'))}</button></div></li>
          ${soon('Mémoire d’étoiles', 'memoire', plank(150, -13, '#8f6846') + plank(196, 9, '#a67c53') + plank(254, -4, '#7f5b3d'), eyes + '<b class="jx-astre">✦</b><b class="jx-astre">✦</b><b class="jx-astre">✦</b>')}
        </ul>
      </section>
      <section class="jx-jeu" aria-label="Blockrun" hidden>
        <header class="jx-barre">${tool('retour', 'ArrowLeft', t('Retour à la salle'))}<h2>Blockrun</h2>
          <span class="jx-outils">${tool('son', 'Volume2', '')}${tool('habits', 'Palette', t('Habillages'))}${tool('aide', 'CircleHelp', t('Règles et statistiques'))}${tool('fermer', 'X', t('Fermer la salle de jeux'))}</span></header>
        <div class="jx-modes" role="group" aria-label="${esc(t('Mode de jeu'))}">${modes
          .map(([id, name]) => `<button type="button" data-mode="${id}">${esc(t(name))}</button>`)
          .join('')}</div>
        <div class="jx-points">
          <div class="jx-score"><small>${esc(t('Score'))}</small><strong></strong><em class="jx-combo" hidden></em></div>
          <dl></dl>
        </div>
        <div class="jx-plateau" tabindex="0" role="application" aria-label="${esc(t('Plateau de jeu'))}" aria-describedby="jx-touches"><canvas aria-hidden="true"></canvas></div>
        <p class="jx-touches" id="jx-touches">${esc(t('Touches 1, 2, 3 : choisir une pièce. Flèches : la déplacer. Entrée : poser. P : place suivante. L : lire la ligne. U : annuler.'))}</p>
        <div class="jx-actions">
          <button type="button" data-jx="annuler">${icon('Undo2', 18)}<span>${esc(t('Annuler un coup'))}</span></button>
          <button type="button" data-jx="nouvelle">${icon('RotateCw', 18)}<span>${esc(t('Nouvelle partie'))}</span></button>
          <button type="button" data-jx="partager">${icon('Send', 18)}<span>${esc(t('Partager mon score'))}</span></button>
        </div>
      </section>
      <section class="jx-jeu sn" aria-label="Snake" hidden></section>
      <div class="jx-feuille" role="dialog" aria-modal="true" aria-labelledby="jx-feuille-titre" hidden><div class="jx-page"></div></div>
      <p class="jx-avis" aria-hidden="true"></p><p class="jx-voix" role="status"></p>`;
  }

  function open() {
    if (box || !data || app.hidden) return;
    closePop();
    load();
    skin = skinId();
    closing = false;
    box = document.createElement('dialog');
    box.id = 'jx';
    box.setAttribute('aria-labelledby', 'jx-titre');
    box.setAttribute('translate', 'no');
    box.innerHTML = markup();
    document.body.append(box);
    box.addEventListener('click', clicked);
    box.addEventListener('cancel', (e) => {
      if (e.target !== box) return;
      e.preventDefault();
      escape();
    });
    // Échap est pris ici : le navigateur fermerait d'office la fenêtre au deuxième appui de suite.
    box.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) escape();
    });
    box.addEventListener('close', cleanup);
    for (const el of box.querySelectorAll('.jx-close-off')) {
      el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && peek(el));
      el.addEventListener('click', () => peek(el));
    }
    bindStage();
    box.showModal();
    sizes = new ResizeObserver(resized);
    sizes.observe(box);
    sizes.observe(q('.jx-plateau'));
    // Session fermée ou application masquée : la salle ne reste pas ouverte par-dessus.
    watch = new MutationObserver(() => (app.hidden || !$('#gate').hidden) && box?.close());
    watch.observe(app, { attributes: true, attributeFilter: ['hidden'] });
    watch.observe($('#gate'), { attributes: true, attributeFilter: ['hidden'] });
    playLabel();
    q('[data-jx=jouer]').focus({ preventScroll: true });
    if (moving()) breakWall();
    else box.classList.add('vue');
  }
  function escape() {
    if (KumoSnake.active) return toRoom();
    if (entering) return entering();
    if (drag) return dropBack();
    if (!q('.jx-feuille').hidden) return closeSheet();
    leave();
  }
  let afterwards = null;
  function leave(after) {
    if (closing || !box) return;
    closing = true;
    const end = () => {
      afterwards = after;
      box?.close();
    };
    if (!moving()) return end();
    const fade = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' });
    fade.onfinish = end;
  }
  function cleanup() {
    save();
    KumoSnake.unmount();
    entering?.();
    cancelAnimationFrame(frame);
    clearTimeout(quiet);
    clearTimeout(ending);
    frame = 0;
    fx = [];
    drag = cursor = null;
    watch?.disconnect();
    sizes?.disconnect();
    audio?.close().catch(() => {});
    audio = out = null;
    sprites = new Map();
    backdrop = null;
    box?.remove();
    box = null;
    if (data && !app.hidden) $('[data-jeux-open]')?.focus({ preventScroll: true });
    afterwards?.();
    afterwards = null;
  }
  function peek(el) {
    if (!moving()) return;
    el.classList.remove('coucou');
    void el.offsetWidth;
    el.classList.add('coucou');
    clearTimeout(el.timer);
    el.timer = setTimeout(() => el.classList.remove('coucou'), 1900);
  }

  // ---- Le mur cède : il se fige depuis le coin, se fissure, puis tombe par morceaux
  function breakWall() {
    const w = innerWidth,
      h = innerHeight,
      from = $('[data-jeux-open]')?.getBoundingClientRect();
    const cx = from?.width ? from.left + from.width * 0.7 : w,
      cy = from?.width ? from.top + 24 : 0,
      reach = Math.hypot(Math.max(cx, w - cx), h) * 1.12;
    const probe = document.createElement('i');
    app.append(probe);
    const tone = (value) => {
      probe.style.color = value;
      return getComputedStyle(probe).color;
    };
    const tones = {
      brick: tone('color-mix(in srgb, var(--raised), var(--soft) 9%)'),
      mortar: tone('color-mix(in srgb, var(--rail), #000 25%)'),
    };
    probe.remove();
    const wall = paintWall(document.createElement('canvas'), w, h, tones, 21, w < 600 ? 30 : 38);
    const canvas = document.createElement('canvas');
    canvas.className = 'jx-chute';
    canvas.width = w;
    canvas.height = h;
    box.append(canvas);
    const c = canvas.getContext('2d'),
      rand = seeded(Date.now());
    // Toile d'éclats : rayons et anneaux irréguliers, sommets partagés entre voisins.
    const rings = [0, 0.07, 0.16, 0.28, 0.43, 0.62, 0.84, 1.15],
      rays = 12;
    const web = rings.map((r, i) =>
      Array.from({ length: rays + 1 }, (_, j) => {
        const a = ((68 + (134 / rays) * (j + (i && j && j < rays ? (rand() - 0.5) * 0.7 : 0))) * Math.PI) / 180,
          d = r * reach * (1 + (i ? (rand() - 0.5) * 0.18 : 0));
        return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      }),
    );
    // Bords brisés, communs aux deux éclats qui se touchent : le mur est complet avant de tomber.
    const broken = ([ax, ay], [bx, by]) => {
      const list = [],
        n = Math.min(7, 1 + Math.floor(Math.hypot(bx - ax, by - ay) / 46));
      for (let k = 1; k < n; k++) {
        const off = (rand() - 0.5) * 0.34,
          at = (k + (rand() - 0.5) * 0.5) / n;
        list.push([ax + (bx - ax) * at - ((by - ay) / n) * off, ay + (by - ay) * at + ((bx - ax) / n) * off]);
      }
      return list;
    };
    const across = web.map((ring) => ring.slice(1).map((p, j) => broken(ring[j], p))),
      along = web.slice(1).map((ring, i) => ring.map((p, j) => broken(web[i][j], p)));
    const shards = [];
    for (let i = 0; i < rings.length - 1; i++)
      for (let j = 0; j < rays; j++) {
        const corners = [web[i][j], web[i][j + 1], web[i + 1][j + 1], web[i + 1][j]],
          mx = corners.reduce((s, p) => s + p[0], 0) / 4,
          my = corners.reduce((s, p) => s + p[1], 0) / 4;
        if (Math.max(...corners.map((p) => p[0])) < 0 || Math.min(...corners.map((p) => p[1])) > h) continue;
        const points = [
          corners[0], ...across[i][j], corners[1], ...along[i][j + 1],
          corners[2], ...across[i + 1][j].slice().reverse(), corners[3], ...along[i][j].slice().reverse(),
        ];
        const path = new Path2D();
        points.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
        path.closePath();
        const far = Math.min(1, Math.hypot(mx - cx, my - cy) / reach);
        shards.push({ path, mx, my, near: 1 - far * 0.75, shown: far * 330, falls: 470 + far * 330 + rand() * 90, spin: (rand() - 0.5) * 2.6, push: (rand() - 0.5) * 0.16 });
      }
    const bricks = c.createPattern(wall, 'repeat'),
      start = performance.now();
    let id = 0;
    const end = () => {
      cancelAnimationFrame(id);
      entering = null;
      canvas.remove();
      box?.classList.add('vue');
      box?.removeEventListener('pointerdown', end, true);
    };
    entering = end;
    box.addEventListener('pointerdown', end, true);
    (function step(now) {
      const at = now - start;
      if (at > 1480 || document.hidden) return end();
      if (at > 450) box.classList.add('vue');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, w, h);
      shards.forEach((s) => {
        if (at < s.shown) return;
        const down = Math.max(0, at - s.falls),
          y = 0.0021 * down * down,
          birth = Math.min(1, (at - s.shown) / 90);
        if (s.my + y > h + 420) return;
        c.save();
        c.globalAlpha = birth;
        c.translate(s.mx + s.push * down, s.my + y);
        c.rotate((s.spin * down) / 1000);
        c.translate(-s.mx, -s.my);
        c.fillStyle = bricks;
        c.fill(s.path);
        // La lumière de la salle passe d'abord par les fissures.
        const lit = Math.max(0, 1 - down / 420) * Math.min(1, (at - s.shown) / 200);
        c.lineJoin = 'round';
        c.globalAlpha = lit * 0.3;
        c.strokeStyle = '#ff9d4d';
        c.lineWidth = 9 * s.near;
        c.stroke(s.path);
        c.globalAlpha = lit;
        c.strokeStyle = '#ffe3ab';
        c.lineWidth = 0.6 + 2.6 * s.near;
        c.stroke(s.path);
        c.restore();
      });
      id = requestAnimationFrame(step);
    })(start);
  }

  // ---- Salle : vitrine de Blockrun et mur du fond
  function resized() {
    if (!box) return;
    const w = Math.ceil(box.clientWidth),
      h = Math.ceil(box.clientHeight),
      wall = q('.jx-pierre');
    if (wall.width !== w || wall.height !== h) paintWall(wall, w, h, { brick: '#1d2f3b', mortar: '#101c25' }, 4, w < 600 ? 30 : 40);
    showcase();
    if (!q('.jx-jeu').hidden) layout();
  }
  function showcase() {
    const canvas = q('.jx-vitrine'),
      c = canvas.getContext('2d'),
      s = 60;
    c.clearRect(0, 0, 440, 440);
    c.save();
    c.translate(0, 30);
    // Trois nuages qui descendent se ranger.
    const lay = [['crochet0', 0.2, 0, 5], ['barre1', 4.9, 0.35, 2], ['pont0', 1.6, 2.3, 3]];
    for (const [id, x, y, color] of lay)
      drawShape(c, skin, { s: id, c: color }, 20 + x * s, y * s, s, s, 1);
    c.restore();
    KumoSnake.showcase(q('.sn-vitrine'));
  }
  function playLabel() {
    const saved = memory.games[memory.mode];
    q('[data-jx=jouer]').textContent = t(saved && !saved.over && saved.moves ? 'Reprendre la partie' : 'Jouer');
  }
  function toSnake() {
    q('.jx-salle').hidden = true;
    const node = q('.sn');
    node.hidden = false;
    KumoSnake.mount(node, { key: slotKey, tool, notes, say, moving, level, share: send });
    refreshSound();
    if (moving()) node.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' });
  }
  function refreshSound() {
    for (const b of box.querySelectorAll('[data-jx=son]')) {
      const label = t(memory.muted ? 'Activer les sons' : 'Couper les sons');
      b.innerHTML = icon(memory.muted ? 'VolumeX' : 'Volume2', 20);
      b.title = label;
      b.setAttribute('aria-label', label);
    }
  }
  function toRoom() {
    KumoSnake.unmount();
    q('.sn').hidden = true;
    save();
    if (g) dropBack();
    q('.jx-jeu').hidden = true;
    q('.jx-salle').hidden = false;
    playLabel();
    showcase();
    q('[data-jx=jouer]').focus({ preventScroll: true });
  }
  function toGame() {
    q('.jx-salle').hidden = true;
    q('.jx-jeu').hidden = false;
    choose(memory.mode);
    if (moving()) q('.jx-jeu').animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.25,1)' });
    q('.jx-plateau').focus({ preventScroll: true });
  }

  // ---- Partie
  const seedNow = () => crypto.getRandomValues(new Int32Array(1))[0];
  function choose(mode) {
    clearTimeout(ending);
    memory.mode = mode;
    const saved = memory.games[mode];
    if (!saved || (mode === 'jour' && saved.day !== today())) memory.games[mode] = M.create(mode, { seed: seedNow(), day: today() });
    adopt(memory.games[mode], true);
    for (const b of box.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    say(t(modes.find(([id]) => id === mode)[2]));
    if (g.over) finish(false);
  }
  function restart() {
    clearTimeout(ending);
    if (g.moves && !g.over) memory.stats = M.count(memory.stats, g);
    memory.games[g.mode] = M.create(g.mode, { seed: seedNow(), day: today() });
    adopt(memory.games[g.mode], true);
    q('.jx-plateau').focus({ preventScroll: true });
  }
  function adopt(game, fresh = false) {
    g = memory.games[game.mode] = game;
    drag = cursor = null;
    hidden = new Set();
    if (fresh) {
      fx = [];
      shown = g.score;
      arrive();
    }
    refresh();
    save();
    layout();
  }
  function refresh() {
    fitting = g.tray.map((p) => !!p && !g.over && M.canPlace(g.board, M.shapes[p.s]));
    const s = memory.stats,
      cells = [];
    if (g.mode === 'classique') cells.push(['Record', number(Math.max(s.best, g.score))]);
    if (g.mode === 'jour') {
      cells.push(['Ton meilleur aujourd’hui', number(Math.max(s.day === g.day ? s.dayBest : 0, g.score))]);
      cells.push(['Tirage', tr('{n} sur {total}', { n: g.round, total: M.TRIOS })]);
    }
    cells.push(['Lignes', number(g.lines)]);
    q('.jx-points dl').innerHTML = cells.map(([a, b]) => `<div><dt>${esc(t(a))}</dt><dd>${esc(b)}</dd></div>`).join('');
    const combo = q('.jx-combo');
    combo.hidden = g.chain < 2;
    combo.textContent = tr('Combo ×{n}', { n: g.chain });
    const undo = q('[data-jx=annuler]');
    undo.disabled = !M.canUndo(g);
    undo.title = t(g.undone ? 'Déjà utilisé dans cette partie' : 'Une fois par partie');
    const sound = q('[data-jx=son]');
    sound.innerHTML = icon(memory.muted ? 'VolumeX' : 'Volume2', 20);
    sound.setAttribute('aria-label', t('Sons du jeu'));
    sound.title = t('Sons du jeu');
    sound.setAttribute('aria-pressed', String(!memory.muted));
    if (!moving()) shown = g.score;
    q('.jx-score strong').textContent = number(Math.round(shown));
  }
  function undoMove() {
    const back = M.undo(g);
    if (!back) return hint(t(g.undone ? 'Déjà utilisé dans cette partie' : 'Rien à annuler.'));
    clearTimeout(ending);
    if (!q('.jx-feuille').hidden) {
      hideSheet();
      q('.jx-plateau').focus({ preventScroll: true });
    }
    fx = [];
    shown = back.score;
    adopt(back);
    sounds.take();
    say(t('Dernier coup annulé.'));
  }
  let ending = 0;
  function finish(first = true) {
    const before = g.mode === 'jour' ? (memory.stats.day === g.day ? memory.stats.dayBest : 0) : memory.stats.best;
    const record = first && before > 0 && g.score > before;
    if (first) {
      memory.stats = M.count(memory.stats, g);
      g.counted = true;
      save();
      sounds.end();
    }
    refresh();
    const title = t(g.over === 'fini' ? 'Défi terminé' : 'Le ciel est couvert');
    sheet(
      title,
      `<p class="jx-total"><strong>${esc(number(g.score))}</strong><span>${esc(t(record ? 'Nouveau record' : 'points'))}</span></p>
      <p class="jx-bilan">${esc([lineText(g.lines), tr('meilleur combo ×{n}', { n: g.top }), pieceText(g.moves)].join(' · '))}</p>
      <div class="jx-suite"><button type="button" class="jx-fort" data-jx="rejouer">${esc(t('Rejouer'))}</button>
      ${M.canUndo(g) ? `<button type="button" data-jx="annuler">${esc(t('Annuler le dernier coup'))}</button>` : ''}
      <button type="button" data-jx="partager">${esc(t('Partager mon score'))}</button><button type="button" data-jx="retour">${esc(t('Retour à la salle'))}</button></div>`,
      'fin',
    );
    say(title + '. ' + number(g.score) + ' ' + t('points') + (record ? '. ' + t('Nouveau record') : ''));
  }
  const lineText = (n) => tr(n === 1 ? '{n} ligne' : '{n} lignes', { n: number(n) });
  const pieceText = (n) => tr(n === 1 ? '{n} pièce posée' : '{n} pièces posées', { n: number(n) });

  function put(slot, x, y) {
    const before = g,
      piece = g.tray[slot],
      r = M.place(g, slot, x, y);
    if (!r) {
      sounds.no();
      if (moving()) shake = { at: performance.now(), power: 2.5 };
      say(t('Cette pièce n’entre pas ici.'));
      invalidate();
      return false;
    }
    drag = cursor = null;
    const from = shown;
    g = memory.games[g.mode] = r.game;
    celebrate(before, piece, x, y, r);
    refresh();
    if (moving()) q('.jx-score strong').textContent = number(Math.round((shown = from)));
    save();
    const words = [r.count ? lineText(r.count) + ', +' + r.gained : tr('Pièce posée, +{n}', { n: r.gained })];
    if (r.count && g.chain > 1) words.push(tr('Combo ×{n}', { n: g.chain }));
    if (r.empty) words.push(t('Ciel dégagé'));
    if (r.blown.length) words.push(t('Une brise dégage le ciel.'));
    if (r.dealt && !g.over) words.push(tr('Nouvelles pièces : {list}', { list: g.tray.map(pieceName).join(' ; ') }));
    say(words.join('. '));
    if (g.over) ending = setTimeout(finish, moving() ? 950 : 250);
    invalidate();
    return true;
  }
  const pieceName = (p) => {
    const s = M.shapes[p.s];
    return tr('{n} cases, {w} sur {h}', { n: s.n, w: s.w, h: s.h });
  };

  // ---- Effets : chacun a un départ, une durée et son dessin
  let fx = [],
    shake = null,
    shown = 0,
    hidden = new Set(),
    fitting = [];
  const easeOut = (p) => 1 - (1 - p) ** 3;
  const spring = (p) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
  const add = (delay, life, draw, more = {}) => fx.push({ at: performance.now() + delay, life, draw, ...more });
  function arrive(delay = 0) {
    rise = g.tray.map((_, i) => performance.now() + delay + i * 70);
  }
  let rise = [];
  function word(text, x, y, size, delay = 0, color = '#fff') {
    const still = !moving();
    add(
      delay,
      still ? 1100 : 1050,
      (p, c) => {
        const k = still ? 1 : p < 0.22 ? spring(p / 0.22) : 1;
        c.save();
        c.font = `800 ${size}px ${family}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const half = c.measureText(text).width / 2 + 8;
        c.translate(Math.max(area.x + Math.min(half, area.size / 2), Math.min(area.x + area.size - Math.min(half, area.size / 2), x)), Math.max(area.y + size, y - (still ? 0 : easeOut(p) * 34)));
        c.scale(k, k);
        c.globalAlpha = still ? 1 : Math.min(1, (1 - p) * 3.2);
        c.lineJoin = 'round';
        c.lineWidth = size * 0.26;
        c.strokeStyle = '#0c1424d9';
        c.strokeText(text, 0, 0);
        c.fillStyle = color;
        c.fillText(text, 0, 0);
        c.restore();
      },
      { still, over: true },
    );
  }
  function puff(x, y, delay, color, force = 1) {
    const a = Math.random() * 6.3,
      v = (0.4 + Math.random()) * area.cell * 1.1 * force,
      r = area.cell * (0.07 + Math.random() * 0.12);
    add(
      delay,
      420 + Math.random() * 380,
      (p, c) => {
        const e = easeOut(p);
        c.globalAlpha = (1 - p) * 0.9;
        c.fillStyle = color;
        disc(c, x + Math.cos(a) * v * e, y + Math.sin(a) * v * e - p * area.cell * 0.7, r * (1 - p * 0.6));
        c.globalAlpha = 1;
      },
      { over: true },
    );
  }
  function celebrate(before, piece, x, y, r) {
    const shape = M.shapes[piece.s],
      { cell } = area;
    const mx = area.x + (x + shape.w / 2) * cell,
      my = area.y + (y + shape.h / 2) * cell;
    const lit = looks[skin].tint[piece.c - 1];
    sounds.drop();
    if (r.count) sounds.lines(r.count, r.game.chain);
    if (r.empty) sounds.sky();
    if (r.blown.length) sounds.wind();
    buzz(r.count ? [14, 40, 14 + r.count * 9] : 9);
    // Plateau d'avant, pièce comprise : c'est lui qui se dissout.
    const was = before.board.slice();
    for (const [cx, cy] of shape.cells) was[(y + cy) * N + x + cx] = r.game.moves * 8 + piece.c;
    if (moving()) {
      const kept = r.count || r.blown.length ? [] : shape.cells.map(([cx, cy]) => (y + cy) * N + x + cx);
      kept.forEach((i) => hidden.add(i));
      if (kept.length)
        add(0, 230, (p, c) => {
          const k = 0.86 + 0.14 * spring(p),
            wide = k * (1 + (1 - p) * 0.05);
          c.save();
          c.translate(mx, my);
          c.scale(wide, k);
          drawShape(c, skin, piece, (-shape.w * cell) / 2, (-shape.h * cell) / 2, cell, cell, ratio);
          c.restore();
        }, { done: () => kept.forEach((i) => hidden.delete(i)) });
      if (!r.count) for (let i = 0; i < 5; i++) puff(mx + (Math.random() - 0.5) * shape.w * cell, my + (shape.h / 2) * cell, 20, '#ffffff70', 0.5);
      // Onde de lumière le long de chaque ligne, puis dissolution de proche en proche.
      const beam = (row, index) =>
        add(0, 520, (p, c) => {
          const e = easeOut(p),
            size = cell * (1 - p * 0.75);
          c.globalAlpha = (1 - p) * 0.75;
          c.fillStyle = '#fff6dc';
          const a = row ? mx : my,
            start = row ? area.x : area.y,
            low = start + (a - start) * (1 - e),
            high = a + (start + area.size - a) * e,
            mid = (row ? area.y : area.x) + (index + 0.5) * cell;
          c.beginPath();
          if (row) c.roundRect(low, mid - size / 2, high - low, size, size / 2);
          else c.roundRect(mid - size / 2, low, size, high - low, size / 2);
          c.fill();
          c.globalAlpha = 1;
        });
      r.rows.forEach((i) => beam(true, i));
      r.cols.forEach((i) => beam(false, i));
      const vanish = ([i, value], wind) => {
        const px = area.x + (i % N) * cell,
          py = area.y + ((i / N) | 0) * cell,
          links = boardLinks(was, i),
          wait = wind ? (i % N) * 45 + 200 : 40 + Math.hypot(px + cell / 2 - mx, py + cell / 2 - my) * (34 / cell),
          color = looks[skin].tint[M.colorOf(value) - 1];
        add(0, wait + 300, (p, c) => {
          const at = Math.max(0, (p * (wait + 300) - wait) / 300);
          const k = at < 0.25 ? 1 + at * 0.7 : 1.18 * (1 - (at - 0.25) / 0.75);
          const drift = wind ? easeOut(at) * cell * 2.2 : 0;
          c.save();
          c.globalAlpha = at > 0.4 ? 1 - (at - 0.4) / 0.6 : 1;
          c.translate(px + cell / 2 + drift, py + cell / 2 - at * cell * 0.2);
          c.scale(k, k);
          stamp(c, skin, M.colorOf(value), links, -cell / 2, -cell / 2, cell, ratio);
          c.restore();
        });
        for (let k = 0; k < 3; k++) puff(px + cell / 2, py + cell / 2, wait + 60, k ? color : '#fffbe8', 1);
      };
      r.cleared.forEach((c) => vanish(c, false));
      r.blown.forEach((c) => vanish(c, true));
      const chain = r.game.chain;
      if (r.count >= 3 || (r.count && chain >= 4) || r.empty) shake = { at: performance.now() + 60, power: Math.min(7, 2 + r.count + chain * 0.5) };
      if (r.empty) for (let i = 0; i < 46; i++) puff(area.x + Math.random() * area.size, area.y + Math.random() * area.size, 200 + Math.random() * 420, looks[skin].tint[i % 6], 1.3);
      if (r.dealt) arrive(140);
    }
    const size = Math.max(19, Math.min(34, cell * 0.52));
    word('+' + r.gained, mx, my, r.count ? size * 1.15 : size * 0.8, 0, r.count ? '#ffe6a3' : lit);
    const praise = r.empty ? 'Ciel dégagé' : r.blown.length ? 'Une brise' : ['', '', 'Belle éclaircie', 'Grand ciel'][Math.min(3, r.count)];
    const middle = area.x + area.size / 2;
    if (praise) word(t(praise), middle, area.y + area.size * 0.36, size * 1.25, moving() ? 130 : 0);
    if (r.count && r.game.chain > 1) word(tr('Combo ×{n}', { n: r.game.chain }), middle, area.y + area.size * (praise ? 0.36 : 0.3) + (praise ? size * 1.7 : 0), size, moving() ? 220 : 0, '#ffb98f');
  }

  // ---- Dessin du plateau. La toile dépasse de PAD pour qu'une pièce tenue ne soit pas coupée.
  const PAD = 60;
  let area = { x: 0, y: 0, cell: 40, size: 320, slots: [], small: 20 },
    ratio = 1,
    backdrop = null,
    frame = 0,
    quiet = 0,
    family = 'sans-serif';
  function layout() {
    const stage = q('.jx-plateau');
    if (!stage?.clientWidth || q('.jx-jeu').hidden) return;
    const w = stage.clientWidth,
      h = stage.clientHeight,
      canvas = stage.firstElementChild;
    ratio = Math.min(3, devicePixelRatio || 1);
    canvas.width = Math.round((w + PAD * 2) * ratio);
    canvas.height = Math.round((h + PAD * 2) * ratio);
    canvas.style.width = w + PAD * 2 + 'px';
    canvas.style.height = h + PAD * 2 + 'px';
    const beside = w > h * 1.2,
      edge = 9;
    // Une case couvre un nombre entier de pixels, même avec un zoom de 125 %.
    const snap = (v) => Math.floor(v * ratio) / ratio;
    let cell, x, y;
    if (beside) {
      cell = snap(Math.min((h - edge * 2) / N, (w - edge * 2 - 26) / (N + 3.2), 92));
      const tw = cell * 3.2;
      x = snap((w - cell * N - tw - 26) / 2);
      y = snap((h - cell * N) / 2);
      area = { x, y, cell, size: cell * N, small: Math.min(cell * 0.62, (cell * N) / 3 / 5.4) };
      area.slots = [0, 1, 2].map((i) => ({ x: x + cell * N + 26, y: y + (i * cell * N) / 3, w: tw, h: (cell * N) / 3 }));
    } else {
      const tray = Math.max(78, Math.min(150, h * 0.23));
      cell = snap(Math.min((w - edge * 2) / N, (h - tray - edge * 2 - 10) / N, 78));
      x = snap((w - cell * N) / 2);
      y = snap(Math.max(edge, (h - cell * N - tray - 10) / 2));
      const band = Math.min(w, cell * N + 20);
      area = { x, y, cell, size: cell * N, small: Math.min(cell * 0.62, band / 3 / 5.3, tray / 5.1) };
      area.slots = [0, 1, 2].map((i) => ({ x: (w - band) / 2 + (i * band) / 3, y: y + cell * N + edge + 8, w: band / 3, h: tray }));
    }
    family = getComputedStyle(stage).fontFamily;
    backdrop = null;
    invalidate();
  }
  // Fond du plateau : une fenêtre sur le ciel, une étoile par case.
  function paintBackdrop() {
    const { cell, size } = area,
      edge = 9,
      full = size + edge * 2;
    backdrop = document.createElement('canvas');
    backdrop.width = backdrop.height = Math.round(full * ratio);
    const c = backdrop.getContext('2d'),
      rand = seeded(77);
    c.scale(ratio, ratio);
    c.beginPath();
    c.roundRect(0, 0, full, full, cell * 0.36 + edge);
    c.fillStyle = skyFill(c, skin, 0, 0, full, full);
    c.fill();
    c.strokeStyle = '#ffffff24';
    c.lineWidth = 2;
    c.stroke();
    for (let i = 0; i < N * N; i++) {
      const x = edge + (i % N) * cell,
        y = edge + ((i / N) | 0) * cell;
      c.beginPath();
      c.roundRect(x + 1.5, y + 1.5, cell - 3, cell - 3, cell * 0.24);
      c.fillStyle = '#ffffff0d';
      c.fill();
      c.fillStyle = rand() > 0.25 ? '#ffffff38' : '#ffe9b870';
      const r = cell * (0.022 + rand() * 0.022);
      disc(c, x + cell / 2, y + cell / 2, Math.max(0.9, r));
    }
  }
  const stampCell = (c, board, i) =>
    stamp(c, skin, M.colorOf(board[i]), boardLinks(board, i), area.x + (i % N) * area.cell, area.y + ((i / N) | 0) * area.cell, area.cell, ratio);
  function ghostAt(slot, gx, gy) {
    const shape = M.shapes[g.tray[slot].s];
    return { slot, x: gx, y: gy, shape, ok: M.fits(g.board, shape, gx, gy) };
  }
  // Case visée par la pièce tenue : la place libre la plus proche, à moins d'une case.
  function aim() {
    const shape = M.shapes[g.tray[drag.slot].s],
      fx0 = (drag.x - area.x) / area.cell,
      fy0 = (drag.y - area.y) / area.cell;
    let best = null;
    for (let y = Math.floor(fy0) - 1; y <= fy0 + 1.5; y++)
      for (let x = Math.floor(fx0) - 1; x <= fx0 + 1.5; x++) {
        const d = Math.hypot(x - fx0, y - fy0);
        if (d < 0.88 && (!best || d < best.d) && M.fits(g.board, shape, x, y)) best = { d, x, y };
      }
    return best && ghostAt(drag.slot, best.x, best.y);
  }
  function invalidate() {
    if (!frame && box && !document.hidden) frame = requestAnimationFrame(paint);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      dropBack();
    } else invalidate();
  });
  function paint(now) {
    frame = 0;
    if (!box || q('.jx-jeu').hidden || !g) return;
    const canvas = q('.jx-plateau canvas'),
      c = canvas.getContext('2d'),
      { cell, small } = area;
    let busy = false;
    fx = fx.filter((f) => {
      if (now < f.at + f.life) return true;
      f.done?.();
      return false;
    });
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(PAD, PAD);
    if (shake) {
      const p = (now - shake.at) / 340;
      if (p >= 1) shake = null;
      else {
        busy = true;
        // Décalage en pixels entiers : les cases soudées restent nettes.
        const whole = (v) => Math.round(v * ratio) / ratio;
        if (p > 0) c.translate(whole(Math.sin(p * 31) * shake.power * (1 - p)), whole(Math.cos(p * 25) * shake.power * 0.6 * (1 - p)));
      }
    }
    if (!backdrop) paintBackdrop();
    c.drawImage(backdrop, area.x - 9, area.y - 9, area.size + 18, area.size + 18);
    const ghost = drag ? aim() : cursor && g.tray[cursor.slot] ? ghostAt(cursor.slot, cursor.x, cursor.y) : null;
    aimed = ghost;
    const color = ghost && g.tray[ghost.slot].c;
    let rows = [],
      cols = [];
    if (ghost?.ok) ({ rows, cols } = M.drop(g.board, ghost.shape, ghost.x, ghost.y));
    for (let i = 0; i < N * N; i++) if (g.board[i] && !hidden.has(i)) stampCell(c, g.board, i);
    // Aperçu : la pièce en transparence, et une nappe claire sur les lignes qui vont se vider.
    if (ghost) {
      const gx = area.x + ghost.x * cell,
        gy = area.y + ghost.y * cell;
      if (ghost.ok) {
        c.globalAlpha = drag ? 0.5 : 0.78;
        drawShape(c, skin, { s: ghost.shape.id, c: color }, gx, gy, cell, cell, ratio);
        c.globalAlpha = 1;
      }
      c.lineWidth = 2.5;
      c.strokeStyle = ghost.ok ? '#ffffffd0' : '#ff8d86';
      c.setLineDash(ghost.ok ? [] : [5, 5]);
      for (const at of ghost.shape.cells) {
        if (!ghost.ok) {
          c.fillStyle = '#ff6f6838';
          c.fillRect(gx + at[0] * cell + 2, gy + at[1] * cell + 2, cell - 4, cell - 4);
        }
        const links = shapeLinks(ghost.shape, at),
          x = gx + at[0] * cell,
          y = gy + at[1] * cell;
        c.beginPath();
        if (!(links & 1)) c.moveTo(x, y), c.lineTo(x + cell, y);
        if (!(links & 2)) c.moveTo(x + cell, y), c.lineTo(x + cell, y + cell);
        if (!(links & 4)) c.moveTo(x, y + cell), c.lineTo(x + cell, y + cell);
        if (!(links & 8)) c.moveTo(x, y), c.lineTo(x, y + cell);
        if (!drag || !ghost.ok) c.stroke();
      }
      c.setLineDash([]);
      c.fillStyle = '#fff3cf5c';
      c.strokeStyle = '#ffe9b0';
      const band = (x, y, w, h) => {
        c.beginPath();
        c.roundRect(x, y, w, h, cell * 0.24);
        c.fill();
        c.stroke();
      };
      for (const y of rows) band(area.x, area.y + y * cell, area.size, cell);
      for (const x of cols) band(area.x + x * cell, area.y, cell, area.size);
    }
    for (const f of fx) if (!f.over && now >= f.at) f.draw((now - f.at) / f.life, c);
    // Pièces à poser
    g.tray.forEach((piece, i) => {
      if (!piece || drag?.slot === i) return;
      const s = area.slots[i],
        shape = M.shapes[piece.s];
      let k = 1;
      if (moving() && rise[i]) {
        const p = Math.max(0, Math.min(1, (now - rise[i]) / 330));
        k = p ? spring(p) : 0;
        if (p < 1) busy = true;
      }
      const back = returning?.slot === i ? Math.min(1, (now - returning.at) / 190) : 1;
      if (back >= 1 && returning?.slot === i) returning = null;
      let x = s.x + s.w / 2 - (shape.w * small * k) / 2,
        y = s.y + s.h / 2 - (shape.h * small * k) / 2,
        size = small * k;
      if (back < 1) {
        busy = true;
        const e = easeOut(back);
        x = returning.x + (x - returning.x) * e;
        y = returning.y + (y - returning.y) * e;
        size = cell + (size - cell) * e;
      }
      if (cursor?.slot === i) {
        c.fillStyle = '#ffffff1c';
        c.strokeStyle = '#ffffff70';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6, 16);
        c.fill();
        c.stroke();
      }
      if (size > 0.5) {
        c.globalAlpha = fitting[i] || g.over ? 1 : 0.32;
        drawShape(c, skin, piece, x, y, size, cell, ratio);
        c.globalAlpha = 1;
      }
    });
    if (drag) {
      const piece = g.tray[drag.slot],
        shape = M.shapes[piece.s],
        k = moving() ? Math.min(1, (now - drag.at) / 130) : 1,
        e = easeOut(k),
        size = small + (cell - small) * e;
      if (k < 1) busy = true;
      const x = drag.fromX + (drag.x - drag.fromX) * e,
        y = drag.fromY + (drag.y - drag.fromY) * e;
      c.save();
      c.shadowColor = '#0008';
      c.shadowBlur = 0;
      c.globalAlpha = 0.24;
      c.fillStyle = '#000';
      for (const [cx, cy] of shape.cells) c.fillRect(x + cx * size + 5, y + cy * size + 11, size, size);
      c.restore();
      drawShape(c, skin, piece, x, y, size, cell, ratio);
    }
    for (const f of fx) if (f.over && now >= f.at) f.draw((now - f.at) / f.life, c);
    if (shown !== g.score) {
      const step = (g.score - shown) * 0.16;
      shown = Math.abs(g.score - shown) < 1 || !moving() ? g.score : shown + (Math.abs(step) < 0.6 ? Math.sign(step) * 0.6 : step);
      q('.jx-score strong').textContent = number(Math.round(shown));
      busy ||= shown !== g.score;
    }
    // La boucle s'arrête dès que rien ne bouge. Un texte immobile demande seulement un dernier dessin.
    if (busy || fx.some((f) => !f.still)) invalidate();
    else if (fx.length) {
      clearTimeout(quiet);
      quiet = setTimeout(invalidate, Math.max(16, Math.min(...fx.map((f) => f.at + f.life)) - now));
    }
  }

  // ---- Gestes : glisser au doigt ou à la souris, ou toucher la pièce puis sa place
  let drag = null,
    cursor = null,
    returning = null,
    aimed = null;
  const slotAt = (x, y) => area.slots.findIndex((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
  const playing = () => g && !g.over && q('.jx-feuille').hidden;
  function moveTo(x, y) {
    const shape = M.shapes[g.tray[drag.slot].s];
    drag.px = x;
    drag.py = y;
    if (drag.touch) {
      // Au-dessus du doigt, pour voir où elle va.
      drag.x = x - (shape.w * area.cell) / 2;
      drag.y = y - shape.h * area.cell - 46;
    } else {
      drag.x = x - drag.gx * shape.w * area.cell;
      drag.y = y - drag.gy * shape.h * area.cell;
    }
    // La toile s'arrête un peu après le plateau : la pièce aussi.
    const stage = q('.jx-plateau');
    drag.x = Math.max(6 - PAD, Math.min(stage.clientWidth + PAD - 6 - shape.w * area.cell, drag.x));
    drag.y = Math.max(6 - PAD, Math.min(stage.clientHeight + PAD - 6 - shape.h * area.cell, drag.y));
  }
  function dropBack() {
    if (!drag) return;
    if (moving()) returning = { slot: drag.slot, x: drag.x, y: drag.y, at: performance.now() };
    drag = null;
    invalidate();
  }
  function centered(slot, x, y) {
    const shape = M.shapes[g.tray[slot].s];
    return {
      slot,
      x: Math.max(0, Math.min(N - shape.w, Math.round((x - area.x) / area.cell - shape.w / 2))),
      y: Math.max(0, Math.min(N - shape.h, Math.round((y - area.y) / area.cell - shape.h / 2))),
    };
  }
  const inBoard = (x, y) => x >= area.x && y >= area.y && x < area.x + area.size && y < area.y + area.size;
  function bindStage() {
    const stage = q('.jx-plateau');
    const point = (e) => {
      const r = stage.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    stage.addEventListener('pointerdown', (e) => {
      if (e.button || drag || !e.isPrimary || !playing()) return;
      fingers = e.pointerType !== 'mouse';
      const [x, y] = point(e),
        slot = slotAt(x, y);
      if (slot >= 0 && g.tray[slot]) {
        const s = area.slots[slot],
          shape = M.shapes[g.tray[slot].s],
          w = shape.w * area.small,
          h = shape.h * area.small,
          fromX = s.x + (s.w - w) / 2,
          fromY = s.y + (s.h - h) / 2;
        const inside = (v) => Math.max(0.08, Math.min(0.92, v));
        drag = { slot, touch: fingers, id: e.pointerId, at: performance.now(), fromX, fromY, sx: x, sy: y, gx: inside((x - fromX) / w), gy: inside((y - fromY) / h), far: false, was: cursor?.slot === slot };
        cursor = null;
        moveTo(x, y);
        try {
          stage.setPointerCapture(e.pointerId);
        } catch {
          /* Pointeur déjà levé. */
        }
        sounds.take();
        buzz(6);
        invalidate();
      } else if (cursor && inBoard(x, y)) {
        const next = centered(cursor.slot, x, y),
          shape = M.shapes[g.tray[cursor.slot].s];
        const cx = Math.floor((x - area.x) / area.cell) - cursor.x,
          cy = Math.floor((y - area.y) / area.cell) - cursor.y;
        // Au doigt : un premier contact montre la place, un second dans la pièce la pose.
        const confirm = !fingers || (cursor.set && cx >= 0 && cy >= 0 && cx < shape.w && cy < shape.h);
        if (!confirm || !fingers) cursor = { ...next, set: true };
        if (confirm) put(cursor.slot, cursor.x, cursor.y);
        invalidate();
      }
    });
    stage.addEventListener('pointermove', (e) => {
      const [x, y] = point(e);
      if (drag && e.pointerId === drag.id) {
        if (Math.hypot(x - drag.sx, y - drag.sy) > 8) drag.far = true;
        moveTo(x, y);
        invalidate();
      } else if (cursor && e.pointerType === 'mouse' && inBoard(x, y)) {
        const next = centered(cursor.slot, x, y);
        if (next.x !== cursor.x || next.y !== cursor.y) {
          cursor = { ...next, set: true };
          invalidate();
        }
      }
      stage.style.cursor = drag ? 'grabbing' : slotAt(x, y) >= 0 && g?.tray[slotAt(x, y)] ? 'grab' : '';
    });
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.type === 'pointercancel') return dropBack();
      const { slot, far, was } = drag;
      if (!far) {
        // Simple toucher : la pièce reste choisie, on désigne ensuite sa place.
        drag = null;
        if (!was) {
          cursor = { ...centered(slot, area.x + area.size / 2, area.y + area.size / 2), set: false };
          say(tr('Pièce {n} choisie. {name}', { n: slot + 1, name: pieceName(g.tray[slot]) }));
        }
        return invalidate();
      }
      moveTo(...point(e));
      const goal = aim();
      if (goal) put(slot, goal.x, goal.y);
      else {
        if (drag.y + M.shapes[g.tray[slot].s].h * area.cell * 0.5 < area.y + area.size) sounds.no();
        dropBack();
      }
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('keydown', keys);
    stage.addEventListener('blur', () => {
      if (cursor?.keys) {
        cursor = null;
        invalidate();
      }
    });
  }
  function describe() {
    const shape = M.shapes[g.tray[cursor.slot].s],
      ok = M.fits(g.board, shape, cursor.x, cursor.y);
    const place = tr('Ligne {y}, colonne {x}', { y: cursor.y + 1, x: cursor.x + 1 });
    if (!ok) return say(place + '. ' + t('Occupé'));
    const { rows, cols } = M.drop(g.board, shape, cursor.x, cursor.y),
      n = rows.length + cols.length;
    say(place + '. ' + t('Libre') + (n ? '. ' + tr('Videra {lines}', { lines: lineText(n) }) : ''));
  }
  function pickSlot(slot) {
    if (!g.tray[slot]) return;
    const shape = M.shapes[g.tray[slot].s];
    const x = cursor ? Math.min(cursor.x, N - shape.w) : Math.floor((N - shape.w) / 2),
      y = cursor ? Math.min(cursor.y, N - shape.h) : Math.floor((N - shape.h) / 2);
    cursor = { slot, x, y, set: true, keys: true };
    sounds.take();
    say(tr('Pièce {n} choisie. {name}', { n: slot + 1, name: pieceName(g.tray[slot]) }));
    invalidate();
  }
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !playing()) return;
    fingers = false;
    const letter = e.key.toLowerCase(),
      digit = /^(?:Digit|Numpad)([123])$/.exec(e.code)?.[1];
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const first = () => {
      if (!cursor) pickSlot(Math.max(fitting.indexOf(true), 0));
      return cursor;
    };
    if (digit) pickSlot(digit - 1);
    else if (letter === 'u') undoMove();
    else if (move) {
      if (cursor) {
        const shape = M.shapes[g.tray[cursor.slot].s];
        cursor = { ...cursor, keys: true, set: true, x: Math.max(0, Math.min(N - shape.w, cursor.x + move[0])), y: Math.max(0, Math.min(N - shape.h, cursor.y + move[1])) };
        describe();
      } else first();
    } else if (letter === 'p') {
      if (!first()) return;
      const spots = M.spots(g.board, M.shapes[g.tray[cursor.slot].s]);
      if (!spots.length) say(t('Cette pièce n’entre nulle part pour l’instant.'));
      else {
        const [x, y] = spots.find(([x, y]) => y * N + x > cursor.y * N + cursor.x) || spots[0];
        cursor = { ...cursor, x, y };
        describe();
      }
    } else if (letter === 'l') {
      const y = cursor?.y ?? 0,
        free = Array.from({ length: N }, (_, x) => x + 1).filter((x) => !g.board[y * N + x - 1]);
      say(tr('Ligne {n}, colonnes libres : {list}', { n: y + 1, list: free.join(', ') }));
    } else if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      const had = !!cursor;
      if (!first()) return;
      if (had) {
        const { slot, x, y } = cursor;
        if (put(slot, x, y) && !g.over) {
          // La pièce suivante prend le relais, au même endroit.
          const next = [1, 2, 3].map((i) => (slot + i) % 3).find((i) => fitting[i]);
          if (next != null) {
            const shape = M.shapes[g.tray[next].s];
            cursor = { slot: next, x: Math.min(x, N - shape.w), y: Math.min(y, N - shape.h), set: true, keys: true };
          }
        }
      }
    } else return;
    e.preventDefault();
    invalidate();
  }

  // ---- Panneaux : fin de partie, habillages, règles, nouvelle partie
  let back = null;
  function sheet(title, html, cls = '') {
    const el = q('.jx-feuille');
    dropBack();
    if (el.hidden) back = document.activeElement;
    el.dataset.kind = cls;
    el.firstElementChild.innerHTML = `<div class="jx-page-tete"><h3 id="jx-feuille-titre">${esc(title)}</h3>${cls === 'fin' ? '' : tool('feuille', 'X', t('Fermer'))}</div>${html}`;
    el.hidden = false;
    q('.jx-jeu').inert = true;
    if (moving()) el.firstElementChild.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.25,1)' });
    (el.querySelector('.jx-fort, [aria-pressed=true]') || el.querySelector('button'))?.focus({ preventScroll: true });
  }
  function closeSheet() {
    const el = q('.jx-feuille');
    if (el.hidden) return;
    // Une partie finie n'a rien derrière son panneau : Échap ramène à la salle.
    if (el.dataset.kind === 'fin' && g.over) {
      hideSheet();
      return toRoom();
    }
    hideSheet();
    (back?.isConnected ? back : q('.jx-plateau')).focus({ preventScroll: true });
  }
  function hideSheet() {
    q('.jx-avis').classList.remove('on');
    q('.jx-feuille').hidden = true;
    q('.jx-jeu').inert = false;
  }
  function wardrobe() {
    const mine = level(),
      worn = skinId();
    sheet(
      t('Habillages'),
      `<p class="jx-note">${esc(tr('Tu es niveau {n}. Les habillages s’ouvrent avec ton niveau Kumo.', { n: mine }))}</p><div class="jx-habits">${M.skins
        .map(({ id, nom, niveau }) => {
          const ok = M.unlocked(id, mine);
          return `<button type="button" data-skin="${id}" aria-pressed="${id === worn}" ${ok ? '' : 'aria-disabled="true"'}><canvas width="216" height="132" aria-hidden="true"></canvas><strong>${esc(t(nom))}</strong><small>${ok ? esc(t(id === worn ? 'Porté' : 'Disponible')) : icon('LockKeyhole', 13) + esc(tr('Niveau {n}', { n: niveau }))}</small></button>`;
        })
        .join('')}</div>`,
      'habits',
    );
    for (const el of box.querySelectorAll('[data-skin] canvas')) {
      const id = el.parentElement.dataset.skin,
        c = el.getContext('2d');
      c.fillStyle = skyFill(c, id, 0, 0, 216, 132);
      c.fillRect(0, 0, 216, 132);
      drawShape(c, id, { s: 'coin0', c: 1 }, 14, 22, 44, 44, 1);
      drawShape(c, id, { s: 'duo1', c: 2 }, 106, 22, 44, 44, 1);
      drawShape(c, id, { s: 'point0', c: 5 }, 154, 66, 44, 44, 1);
    }
  }
  function wear(id) {
    const s = M.skins.find((x) => x.id === id);
    if (!M.unlocked(id, level())) return hint(tr('Se débloque au niveau {n}.', { n: s.niveau }));
    memory.skin = skin = id;
    backdrop = null;
    save();
    invalidate();
    for (const b of box.querySelectorAll('[data-skin]')) {
      const on = b.dataset.skin === id;
      b.setAttribute('aria-pressed', String(on));
      if (!b.hasAttribute('aria-disabled')) b.querySelector('small').textContent = t(on ? 'Porté' : 'Disponible');
    }
  }
  function help() {
    // La partie en cours est comprise dans les chiffres affichés.
    const s = M.count(memory.stats, g);
    const row = (a, b) => `<div><dt>${esc(t(a))}</dt><dd>${esc(b)}</dd></div>`;
    sheet(
      t('Règles et statistiques'),
      `<ul class="jx-regles">${[
        'Glisse une des trois pièces sur le ciel. Tu peux aussi la toucher, puis toucher sa place.',
        'Une ligne ou une colonne complète se vide. Plusieurs d’un coup rapportent bien plus.',
        'Vider encore dans les trois coups suivants fait monter le combo, qui multiplie les points.',
        'Un ciel entièrement dégagé donne 150 points de plus.',
        'En Classique et en Zen, les trois pièces tirées peuvent toujours être posées, dans le bon ordre.',
      ]
        .map((x) => `<li>${esc(t(x))}</li>`)
        .join('')}</ul>
      <dl class="jx-modes-aide">${modes.map(([, a, b]) => `<div><dt>${esc(t(a))}</dt><dd>${esc(t(b))}</dd></div>`).join('')}</dl>
      <p class="jx-note jx-clavier">${esc(q('.jx-touches').textContent)}</p>
      <h4>${esc(t('Tes statistiques'))}</h4><dl class="jx-stats">${
        row('Record en Classique', number(s.best)) + row('Parties', number(s.games)) + row('Lignes', number(s.lines)) +
        row('Pièces posées', number(s.pieces)) + row('Meilleur combo', '×' + number(s.top)) + row('Ciels dégagés', number(s.skies))
      }</dl><p class="jx-note">${esc(t('Tout reste sur cet appareil.'))}</p>`,
      'aide',
    );
  }
  function share() {
    const mode = t(modes.find(([id]) => id === g.mode)[1]);
    const text = tr('{jeu}, {mode} : {score} points, {lines}, meilleur combo ×{n}.', { jeu: 'Blockrun', mode, score: number(g.score), lines: lineText(g.lines), n: g.top });
    send(text);
  }
  function send(text) {
    if (home() || draft.disabled || draft.readOnly || !draft.offsetParent) return hint(t('Ouvre d’abord une discussion, puis reviens partager ton score.'));
    hideSheet();
    leave(() => {
      // Le brouillon déjà écrit est gardé. Rien ne part tant que la personne n'envoie pas.
      draft.value = (draft.value.trim() ? draft.value.trimEnd() + ' ' : '') + text;
      draft.dispatchEvent(new Event('input', { bubbles: true }));
      draft.focus();
      draft.setSelectionRange(draft.value.length, draft.value.length);
    });
  }
  function clicked(e) {
    const b = e.target.closest('button');
    if (!b || !box.contains(b)) {
      if (e.target.matches?.('.jx-feuille') && e.target.dataset.kind !== 'fin') closeSheet();
      return;
    }
    if (b.dataset.mode) {
      if (b.dataset.mode !== g.mode) choose(b.dataset.mode);
      return;
    }
    if (b.dataset.skin) return wear(b.dataset.skin);
    const act = {
      fermer: () => leave(),
      jouer: toGame,
      snake: toSnake,
      retour() {
        hideSheet();
        toRoom();
      },
      son() {
        memory.muted = !memory.muted;
        save();
        if (g) refresh();
        refreshSound();
        if (!memory.muted) sounds.lines(1, 1);
      },
      habits: wardrobe,
      aide: help,
      feuille: closeSheet,
      annuler: undoMove,
      nouvelle() {
        if (g.moves < 3 || g.over) return restart();
        sheet(
          t('Recommencer ?'),
          `<p class="jx-note">${esc(t('La partie en cours sera comptée dans tes statistiques, puis effacée.'))}</p><div class="jx-suite"><button type="button" class="jx-fort" data-jx="feuille">${esc(t('Continuer ma partie'))}</button><button type="button" data-jx="rejouer">${esc(t('Nouvelle partie'))}</button></div>`,
          'question',
        );
      },
      rejouer() {
        hideSheet();
        restart();
      },
      partager: share,
    }[b.dataset.jx];
    act?.();
  }

  // skins : id, nom (français, à passer dans KumoI18n.t) et niveau requis, pour la page Niveaux.
  return Object.freeze({ open, button, skins: M.skins, get active() { return !!box; } });
})();
