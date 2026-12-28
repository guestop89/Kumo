'use strict';
// Kumo vivant : petites animations et confort de lecture. Tout se passe sur cet appareil,
// rien n'est envoyé au serveur en dehors des actions habituelles (réagir, ouvrir un salon).
const KumoVivant = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, values) => t(s).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const root = document.documentElement;
  const on = () => KumoThemes.motion();
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const spring = 'cubic-bezier(.2,1.5,.4,1)',
    ease = 'cubic-bezier(.2,.8,.3,1)';
  const move = (el, frames, duration, easing = 'ease-out', more = {}) =>
    el && on() ? el.animate(frames, { duration, easing, ...more }) : null;

  // Les effets festifs (confettis, mots magiques) ont leur propre réglage, gardé sur l'appareil.
  const store = 'kumo.fete';
  const festive = () => {
    try {
      return localStorage.getItem(store) !== 'non';
    } catch {
      return true;
    }
  };
  function setFestive(value) {
    try {
      localStorage.setItem(store, value ? 'oui' : 'non');
    } catch {
      /* Stockage refusé : le réglage vaut pour cette page. */
    }
  }

  // ---- Ciel : une couche au-dessus de tout, fenêtres comprises, qui laisse passer les clics.
  const limit = 90;
  let sky = null,
    covered = false,
    flying = 0;
  function heaven() {
    if (!sky) {
      sky = document.createElement('div');
      sky.id = 'kv-ciel';
      sky.setAttribute('aria-hidden', 'true');
      if (sky.showPopover) sky.popover = 'manual';
      document.body.append(sky);
    }
    if (sky.showPopover) {
      // Une fenêtre ouverte entre-temps passe devant : on remonte la couche.
      if (covered && sky.matches(':popover-open')) sky.hidePopover();
      if (!sky.matches(':popover-open')) sky.showPopover();
      covered = false;
    }
    return sky;
  }
  const svg = (box, body) => `<svg viewBox="0 0 ${box} ${box}">${body}</svg>`;
  const shapes = {
    dot: (c) => svg(10, `<circle cx="5" cy="5" r="4.5" fill="${c}"/>`),
    strip: (c) => svg(10, `<rect x="2.5" width="5" height="10" rx="1" fill="${c}"/>`),
    star: (c) => svg(20, `<path fill="${c}" d="M10 0l2.600 7.4L20 10l-7.4 2.6L10 20l-2.6-7.4L0 10l7.400-2.6Z"/>`),
    heart: (c) => svg(20, `<path fill="${c}" d="M10 18.5C2 12.500.500 9 .5 6a4.900 4.9 0 0 1 9.5-1.7A4.900 4.9 0 0 1 19.5 6c0 3-1.5 6.5-9.5 12.5Z"/>`),
    ring: (c) => svg(20, `<circle cx="10" cy="10" r="8.5" fill="none" stroke="${c}" stroke-width="1.8"/>`),
    seed: () => svg(20, '<path fill="#4a2617" stroke="#ffd9c4" stroke-width="1.2" d="M10 1C15 8 15.5 18 10 19 4.5 18 5 8 10 1Z"/>'),
    slice: () => svg(24, '<path fill="#2f7d3a" d="M1 6a11 11 0 0 0 22 0Z"/><path fill="#eef6cf" d="M2.600 6a9.400 9.4 0 0 0 18.8 0Z"/><path fill="#ee3f4a" d="M4 6a8 8 0 0 0 16 0Z"/><path fill="#3a1a12" d="M8 8l.8 2M12 9v2M16 8l-.8 2" stroke="#3a1a12" stroke-width="1.3" stroke-linecap="round"/>'),
    moon: (c) => svg(20, `<path fill="${c}" d="M12.500 1.5A8.800 8.8 0 1 0 18.5 13 7.3 7.3 0 0 1 12.5 1.5Z"/>`),
    planet: (c) => svg(24, `<circle cx="12" cy="12" r="6.5" fill="${c}"/><ellipse cx="12" cy="12" rx="11" ry="3.2" fill="none" stroke="#fff" stroke-width="1.5" opacity=".8" transform="rotate(-18 12 12)"/>`),
    comet: (c) => svg(40, `<path fill="${c}" opacity=".45" d="M38 36 12 8a6 6 0 0 0-6 6Z"/><circle cx="9" cy="10" r="6" fill="#e4fffc"/>`),
    cloud: (c) => svg(32, `<path fill="${c}" d="M9 25a7 7 0 0 1-.7-13.9A9 9 0 0 1 25 12.3 6.5 6.5 0 0 1 24 25Z"/>`),
    balloon: (c) => svg(32, `<path fill="${c}" d="M16 1c6 0 9.5 4.5 9.5 10S21 23 16 23 6.5 16.5 6.5 11 10 1 16 1Z"/><path fill="#fff" opacity=".45" d="M12 5c-2.2 1.4-3 3.6-2.8 6 1-2.8 2-4.4 4.6-5.6Z"/><path d="M16 23v8" stroke="#fff9" stroke-width="1"/>`),
  };
  function drop(html, size, frames, options) {
    if (flying >= limit) return;
    const el = document.createElement('i');
    el.style.width = el.style.height = size + 'px';
    el.innerHTML = html;
    heaven().append(el);
    flying++;
    const done = () => {
      el.remove();
      flying--;
    };
    const run = el.animate(frames, { fill: 'both', ...options });
    run.onfinish = run.oncancel = done;
  }
  const at = (x, y, size = 1, turn = 0) => `translate(${x}px,${y}px) scale(${size}) rotate(${turn}deg)`;
  const middle = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2, Math.max(r.width, r.height)];
  };
  // Gerbe qui part d'un point, ralentit puis retombe un peu.
  function burst(x, y, { shape = 'dot', colors = ['#ffd76b'], count = 12, reach = 60, size = 9, fall = 26, time = 800 } = {}) {
    if (!on() || document.hidden) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand(-0.35, 0.35),
        far = reach * rand(0.55, 1.1),
        s = size * rand(0.65, 1.2),
        kind = Array.isArray(shape) ? pick(shape) : shape;
      const px = x - s / 2,
        py = y - s / 2,
        turn = rand(-220, 220);
      drop(
        shapes[kind](pick(colors)),
        s,
        [
          { transform: at(px, py, 0.2), opacity: 1 },
          { transform: at(px + Math.cos(a) * far, py + Math.sin(a) * far, 1, turn * 0.6), opacity: 1, offset: 0.55, easing: 'ease-in' },
          { transform: at(px + Math.cos(a) * far * 1.12, py + Math.sin(a) * far + fall, 0.5, turn), opacity: 0 },
        ],
        { duration: time * rand(0.8, 1.15), easing: 'cubic-bezier(.1,.8,.3,1)' },
      );
    }
  }
  // Un émoji lancé depuis un bouton : le même que celui choisi, texte ou image.
  function toss(x, y, html, count = 6) {
    if (!on() || document.hidden) return;
    for (let i = 0; i < count; i++) {
      const s = rand(14, 22),
        dx = rand(-46, 46);
      drop(
        `<span style="font-size:${s * 0.9}px">${html}</span>`,
        s,
        [
          { transform: at(x - s / 2, y - s / 2, 0.4), opacity: 0 },
          { transform: at(x - s / 2 + dx * 0.5, y - rand(24, 46), 1.1, dx), opacity: 1, offset: 0.35 },
          { transform: at(x - s / 2 + dx, y - rand(66, 104), 0.7, dx * 1.6), opacity: 0 },
        ],
        { duration: rand(700, 1050), delay: i * 32, easing: 'ease-out' },
      );
    }
  }
  // Effets d'envoi, débloqués par les emblèmes de niveau.
  function trail(kind, x, y) {
    if (!on() || document.hidden) return;
    const rise = { reach: 74, fall: -46, time: 1000 };
    const looks = {
      nuages: { ...rise, shape: 'cloud', colors: ['#fff', '#dfe8ff', '#cfe0ff'], count: 9, size: 24 },
      etoiles: { shape: 'star', colors: ['#ffd76b', '#fff3c4', '#ffb84a'], count: 14, reach: 84, size: 13, time: 1000 },
      lunes: { ...rise, shape: ['moon', 'moon', 'star'], colors: ['#ffe9b0', '#dfe4ff'], count: 10, size: 19 },
      planetes: { shape: 'planet', colors: ['#ff9a6b', '#8fb8ff', '#b99bff', '#7be0a4'], count: 8, reach: 96, size: 26, time: 1300 },
      constellation: { shape: ['star', 'ring', 'dot'], colors: ['#fff', '#d9cdff', '#b9a2ff'], count: 18, reach: 110, size: 12, fall: 4, time: 1500 },
      aurore: { ...rise, shape: 'strip', colors: ['#7df0b4', '#58e0c6', '#a68cff'], count: 18, reach: 88, size: 17 },
      galaxie: { shape: ['star', 'planet', 'ring', 'moon'], colors: ['#ffd36b', '#ff8fc7', '#b9a2ff', '#8fe6ff'], count: 24, reach: 130, size: 18, time: 1500 },
    };
    if (looks[kind]) burst(x, y, looks[kind]);
    if (kind === 'comete' || kind === 'galaxie') {
      const dx = -Math.min(420, x * 0.6),
        dy = -Math.min(300, y * 0.5);
      drop(shapes.comet('#a8fff6'), 58, [{ transform: at(x - 29, y - 29, 0.4), opacity: 0 }, { transform: at(x - 29 + dx * 0.3, y - 29 + dy * 0.42, 1), opacity: 1, offset: 0.3 }, { transform: at(x - 29 + dx, y - 29 + dy, 0.5), opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.3,.1,.5,1)' });
    }
  }
  // Le changement s'ouvre en cercle depuis le point touché.
  function reveal(change, from) {
    if (!on() || !from || !document.startViewTransition) return change();
    const [x, y] = from,
      far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('kv-reveal');
    const view = document.startViewTransition(change);
    view.ready
      .then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'cubic-bezier(.3,.7,.3,1)', pseudoElement: '::view-transition-new(root)' }))
      .catch(() => {});
    view.finished.catch(() => {}).then(() => root.classList.remove('kv-reveal'));
  }
  // Cérémonie d'un nouvel emblème.
  function crown(el) {
    if (!el) return;
    const [x, y] = middle(el);
    burst(x, y, { shape: ['star', 'star', 'strip', 'dot'], colors: party, count: 40, reach: 210, size: 15, fall: 70, time: 1700 });
    for (let i = 0; i < 3; i++) drop(shapes.ring('#ffe08a'), 80, [{ transform: at(x - 40, y - 40, 0.6), opacity: 0.9 }, { transform: at(x - 40, y - 40, 5), opacity: 0 }], { duration: 1300, delay: i * 200, easing: 'ease-out' });
  }
  const party = ['#ff6b8b', '#ffd35c', '#6fd3ff', '#8f7bff', '#7be0a4', '#ff9d5c'];
  // Scènes plein écran, brèves : elles ne bloquent ni la lecture ni l'écriture.
  const scenes = {
    confetti() {
      for (let i = 0; i < 54; i++) {
        const left = i % 2,
          s = rand(7, 13),
          x = left ? -10 : innerWidth + 10,
          dx = (left ? 1 : -1) * rand(0.1, 0.62) * innerWidth,
          top = rand(0.08, 0.5) * innerHeight;
        drop(
          shapes[pick(['strip', 'strip', 'dot', 'star'])](pick(party)),
          s,
          [
            { transform: at(x, innerHeight * 0.86, 1), opacity: 1 },
            { transform: at(x + dx * 0.8, top, 1, rand(200, 500)), opacity: 1, offset: 0.36, easing: 'cubic-bezier(.5,0,.8,.6)' },
            { transform: at(x + dx, innerHeight * 1.05, 1, rand(700, 1300)), opacity: 0.9 },
          ],
          { duration: rand(1900, 3000), delay: rand(0, 260), easing: 'cubic-bezier(.1,.75,.4,1)' },
        );
      }
    },
    hearts() {
      for (let i = 0; i < 22; i++) {
        const s = rand(14, 34),
          x = rand(0.06, 0.94) * innerWidth,
          sway = rand(-50, 50);
        drop(
          shapes.heart(pick(['#ff6b8b', '#ff8fb0', '#ff5470', '#ffb3c7'])),
          s,
          [
            { transform: at(x, innerHeight + 30, 0.5), opacity: 0 },
            { transform: at(x + sway, innerHeight * 0.62, 1, sway / 3), opacity: 1, offset: 0.35 },
            { transform: at(x - sway, innerHeight * rand(0.05, 0.3), 0.9, -sway / 3), opacity: 0 },
          ],
          { duration: rand(2200, 3400), delay: rand(0, 700), easing: 'ease-out' },
        );
      }
    },
    balloons() {
      for (let i = 0; i < 13; i++) {
        const s = rand(46, 84),
          x = rand(0.02, 0.94) * innerWidth,
          sway = rand(-36, 36);
        drop(
          shapes.balloon(pick(party)),
          s,
          [
            { transform: at(x, innerHeight + 20, 1, -5) },
            { transform: at(x + sway, innerHeight * 0.45, 1, 6), offset: 0.5 },
            { transform: at(x, -110, 1, -5) },
          ],
          { duration: rand(3200, 4800), delay: rand(0, 900), easing: 'linear' },
        );
      }
      scenes.confetti();
    },
    fireworks() {
      for (let i = 0; i < 5; i++)
        setTimeout(
          () => {
            const c = pick(party);
            burst(rand(0.15, 0.85) * innerWidth, rand(0.14, 0.5) * innerHeight, { shape: ['star', 'dot'], colors: [c, '#fff6d8'], count: 17, reach: 120, size: 12, fall: 46, time: 1300 });
          },
          i * 330,
        );
    },
  };
  // Mots magiques, reconnus dans le texte déjà affiché.
  const words = [
    ['balloons', /joyeux anniv|bon anniv|happy birthday|feliz cumple|с дн[её]м рождения|生日快乐|誕生日おめでとう/i],
    ['fireworks', /bonne ann[ée]e|happy new year|feliz a[ñn]o|с новым годом|新年快乐|あけまして/i],
    ['confetti', /(^|\s)(f[ée]licitations?|bravo|congrats|congratulations|felicidades|поздравляю|恭喜|おめでとう|gg)(\s|!|$)/i],
    ['hearts', /^\s*(?:(?:❤️?|💕|💖|💗|💞|💓|🩷|💜|💙|💛|🧡|💚|🫶)\s*){1,8}$/u],
  ];
  let lastScene = 0;
  function magic(text) {
    if (!text || text.length > 300 || !on() || !festive() || document.hidden || me()?.status === 'busy') return;
    const hit = words.find(([, re]) => re.test(text));
    if (!hit || Date.now() - lastScene < 4000) return;
    lastScene = Date.now();
    scenes[hit[0]]();
  }

  // ---- Badges : chacun a son caractère. Le dessin bouge dans son disque.
  const C = '20px 20px';
  const acts = {
    age: [[{ rotate: '0deg' }, { rotate: '-200deg' }, { rotate: '-180deg' }, { rotate: '-360deg' }], 900, { shape: 'dot', colors: ['#ffe08a', '#fff'] }],
    admin: [[{ translate: '0 0' }, { translate: '0 -9px', rotate: '-12deg' }, { translate: '0 0', rotate: '8deg' }, { translate: '0 -3px' }, { translate: '0 0' }], 850, { shape: 'star', colors: ['#ffd36b', '#fff1b8', '#ffb04a'], count: 16 }],
    moderator: [[{ scale: 1 }, { scale: 1.3 }, { scale: 0.94 }, { scale: 1 }], 620, { shape: 'ring', colors: ['#8fd0ff', '#c9ecff'], count: 7, size: 13 }],
    beta: [[{ rotate: '0deg' }, { rotate: '-22deg' }, { rotate: '20deg' }, { rotate: '-14deg' }, { rotate: '8deg' }, { rotate: '0deg' }], 800, { shape: ['ring', 'dot'], colors: ['#8af0c8', '#b9ffe2', '#7fd8ff'], fall: -40 }],
    og: [[{ rotate: '0deg', scale: 1 }, { rotate: '200deg', scale: 1.25 }, { rotate: '360deg', scale: 1 }], 800, { shape: 'star', colors: ['#ffe08a', '#c7b2ff', '#fff'], count: 14 }],
    newyear: [[{ scale: 1 }, { scale: 0.6 }, { scale: 1.32 }, { scale: 1 }], 700, { shape: ['star', 'strip', 'dot'], colors: party, count: 22, reach: 84 }],
    createur: [[{ translate: '0 0', rotate: '0deg' }, { translate: '-6px 3px', rotate: '-18deg' }, { translate: '6px -2px', rotate: '16deg' }, { translate: '-3px 1px', rotate: '-8deg' }, { translate: '0 0', rotate: '0deg' }], 850, { shape: 'dot', colors: party, count: 16 }],
    traducteur: [[{ scale: '1 1' }, { scale: '-1 1' }, { scale: '1 1' }], 750, { shape: 'dot', colors: ['#8fd0ff', '#fff'] }],
    // Le petit insecte file hors du disque et revient de l'autre côté.
    chasseur: [[{ translate: '0 0' }, { translate: '-3px 0', offset: 0.12 }, { translate: '44px -5px', offset: 0.45 }, { translate: '-44px 5px', offset: 0.46 }, { translate: '3px 0', offset: 0.86 }, { translate: '0 0' }], 1000, { shape: 'dot', colors: ['#bff08a', '#7fc95a'], count: 8 }],
    entraide: [[{ scale: 1 }, { scale: 1.28 }, { scale: 0.95 }, { scale: 1.22 }, { scale: 1 }], 780, { shape: 'heart', colors: ['#ff8fb0', '#ff5f86', '#ffd0dc'], count: 11, size: 11, fall: -34 }],
  };
  const flagColors = { fr: ['#23408e', '#fff', '#e1373f'], it: ['#1f8f4e', '#fff', '#d3353f'], de: ['#33333a', '#d8232a', '#f7c933'], es: ['#c8202f', '#fcc62e'], pt: ['#1b7345', '#d6262e', '#f8d243'], uk: ['#2b6fd0', '#ffd93b'], ja: ['#fff', '#c9213b'], ru: ['#fff', '#2650a8', '#d62f35'] };
  const feats = { shape: ['star', 'dot'], colors: ['#ffe08a', '#fff', '#a9c8ff'], count: 13 };
  function dance(art, id, code) {
    if (!art || !on()) return;
    const [x, y, size] = middle(art);
    const reach = Math.max(34, Math.min(110, size * 1.15));
    if (art.classList.contains('pr-flag')) {
      // Le drapeau claque au vent.
      move(art, [0, 13, -10, 6, 0].map((s, i) => ({ transform: `perspective(200px) rotateY(${s * 2.4}deg) skewY(${s * 0.8}deg) scale(${i && i < 4 ? 1.12 : 1})` })), 820, 'ease-in-out');
      return burst(x, y, { shape: 'strip', colors: flagColors[code] || party, count: 13, reach, size: 8 });
    }
    const [frames, time, spray] = acts[id] || [[{ rotate: '0deg', scale: 1 }, { rotate: '-14deg', scale: 1.2 }, { rotate: '11deg', scale: 1.12 }, { rotate: '0deg', scale: 1 }], 640, feats];
    const coin = art.classList.contains('pr-coin');
    if (coin) {
      // Le premier élément est le fond du disque : seul le dessin s'anime dessus.
      for (const part of [...art.children].slice(1)) {
        part.style.transformBox = 'view-box';
        part.style.transformOrigin = C;
        move(part, frames, time, 'ease-in-out');
      }
      move(art, [{ transform: 'scale(1)' }, { transform: 'scale(.86)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 520, spring);
    } else move(art, frames, time, 'ease-in-out');
    burst(x, y, { ...spray, reach, size: Math.max(7, Math.min(spray.size || 10, size / 3)) });
  }
  const badgeId = (el) => el.dataset.achievement || el.dataset.gallery || '';
  const codeOf = (el) => el.closest('dialog')?.dataset.langue || person(Number(el.dataset.owner))?.langue || me()?.langue;
  let passing = false;
  document.addEventListener(
    'click',
    (e) => {
      if (passing || !on() || !(e.target instanceof Element)) return;
      const small = e.target.closest('.pr-badge');
      if (small) {
        const art = small.querySelector('svg');
        dance(art, badgeId(small), codeOf(small));
        // La collection s'ouvre juste après le numéro du badge. Au doigt, le premier appui montre son nom.
        if (e.defaultPrevented) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        setTimeout(() => {
          if (!small.isConnected) return;
          passing = true;
          small.click();
          passing = false;
        }, 430);
        return;
      }
      const tile = e.target.closest('[data-achievement]');
      if (tile) {
        // La grande médaille vient d'être redessinée : elle joue aussi.
        const id = badgeId(tile);
        dance(tile.querySelector('svg'), id, codeOf(tile));
        requestAnimationFrame(() => dance(tile.closest('dialog')?.querySelector('.pf-medal svg'), id, codeOf(tile)));
        return;
      }
      const medal = e.target.closest('.pf-medal, .pr-medal, .pr-crest, .pr-level, .pr-next');
      if (medal) {
        const now = medal.closest('dialog')?.querySelector('[data-achievement][aria-pressed=true]');
        return dance(medal.querySelector('svg'), now ? badgeId(now) : '', codeOf(now || medal));
      }
      const fire = e.target.closest('.pr-fire svg, .pr-flame');
      if (fire) {
        const [x, y, size] = middle(fire);
        move(fire, [{ transform: 'scale(1)' }, { transform: 'scale(.9,1.2)' }, { transform: 'scale(1.12,.92)' }, { transform: 'scale(1)' }], 620, 'ease-in-out');
        return burst(x, y, { shape: 'dot', colors: ['#ffd36b', '#ff9a3d', '#ff5a2a'], count: 16, reach: size * 0.7, size: 7, fall: -70, time: 1000 });
      }
      const hearts = e.target.closest('.pf-hearts');
      if (hearts) {
        const [x, y] = middle(hearts);
        move(hearts, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(.95)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 700);
        burst(x, y, { shape: 'heart', colors: ['#ff6b8b', '#ff9db4'], count: 9, reach: 40, size: 10, fall: -36 });
      }
    },
    true,
  );

  // ---- Boutons : l'icône fait un geste lié à son action.
  const swing = [0, 17, -14, 9, -5, 0].map((a) => ({ transform: `rotate(${a}deg)` }));
  const turn = (a) => [{ transform: 'rotate(0)' }, { transform: `rotate(${a}deg)` }];
  const gestures = {
    quiet: [swing, 640],
    settings: [turn(180), 520],
    'kg-settings': [turn(180), 520],
    update: [turn(360), 700],
    'add-server': [turn(180), 420],
    pinned: [[{ transform: 'translateY(-6px) rotate(-16deg)' }, { transform: 'translateY(2px)' }, { transform: 'none' }], 380],
    pin: [[{ transform: 'translateY(-6px) rotate(-16deg)' }, { transform: 'translateY(2px)' }, { transform: 'none' }], 380],
    members: [[{ transform: 'scale(.8)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], 380],
    'dm-call': [swing, 560],
    search: [[{ transform: 'none' }, { transform: 'translate(-2px,2px) rotate(-14deg)' }, { transform: 'translate(2px,-2px) rotate(10deg)' }, { transform: 'none' }], 460],
    emoji: [[{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-24deg) scale(1.2)' }, { transform: 'rotate(18deg) scale(1.15)' }, { transform: 'none' }], 460],
    file: [turn(90), 320],
    mic: [[{ transform: 'scale(.8)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], 340],
    sound: [[{ transform: 'scale(.8)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], 340],
    activity: [[{ transform: 'scaleY(1)' }, { transform: 'scaleY(.4)' }, { transform: 'scaleY(1.25)' }, { transform: 'none' }], 480],
  };
  let homeHits = 0,
    homeTimer;
  document.addEventListener('click', (e) => {
    if (!on() || !(e.target instanceof Element)) return;
    const el = e.target.closest('[data-act]');
    const act = el?.dataset.act;
    if (gestures[act]) {
      // Le bandeau est souvent redessiné par l'action : on vise le bouton qui le remplace.
      requestAnimationFrame(() => {
        const live = el.isConnected ? el : document.querySelector(`[data-act="${CSS.escape(act)}"]`);
        move(live?.querySelector('svg'), ...gestures[act], ease);
      });
    }
    if (act === 'server' || act === 'inbox')
      requestAnimationFrame(() => move(document.querySelector('#servers .tile.selected'), [{ transform: 'scale(.86)' }, { transform: 'scale(1.09)' }, { transform: 'none' }], 360, ease));
    if (act === 'inbox') {
      // Cinq appuis rapides sur le nuage de Kumo : il pleut des nuages.
      clearTimeout(homeTimer);
      homeTimer = setTimeout(() => (homeHits = 0), 900);
      if (++homeHits >= 5) {
        homeHits = 0;
        for (let i = 0; i < 26; i++) {
          const s = rand(22, 58),
            x = rand(0, innerWidth);
          drop(shapes.cloud(pick(['#fff', '#dfe8ff', '#ffe3f1', '#cfe0ff'])), s, [{ transform: at(x, -70) }, { transform: at(x + rand(-60, 60), innerHeight + 30, 1, rand(-30, 30)) }], { duration: rand(1900, 3600), delay: rand(0, 900), easing: 'ease-in' });
        }
      }
    }
    // Copier : le bouton confirme sur place.
    const copy = e.target.closest('[data-act=copy], [data-pc=copy], [data-copy]');
    if (copy) move(copy, [{ transform: 'scale(1)' }, { transform: 'scale(.92)' }, { transform: 'scale(1.05)' }, { transform: 'none' }], 320, ease);
  });

  // ---- Fenêtres
  function opened(box) {
    covered = true;
    if (!on()) return;
    const parts = box.querySelectorAll('.pc-top, .pc-title, .pc-meta, .pc-body > .pr-badges, .pc-body > .pf-badges, .pc-acts, .pc-bio, .pc-facts, .pc-note');
    if (parts.length) {
      parts.forEach((el, i) => move(el, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 300, ease, { delay: 50 + i * 38, fill: 'backwards' }));
      const [back, front] = ['back', 'front'].map((k) => box.querySelector('.kf-art.kf-' + k));
      move(back, [{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], 520, ease);
      move(front, [{ opacity: 0, translate: '0 -14px' }, { opacity: 1, translate: '0 0' }], 460, ease);
      move(box.querySelector('.kf-ring'), [{ opacity: 0, transform: 'scale(.8) rotate(-14deg)' }, { opacity: 1, transform: 'none' }], 520, spring);
    }
    if (getComputedStyle(box).animationName === 'none')
      move(box, [{ opacity: 0, transform: 'translateY(10px) scale(.975)' }, { opacity: 1, transform: 'none' }], 230, ease);
  }
  new MutationObserver((list) => {
    for (const { target } of list) if (target.localName === 'dialog' && target.open) opened(target);
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });

  // Cadres : profondeur sous le pointeur, et une surprise au clic.
  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || !on()) return;
      const card = e.target instanceof Element && e.target.closest('.pc-framed');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--kx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
      card.style.setProperty('--ky', Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)).toFixed(2));
    },
    { passive: true },
  );
  document.addEventListener('click', (e) => {
    const hit = e.target instanceof Element && e.target.closest('.kf-hit');
    if (!hit || !on()) return;
    const card = hit.closest('.pc-card'),
      back = card.querySelector('.kf-back'),
      front = card.querySelector('.kf-front');
    const [x, y] = e.detail ? [e.clientX, e.clientY] : middle(hit);
    if (hit.dataset.frame === 'cloudcat') {
      move(front, [{ translate: '0 0' }, { translate: '0 5px', scale: '1.01 .985' }, { translate: '0 -11px', scale: '.995 1.015' }, { translate: '0 0', scale: '1 1' }], 520, 'ease-in-out');
      burst(x, y, { shape: ['slice', 'seed', 'seed'], count: 15, reach: 96, size: 19, fall: 90, time: 1200 });
    } else if (hit.dataset.frame === 'eclipse') {
      move(back, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.75)' }, { filter: 'brightness(1)' }], 1100, 'ease-in-out');
      const [cx, cy] = middle(hit);
      for (let i = 0; i < 3; i++)
        drop(shapes.ring('#ffcf8a'), 60, [{ transform: at(cx - 30, cy - 30, 1.1), opacity: 0.75 }, { transform: at(cx - 30, cy - 30, 4.6), opacity: 0 }], { duration: 1300, delay: i * 210, easing: 'ease-out' });
    } else {
      move(back, [{ rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '2deg' }, { rotate: '0deg' }], 1000, 'ease-in-out');
      const r = hit.getBoundingClientRect();
      for (let i = 0; i < 4; i++) {
        const sx = r.left + rand(0, r.width * 0.5),
          sy = r.top - rand(0, 30);
        drop(shapes.star('#fff'), rand(9, 15), [{ transform: at(sx, sy, 0.3), opacity: 0 }, { transform: at(sx + 60, sy + 26, 1, 60), opacity: 1, offset: 0.3 }, { transform: at(sx + 210, sy + 92, 0.3, 200), opacity: 0 }], { duration: rand(800, 1200), delay: i * 170, easing: 'ease-out' });
      }
    }
  });

  // ---- Niveaux, quêtes, succès
  function note(card, event) {
    if (!on()) return;
    const art = card.querySelector('svg');
    if (!art) return;
    const big = event.kind === 'level';
    move(art, [{ transform: 'scale(0) rotate(-160deg)' }, { transform: `scale(${big ? 1.4 : 1.2}) rotate(12deg)`, offset: 0.6 }, { transform: 'none' }], big ? 760 : 520, ease);
    requestAnimationFrame(() => {
      const [x, y] = middle(art);
      const looks = {
        level: { shape: ['star', 'star', 'dot'], colors: ['#ffe08a', '#fff', '#b9a4ff', '#8fd0ff'], count: 26, reach: 120, size: 13, time: 1200 },
        quest: { shape: 'dot', colors: ['#8af0c8', '#fff'], count: 12, reach: 56 },
        feat: { shape: ['star', 'strip'], colors: party, count: 18, reach: 84, size: 11 },
        flame: { shape: 'dot', colors: ['#ffd36b', '#ff7a2e'], count: 15, reach: 60, fall: -60 },
        badge: { shape: ['star', 'strip'], colors: party, count: 20, reach: 90, size: 11 },
      };
      burst(x, y, looks[event.kind]);
      if (!big) return;
      for (let i = 0; i < 2; i++)
        drop(shapes.ring('#ffe08a'), 40, [{ transform: at(x - 20, y - 20, 0.5), opacity: 0.9 }, { transform: at(x - 20, y - 20, 4.8), opacity: 0 }], { duration: 900, delay: i * 170, easing: 'ease-out' });
      // Le numéro roule de l'ancien niveau au nouveau, sans changer le texte lu par un lecteur d'écran.
      const title = card.querySelector('strong');
      move(title, [{ transform: 'translateY(13px)', opacity: 0 }, { transform: 'translateY(-3px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 520, ease, { delay: 260, fill: 'backwards' });
    });
  }
  // Un gain d'XP monte doucement au-dessus de ton nom.
  function gain(before, after) {
    const won = after - before;
    const face = document.querySelector('#account .avatar');
    if (!(won > 0) || !face?.offsetWidth || !on() || document.hidden) return;
    const [x, y] = middle(face);
    drop(`<span class="kv-xp">+${KumoProgress.number(won)} XP</span>`, 0, [{ transform: at(x - 16, y - 22, 0.6), opacity: 0 }, { transform: at(x - 16, y - 46, 1), opacity: 1, offset: 0.2 }, { transform: at(x - 16, y - 54, 1), opacity: 1, offset: 0.75 }, { transform: at(x - 16, y - 76, 0.9), opacity: 0 }], { duration: 1700, easing: 'ease-out' });
  }

  // ---- Messages
  const box = $('#messages');
  let shown = null,
    known = new Set();
  const people = (el) => new Map([...el.querySelectorAll('.react[data-emoji]')].map((b) => [b.dataset.emoji, [Number(b.lastChild.textContent), b.classList.contains('mine')]]));
  new MutationObserver((list) => {
    if (!data || home()) {
      shown = null;
      return;
    }
    const added = [],
      gone = new Map();
    for (const m of list) {
      for (const el of m.removedNodes) if (el.classList?.contains('msg')) gone.set(el.dataset.mid, el);
      for (const el of m.addedNodes) if (el.classList?.contains('msg') && el.isConnected) added.push(el);
    }
    const ids = new Set([...box.querySelectorAll(':scope > .msg')].map((el) => el.dataset.mid));
    const same = shown === cid,
      before = known;
    shown = cid;
    known = ids;
    if (!same || !on()) return;
    const fresh = added.filter((el) => !before.has(el.dataset.mid));
    // Un envoi confirmé remplace sa version locale : il ne rejoue pas son arrivée.
    let confirmed = [...gone.keys()].filter((id) => id.startsWith('local-')).length;
    if (fresh.length <= 4)
      for (const el of fresh) {
        const own = el.classList.contains('own');
        if (own && !el.classList.contains('sending') && confirmed-- > 0) continue;
        move(
          el,
          own
            ? [{ opacity: 0, transform: 'translateY(22px) scale(.985)' }, { opacity: 1, transform: 'none' }]
            : [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }],
          own ? 240 : 300,
          ease,
        );
        if (!own) {
          move(el.querySelector('.avatar'), [{ transform: 'scale(.6)' }, { transform: 'scale(1.08)' }, { transform: 'none' }], 380, ease);
          const m = findMsg(el.dataset.mid);
          if (m && Date.now() - m.time < 15000) magic(m.text);
        }
      }
    // Réactions : seule celle qui vient de changer saute.
    for (const el of added) {
      const old = gone.get(el.dataset.mid);
      if (!old) continue;
      const past = people(old);
      for (const b of el.querySelectorAll('.react[data-emoji]')) {
        const n = Number(b.lastChild.textContent),
          [was = 0, mine = false] = past.get(b.dataset.emoji) || [];
        if (n === was) continue;
        move(b, n > was ? [{ transform: 'scale(.5)' }, { transform: 'scale(1.22)' }, { transform: 'none' }] : [{ transform: 'scale(1.1)' }, { transform: 'scale(.9)' }, { transform: 'none' }], 380, ease);
        if (n > was && b.classList.contains('mine') && !mine) {
          const [x, y] = middle(b.firstChild);
          toss(x, y, b.firstChild.innerHTML);
        }
      }
    }
  }).observe(box, { childList: true });
  // Un message supprimé se referme au lieu de disparaître d'un coup.
  function leave(el) {
    if (!on() || !el.classList.contains('msg') || el.classList.contains('sending') || shown !== cid || document.hidden) return el.remove();
    const h = el.offsetHeight;
    delete el.kumoKey;
    el.inert = true;
    el.removeAttribute('id');
    el.style.overflow = 'hidden';
    move(el, [{ height: h + 'px', opacity: 1 }, { height: h * 0.9 + 'px', opacity: 0, transform: 'translateX(18px)', offset: 0.45 }, { height: 0, paddingBlock: 0, marginTop: 0, opacity: 0 }], 330, ease).onfinish = () => el.remove();
  }
  // L'avion en papier décolle, le suivant arrive.
  function sent(text) {
    const plane = document.querySelector('#composer .send svg');
    move(plane, [{ transform: 'none', opacity: 1 }, { transform: 'translate(-3px,3px) scale(.92)', offset: 0.16 }, { transform: 'translate(24px,-24px) scale(.7)', opacity: 0, offset: 0.52 }, { transform: 'translate(-16px,16px) scale(.7)', opacity: 0, offset: 0.53 }, { transform: 'none', opacity: 1 }], 520, 'ease-in-out');
    if (plane && on()) {
      const [x, y] = middle(plane);
      trail(KumoParcours.chosen(), x, y);
    }
    KumoProgress.nudge();
    magic(text);
  }

  // ---- Double-clic à côté du texte, ou double appui : un cœur. Refaire le geste l'enlève.
  const heart = '❤️';
  async function love(article, x, y) {
    const m = findMsg(article.dataset.mid);
    if (!m || m.local || m.poll || !KumoSpaces.allowed('react')) return;
    const had = m.reactions[heart]?.includes(who);
    if (!had) burst(x, y, { shape: 'heart', colors: ['#ff6b8b', '#ff8fb0', '#ffd0dc'], count: 10, reach: 54, size: 13, fall: -26 });
    await updateMessage({ type: 'react', id: m.id, emoji: heart });
  }
  const busyTarget = 'a, button, input, textarea, video, audio, img, pre, .spoiler, .react, .msg-actions';
  // Un double-clic sur un mot garde son rôle habituel : sélectionner le mot.
  function onText(article, x, y) {
    const range = document.createRange();
    for (const el of article.querySelectorAll('.body, .byline')) {
      range.selectNodeContents(el);
      for (const r of range.getClientRects())
        if (r.width < el.clientWidth && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 2 && y <= r.bottom + 2) return true;
    }
    return false;
  }
  box.addEventListener('dblclick', (e) => {
    const article = e.target.closest('.msg');
    if (!article || e.target.closest(busyTarget) || onText(article, e.clientX, e.clientY)) return;
    getSelection().removeAllRanges();
    love(article, e.clientX, e.clientY);
  });
  let tap = null;
  box.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return;
    const article = e.target.closest('.msg');
    if (!article || e.target.closest(busyTarget)) return (tap = null);
    const near = tap && tap.article === article && e.timeStamp - tap.time < 320 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26;
    tap = near ? null : { article, time: e.timeStamp, x: e.clientX, y: e.clientY };
    if (near) love(article, e.clientX, e.clientY);
  });

  // ---- Nouveaux messages : repère dans le fil, rappel en haut, compteur en bas
  let mark = null,
    away = null;
  const pill = document.createElement('div');
  pill.id = 'kv-new';
  pill.hidden = true;
  pill.innerHTML = `<button type="button"><span class="cut"></span></button><button type="button">${icon('X', 15)}</button>`;
  $('#chat').append(pill);
  const [goUp, dismiss] = pill.children;
  const plural = (n) => fill(n > 1 ? '{n} nouveaux messages' : '{n} nouveau message', { n });
  // Appelé avant de marquer la discussion comme lue.
  function enterChannel(id) {
    const last = seen[profileKey(id)];
    const list = last ? (indexView().byChannel.get(id) || []).filter((m) => m.author !== who && m.time > last) : [];
    mark = list.length ? { cid: id, id: list[0].id, n: list.length, time: list[0].time } : null;
    away = null;
    pill.hidden = true;
  }
  const starts = (m) => mark?.cid === cid && mark.id === m.id;
  const divider = () => `<div class="kv-line" role="separator"><span>${esc(t('Nouveaux messages'))}</span></div>`;
  function clearMark() {
    if (!mark) return;
    mark = null;
    pill.hidden = true;
    if (data && !home()) drawMessages(atEnd());
  }
  // Après l'ouverture : rappel seulement si le premier message non lu est hors de l'écran.
  function settle() {
    if (!home()) move(box, [{ opacity: 0.25, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], 210, ease);
    if (!mark || home()) return;
    const el = document.getElementById('msg-' + mark.id);
    if (el && el.getBoundingClientRect().top >= timeline.getBoundingClientRect().top) return;
    goUp.firstChild.textContent = plural(mark.n) + ' · ' + clock(mark.time);
    goUp.insertAdjacentHTML('beforeend', goUp.children.length < 2 ? icon('ArrowDown', 15) : '');
    goUp.lastChild.style.transform = 'rotate(180deg)';
    dismiss.setAttribute('aria-label', t('Marquer comme lu'));
    dismiss.title = t('Marquer comme lu');
    pill.hidden = false;
  }
  goUp.onclick = () => {
    if (mark) jumpTo(mark.id);
    pill.hidden = true;
  };
  dismiss.onclick = clearMark;
  timeline.addEventListener(
    'scroll',
    () => {
      if (pill.hidden || !mark) return;
      const el = document.getElementById('msg-' + mark.id);
      if (el && el.getBoundingClientRect().top >= timeline.getBoundingClientRect().top) pill.hidden = true;
    },
    { passive: true },
  );
  // Bouton du bas : il compte ce qui est arrivé pendant la lecture de l'historique.
  function jumpButton(far) {
    if (!far) {
      away = null;
      return '';
    }
    const list = msgs();
    if (away?.cid !== cid) away = { cid, last: list.at(-1)?.id };
    const i = list.findLastIndex((m) => m.id === away.last);
    const n = i < 0 ? 0 : list.slice(i + 1).filter((m) => m.author !== who).length;
    return `<button data-act="bottom" class="${n ? 'kv-fresh' : ''}">${esc(n ? plural(n) : t('Derniers messages'))} ${icon('ArrowDown', 15)}</button>`;
  }
  // Fenêtre en arrière-plan : le premier message reçu entre-temps reçoit le repère au retour.
  let left = null;
  document.addEventListener('visibilitychange', () => {
    if (!data || home()) return (left = null);
    if (document.hidden) {
      left = { cid, last: msgs().at(-1)?.id };
      return;
    }
    if (left?.cid !== cid || mark) return;
    const list = msgs(),
      i = list.findLastIndex((m) => m.id === left.last);
    const missed = i < 0 ? [] : list.slice(i + 1).filter((m) => m.author !== who);
    if (!missed.length) return;
    mark = { cid, id: missed[0].id, n: missed.length, time: missed[0].time };
    drawMessages(atEnd());
    settle();
  });

  // ---- Écriture : compteur près de la limite, brouillons gardés si la page se recharge
  const counter = document.createElement('span');
  counter.id = 'kv-count';
  counter.hidden = true;
  counter.setAttribute('role', 'status');
  $('#composer .send').before(counter);
  function count() {
    const rest = draft.maxLength - draft.value.length;
    counter.hidden = rest > 200;
    if (counter.hidden) return;
    counter.textContent = rest;
    counter.title = fill('{n} caractères restants', { n: rest });
    counter.classList.toggle('kv-low', rest <= 20);
  }
  // Uniquement dans les salons : le texte d'une conversation privée n'est jamais écrit sur le disque.
  const kept = (key) => !key.split('|').slice(1).join('|').startsWith('dm-');
  let saving;
  function keep() {
    clearTimeout(saving);
    saving = setTimeout(() => {
      if (!data || home()) return;
      if (!editId) {
        if (draft.value.trim()) drafts[profileKey(cid)] = draft.value;
        else delete drafts[profileKey(cid)];
      }
      temp.set('drafts', Object.fromEntries(Object.entries(drafts).filter(([k, v]) => v?.trim() && kept(k))));
    }, 350);
  }
  draft.addEventListener('input', () => {
    count();
    keep();
  });
  function composer() {
    count();
    keep();
  }
  const rows = $('#channels');
  const pens = () => {
    if (!data) return;
    for (const row of rows.querySelectorAll('[data-act=channel][data-id]')) {
      const waiting = row.dataset.id !== cid && drafts[profileKey(row.dataset.id)]?.trim();
      if (waiting && !row.querySelector('.kv-pen'))
        row.insertAdjacentHTML('beforeend', `<span class="kv-pen" title="${esc(t('Brouillon'))}" aria-label="${esc(t('Brouillon'))}" role="img">${icon('Pencil', 13)}</span>`);
    }
    presence();
    bump();
  };
  // Un compteur de non-lus qui augmente saute aux yeux, une seule fois.
  let counts = new Map();
  function bump() {
    const next = new Map();
    for (const el of document.querySelectorAll('#channels [data-id] .count, #servers [data-act] .count')) {
      const host = el.closest('[data-act]'),
        id = host.dataset.act + (host.dataset.id || ''),
        n = parseInt(el.textContent, 10) || 0;
      next.set(id, n);
      if (n > (counts.get(id) || 0)) move(el, [{ transform: 'scale(.4)' }, { transform: 'scale(1.45)' }, { transform: 'none' }], 460, spring);
    }
    counts = next;
  }
  // Un ami qui arrive : sa pastille fait un petit bond.
  let moods = null;
  function presence() {
    const next = new Map(data.people.map((p) => [p.id, p.status]));
    if (moods && on())
      for (const [id, status] of next)
        if (moods.has(id) && moods.get(id) !== status)
          for (const dot of document.querySelectorAll(`#app .avatar[data-face="${id}"] > .dot`))
            move(dot, [{ transform: 'scale(.3)' }, { transform: 'scale(1.55)' }, { transform: 'none' }], 520, ease);
    moods = next;
  }
  let pending = 0;
  new MutationObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(pens);
  }).observe(rows, { childList: true });

  // ---- Échap : lu, et retour aux derniers messages
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !data || home() || document.querySelector('dialog[open]')) return;
    if (idle && (mark || !atEnd())) {
      clearMark();
      toEnd();
    }
  });
  let idle = true;
  // Relevé avant que la page ne ferme un menu avec la même touche.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') idle = pop.hidden && !editId && !replyId && !attachment && !KumoMedias.count() && !app.matches('.left-open,.right-open') && !document.querySelector('#media-panel:not([hidden])');
    },
    true,
  );

  // ---- Aller vite à… : salons, amis et serveurs, du plus récent au plus ancien
  const plainText = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  function places() {
    const list = [];
    for (const p of allDms()) list.push({ s: '', c: dm(who, p.id), name: p.name, sub: t('Message privé'), art: face(p, 28, true) });
    for (const s of data.servers) {
      if (!s.members.includes(who)) continue;
      const group = KumoGroups.isGroup(s);
      for (const c of s.channels) if (c.group !== 2) list.push({ s: s.id, c: c.id, name: c.name, sub: group ? t('Groupe') : s.name, art: group ? KumoGroups.symbol(s) : icon(c.icon, 19) });
    }
    for (const x of list) x.n = unread(x.c);
    return list.filter((x) => x.c !== cid).sort((a, b) => !!b.n - !!a.n || (seen[profileKey(b.c)] || 0) - (seen[profileKey(a.c)] || 0));
  }
  function score(x, words) {
    const name = plainText(x.name),
      all = name + ' ' + plainText(x.sub);
    if (!words.every((w) => all.includes(w))) return 0;
    return name.startsWith(words[0]) ? 3 : name.includes(words[0]) ? 2 : 1;
  }
  // `done` : choisir une discussion pour autre chose que s'y rendre.
  function jump(title = t('Aller vite à…'), done) {
    const all = places();
    modal(
      title,
      `<div class="filter">${icon('Search', 19)}<input type="search" id="kv-where" role="combobox" aria-expanded="true" aria-controls="kv-list" aria-label="${esc(t('Aller vite à…'))}" placeholder="${esc(t('Salon, ami ou serveur'))}" autocomplete="off" spellcheck="false"></div><div class="kv-go" id="kv-list" role="listbox"></div>`,
      'kv-jump',
    );
    const input = $('#kv-where'),
      list = $('#kv-list');
    let found = [],
      at = 0;
    const select = (i) => {
      at = Math.max(0, Math.min(i, found.length - 1));
      [...list.children].forEach((el, k) => el.setAttribute('aria-selected', String(k === at)));
      list.children[at]?.scrollIntoView({ block: 'nearest' });
      if (found.length) input.setAttribute('aria-activedescendant', 'kv-go-' + at);
    };
    const draw = () => {
      const words = plainText(input.value).split(/[\s#@]+/).filter(Boolean);
      found = (words.length ? all.map((x) => [score(x, words), x]).filter(([n]) => n).sort((a, b) => b[0] - a[0]).map(([, x]) => x) : all).slice(0, 30);
      list.innerHTML = found.length
        ? found.map((x, i) => `<button type="button" role="option" id="kv-go-${i}" tabindex="-1" data-i="${i}"><span>${x.art}</span><span class="cut">${esc(x.name)}</span><small class="cut">${esc(x.sub)}</small>${x.n ? `<em>${x.n > 99 ? '99+' : x.n}</em>` : ''}</button>`).join('')
        : `<p class="hint">${esc(t('Rien à ce nom.'))}</p>`;
      select(0);
    };
    const open = (x) => {
      if (!x) return;
      dialog.close();
      if (done) return done(x);
      go(x.s, x.c);
      if (!mobile.matches) draft.focus();
    };
    input.oninput = draw;
    input.onkeydown = (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        select((at + step + found.length) % (found.length || 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        open(found[at]);
      }
    };
    list.onclick = (e) => open(found[e.target.closest('[data-i]')?.dataset.i]);
    draw();
    input.focus();
  }

  // Réglage ajouté à Paramètres, Accessibilité.
  const setting = (describe) =>
    `<label class="st-row">${describe(t('Effets festifs'), t('Confettis, ballons et cœurs quand un message fête quelque chose.'))}<input type="checkbox" role="switch" id="kv-festive" ${festive() ? 'checked' : ''}></label>`;
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'kv-festive') return;
    setFestive(e.target.checked);
    if (e.target.checked && on()) scenes.confetti();
  });

  // La classe .kv allume les mouvements écrits en CSS.
  const follow = () => root.classList.toggle('kv', on());
  new MutationObserver(follow).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  new MutationObserver(follow).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', follow);
  follow();
  return { reveal, trail, crown, note, gain, leave, sent, enterChannel, starts, divider, settle, jumpButton, composer, jump, setting, clearMark, scenes, get flying() { return flying; } };
})();
