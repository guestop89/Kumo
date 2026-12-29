'use strict';
// Snake, dans la salle de jeux. Les règles d'abord, sans affichage, puis le dessin en pixels.
const KumoSnakeModel = (() => {
  const W = 17,
    H = 15;
  const modes = ['classique', 'infini'];
  const dirs = { haut: [0, -1], bas: [0, 1], gauche: [-1, 0], droite: [1, 0] };
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  function free(s, random) {
    const taken = new Set(s.body.map(([x, y]) => y * W + x));
    for (const f of [s.apple, s.gold]) if (f) taken.add(f[1] * W + f[0]);
    const left = [];
    for (let i = 0; i < W * H; i++) if (!taken.has(i)) left.push(i);
    if (!left.length) return null;
    const i = left[Math.floor(random() * left.length)];
    return [i % W, Math.floor(i / W)];
  }
  function create(mode = 'classique', random = Math.random) {
    const y = Math.floor(H / 2),
      s = { mode, body: [[5, y], [4, y], [3, y]], from: null, dir: [1, 0], queue: [], grow: 0, apples: 0, score: 0, gold: null, goldLeft: 0, over: '', cuts: 0 };
    s.apple = [11, y];
    return s;
  }
  // Deux virages d'avance au plus : un demi-tour rapide en deux touches passe sans se mordre.
  function turn(s, name) {
    const d = dirs[name],
      last = s.queue.at(-1) || s.dir;
    if (!d || s.queue.length > 1 || (d[0] === last[0] && d[1] === last[1]) || (d[0] === -last[0] && d[1] === -last[1])) return false;
    s.queue.push(d);
    return true;
  }
  // Un pas. Renvoie ce qui s'est passé : pomme, doree, coupe, mue, fin, ou rien.
  function step(s, random = Math.random) {
    if (s.over) return { kind: 'fin' };
    if (s.queue.length) s.dir = s.queue.shift();
    let [x, y] = s.body[0];
    x += s.dir[0];
    y += s.dir[1];
    const endless = s.mode === 'infini';
    if (endless) {
      x = (x + W) % W;
      y = (y + H) % H;
    } else if (x < 0 || y < 0 || x >= W || y >= H) {
      s.over = 'mur';
      return { kind: 'fin' };
    }
    const next = [x, y];
    s.from = s.body.at(-1);
    if (s.grow) s.grow--;
    else s.body.pop();
    let event = { kind: '' };
    const bite = s.body.findIndex((c) => same(c, next));
    if (bite >= 0) {
      if (!endless) {
        s.over = 'queue';
        s.body.unshift(next);
        return { kind: 'fin' };
      }
      // En Infini, se mordre coupe la queue et la partie continue.
      const lost = s.body.splice(bite);
      s.cuts++;
      s.grow = 0;
      s.from = null;
      event = { kind: 'coupe', lost };
    }
    s.body.unshift(next);
    if (s.apple && same(next, s.apple)) {
      s.apples++;
      s.score += 10;
      s.grow++;
      s.apple = null;
      s.apple = free(s, random);
      event = { kind: 'pomme', at: next };
      if (s.apples % 5 === 0 && !s.gold) {
        s.gold = free(s, random);
        s.goldLeft = 45;
      }
    } else if (s.gold && same(next, s.gold)) {
      s.score += 50;
      s.grow += 2;
      s.gold = null;
      event = { kind: 'doree', at: next };
    }
    if (s.gold && --s.goldLeft <= 0) s.gold = null;
    // Presque plus de place : en Infini le serpent mue et garde sa moitié avant. En Classique, c'est gagné.
    if (endless && s.body.length > W * H * 0.8) {
      event = { kind: 'mue', lost: s.body.splice(Math.ceil(s.body.length / 2)) };
      s.grow = 0;
      s.from = null;
      s.apple ||= free(s, random);
    } else if (!s.apple) {
      s.over = 'plein';
      return { kind: 'fin' };
    }
    return event;
  }
  // Temps d'un pas, en millisecondes.
  const pace = (s) => (s.mode === 'infini' ? Math.max(105, 150 - s.apples * 0.5) : Math.max(72, 158 - s.apples * 2.2));
  return { W, H, modes, create, turn, step, pace };
})();

const KumoSnake = (() => {
  if (typeof document === 'undefined') return null;
  const M = KumoSnakeModel,
    C = 10, // taille d'une case en pixels du dessin
    { W, H } = M;
  const t = (s) => KumoI18n.t(s);
  const tr = (s, v) => t(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const number = (n) => new Intl.NumberFormat(KumoI18n.code).format(n);
  const modes = [
    ['classique', 'Classique', 'Les murs et ta queue t’arrêtent. Ça accélère à chaque pomme.'],
    ['infini', 'Infini', 'Sans fin : les bords se traversent, et te mordre coupe seulement ta queue.'],
  ];
  // Couleurs du serpent, débloquées avec le niveau : clair, moyen, contour, joue.
  const skins = [
    { id: 'menthe', nom: 'Serpent menthe', niveau: 1, tones: ['#7be08f', '#4fbd74', '#1d5a43', '#ff9fb4'] },
    { id: 'corail', nom: 'Serpent corail', niveau: 10, tones: ['#ffab8a', '#f07f6a', '#7c2f35', '#ffe08a'] },
    { id: 'glacier', nom: 'Serpent glacier', niveau: 25, tones: ['#a9e4ff', '#69b8ee', '#22507f', '#ffb7d2'] },
    { id: 'nuit', nom: 'Serpent de nuit', niveau: 50, tones: ['#6a62c4', '#463f96', '#17143f', '#ffe08a'], stars: true },
    { id: 'arc', nom: 'Serpent arc-en-ciel', niveau: 80, tones: ['#ffd86b', '#ff9b6b', '#4c2b6b', '#ffffff'], rainbow: true },
  ];
  const rainbow = ['#ff7f86', '#ffb45c', '#ffe773', '#7fe0a0', '#6fc2ff', '#b992ff'];
  let api, root, canvas, c, s, memory, raf = 0, last = 0, carry = 0, state = 'pret', bits = [], shake = 0, blinkAt = 0, chewed = 0;
  const q = (sel) => root?.querySelector(sel);
  const key = () => api.key + '.snake';
  function load() {
    memory = { mode: 'classique', skin: 'menthe', best: { classique: 0, infini: 0 }, apples: 0, games: 0 };
    try {
      const raw = JSON.parse(localStorage.getItem(key())) || {};
      if (M.modes.includes(raw.mode)) memory.mode = raw.mode;
      if (skins.some((x) => x.id === raw.skin)) memory.skin = raw.skin;
      for (const m of M.modes) if (Number.isInteger(raw.best?.[m]) && raw.best[m] >= 0) memory.best[m] = raw.best[m];
      for (const k of ['apples', 'games']) if (Number.isInteger(raw[k]) && raw[k] >= 0) memory[k] = raw[k];
    } catch {
      /* On repart de zéro. */
    }
  }
  const save = () => {
    try {
      localStorage.setItem(key(), JSON.stringify(memory));
    } catch {
      /* La partie continue sans être gardée. */
    }
  };
  const skin = () => {
    const x = skins.find((k) => k.id === memory.skin);
    return x && x.niveau <= api.level() ? x : skins[0];
  };

  // ---- Page
  function markup(tool) {
    const arrow = (dir, glyph, label) => `<button type="button" data-sn-dir="${dir}" aria-label="${esc(t(label))}">${glyph}</button>`;
    return `<header class="jx-barre">${tool('retour', 'ArrowLeft', t('Retour à la salle'))}<h2>Snake</h2>
        <span class="jx-outils">${tool('son', 'Volume2', '')}${tool('fermer', 'X', t('Fermer la salle de jeux'))}</span></header>
      <div class="jx-modes" role="group" aria-label="${esc(t('Mode de jeu'))}">${modes.map(([id, name]) => `<button type="button" data-sn-mode="${id}">${esc(t(name))}</button>`).join('')}</div>
      <div class="sn-points"><span><small>${esc(t('Score'))}</small><strong data-sn="score">0</strong></span><span><small>${esc(t('Longueur'))}</small><strong data-sn="long">3</strong></span><span><small>${esc(t('Record'))}</small><strong data-sn="best">0</strong></span></div>
      <div class="sn-terrain" tabindex="0" role="application" aria-label="${esc(t('Terrain de Snake'))}" aria-describedby="sn-aide"><canvas width="${W * C + 8}" height="${H * C + 8}" aria-hidden="true"></canvas><div class="sn-voile"></div></div>
      <div class="sn-croix" aria-label="${esc(t('Direction'))}">${arrow('haut', '▲', 'Haut')}${arrow('gauche', '◀', 'Gauche')}${arrow('droite', '▶', 'Droite')}${arrow('bas', '▼', 'Bas')}</div>
      <div class="sn-peaux" role="group" aria-label="${esc(t('Couleur du serpent'))}"></div>
      <p class="sn-aide" id="sn-aide">${esc(t('Flèches ou glissé pour tourner, espace pour la pause.'))}</p>`;
  }
  function dress() {
    const now = skin().id;
    q('.sn-peaux').innerHTML = skins
      .map((k) => {
        const open = k.niveau <= api.level(),
          label = t(k.nom) + (open ? '' : ' · ' + tr('Niveau {n}', { n: k.niveau }));
        const paint = k.rainbow ? `linear-gradient(90deg,${rainbow.join(',')})` : `linear-gradient(135deg,${k.tones[0]} 50%,${k.tones[1]} 50%)`;
        return `<button type="button" data-sn-skin="${k.id}" ${open ? '' : 'disabled'} aria-pressed="${k.id === now}" title="${esc(label)}" aria-label="${esc(label)}"><i style="background:${paint}"></i>${open ? '' : `<small>${k.niveau}</small>`}</button>`;
      })
      .join('');
  }
  function mount(node, tools) {
    api = tools;
    root = node;
    load();
    root.innerHTML = markup(api.tool);
    canvas = q('canvas');
    c = canvas.getContext('2d');
    dress();
    root.addEventListener('click', clicked);
    const field = q('.sn-terrain');
    field.addEventListener('keydown', keys);
    // Glisser : le virage part dès que le doigt a assez bougé, sans attendre qu'il se lève.
    let touch = null;
    field.addEventListener('pointerdown', (e) => {
      touch = [e.clientX, e.clientY];
      field.setPointerCapture?.(e.pointerId);
    });
    field.addEventListener('pointermove', (e) => {
      if (!touch) return;
      const x = e.clientX - touch[0],
        y = e.clientY - touch[1];
      if (Math.max(Math.abs(x), Math.abs(y)) < 22) return;
      go(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'droite' : 'gauche') : y > 0 ? 'bas' : 'haut');
      touch = [e.clientX, e.clientY];
    });
    field.addEventListener('pointerup', () => (touch = null));
    field.addEventListener('pointercancel', () => (touch = null));
    for (const b of root.querySelectorAll('[data-sn-dir]'))
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        go(b.dataset.snDir);
      });
    document.addEventListener('visibilitychange', away);
    window.addEventListener('blur', away);
    choose(memory.mode);
    field.focus({ preventScroll: true });
  }
  function unmount() {
    if (!root) return;
    finishStats();
    cancelAnimationFrame(raf);
    raf = 0;
    document.removeEventListener('visibilitychange', away);
    window.removeEventListener('blur', away);
    root.removeEventListener('click', clicked);
    root.innerHTML = '';
    root = null;
  }
  const away = () => state === 'joue' && pause(true);
  function choose(mode) {
    finishStats();
    memory.mode = mode;
    s = M.create(mode);
    s.kept = false;
    bits = [];
    carry = 0;
    for (const b of root.querySelectorAll('[data-sn-mode]')) b.setAttribute('aria-pressed', String(b.dataset.snMode === mode));
    state = 'pret';
    veil(t('Snake'), t(modes.find((m) => m[0] === mode)[2]), t('Jouer'));
    count();
    save();
    wake();
  }
  function finishStats() {
    if (!s || s.kept || !s.apples) return;
    s.kept = true;
    memory.games++;
    memory.apples += s.apples;
    memory.best[s.mode] = Math.max(memory.best[s.mode], s.score);
    save();
  }
  function veil(title, text, action, more = '') {
    const v = q('.sn-voile');
    v.hidden = !title;
    v.innerHTML = title ? `<strong>${esc(title)}</strong><p>${esc(text)}</p><button type="button" class="jx-fort" data-sn-act="jouer">${esc(action)}</button>${more}` : '';
    if (title) api.say(title + '. ' + text);
  }
  function count() {
    q('[data-sn=score]').textContent = number(s.score);
    q('[data-sn=long]').textContent = number(s.body.length + s.grow);
    q('[data-sn=best]').textContent = number(Math.max(memory.best[s.mode], s.score));
  }
  function play() {
    if (state === 'fin') {
      choose(memory.mode);
    }
    state = 'joue';
    veil('');
    last = performance.now();
    q('.sn-terrain').focus({ preventScroll: true });
    wake();
  }
  function pause(force) {
    if (state === 'joue') {
      state = 'pause';
      veil(t('Pause'), tr('{n} points', { n: number(s.score) }), t('Reprendre'));
    } else if (state === 'pause' && !force) play();
  }
  function go(name) {
    if (state === 'pret') play();
    if (state === 'joue' && M.turn(s, name)) api.notes([[240, 270, 0, 0.04, 0.02]]);
  }
  const codes = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', KeyW: 'haut', KeyS: 'bas', KeyA: 'gauche', KeyD: 'droite' };
  function keys(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button')) return;
    if (codes[e.code]) go(codes[e.code]);
    else if (e.code === 'Space' || e.code === 'Enter') {
      if (e.repeat) return e.preventDefault();
      if (state === 'joue') pause();
      else play();
    } else if (e.code === 'KeyP') pause();
    else return;
    e.preventDefault();
  }
  function clicked(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.snMode) return b.dataset.snMode !== s.mode || state === 'fin' ? choose(b.dataset.snMode) : undefined;
    if (b.dataset.snAct === 'jouer') return play();
    if (b.dataset.snAct === 'partager') {
      const mode = t(modes.find((m) => m[0] === s.mode)[1]);
      return api.share(tr('Snake, {mode} : {score} points, longueur {n}.', { mode, score: number(s.score), n: s.body.length }));
    }
    if (b.dataset.snSkin) {
      memory.skin = b.dataset.snSkin;
      save();
      dress();
      wake();
    }
  }

  // ---- Boucle
  function wake() {
    if (!raf && root) raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = 0;
    if (!root) return;
    const dt = Math.min(200, now - last);
    last = now;
    if (state === 'joue') {
      carry += dt;
      while (carry >= M.pace(s) && state === 'joue') {
        carry -= M.pace(s);
        tick(now);
      }
    }
    for (const b of bits) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 0.00016 * dt;
      b.life -= dt;
    }
    bits = bits.filter((b) => b.life > 0);
    shake = Math.max(0, shake - dt);
    paint(now);
    if (state === 'joue' || bits.length || shake) wake();
  }
  function burst([x, y], colors, n = 9) {
    if (!api.moving()) return;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random();
      bits.push({ x: (x + 0.5) * C + 4, y: (y + 0.5) * C + 4, vx: Math.cos(a) * 0.05, vy: Math.sin(a) * 0.05 - 0.03, life: 330 + Math.random() * 220, color: colors[i % colors.length], text: '' });
    }
  }
  function tick(now) {
    const before = s.score,
      event = M.step(s);
    if (event.kind === 'pomme') {
      chewed = now;
      burst(event.at, ['#ff5f6d', '#ffd0a8', '#6ecf6a']);
      const n = s.apples % 8;
      api.notes([[330 * 2 ** (n / 12), 495 * 2 ** (n / 12), 0, 0.09, 0.06, 'square'].slice(0, 5)]);
    }
    if (event.kind === 'doree') {
      chewed = now;
      burst(event.at, ['#ffd54a', '#fff3b0', '#ffffff'], 16);
      api.notes([0, 4, 7, 12].map((k, i) => [523 * 2 ** (k / 12), 523 * 2 ** (k / 12), i * 0.06, 0.18, 0.05]));
    }
    if (event.kind === 'coupe' || event.kind === 'mue') {
      event.lost.forEach((at, i) => i % 2 === 0 && burst(at, skin().tones.slice(0, 2), 4));
      api.notes([[300, 150, 0, 0.16, 0.06, 'triangle']]);
      api.say(t(event.kind === 'mue' ? 'Le serpent mue et continue !' : 'Aïe, ta queue !'));
    }
    if (s.score > before && s.gold === null && event.kind === 'doree') api.say(tr('{n} points', { n: number(s.score) }));
    if (event.kind === 'fin') return end();
    count();
  }
  function end() {
    state = 'fin';
    const old = memory.best[s.mode],
      won = s.over === 'plein',
      record = s.score > old && s.score > 0;
    if (api.moving()) shake = won ? 0 : 320;
    finishStats();
    count();
    if (record || won) for (let i = 0; i < 6; i++) burst([Math.random() * W, Math.random() * H * 0.7], ['#ffd54a', '#7be08f', '#8fb4ff', '#ff9fb4'], 8);
    api.notes([[392, 392, 0, 0.18, 0.05], [294, 294, 0.14, 0.2, 0.05], [196, 196, 0.3, 0.4, 0.05]]);
    veil(
      t(won ? 'Terrain rempli, bravo !' : record ? 'Nouveau record !' : 'Partie terminée'),
      tr('{score} points, longueur {n}', { score: number(s.score), n: s.body.length }),
      t('Rejouer'),
      `<button type="button" data-sn-act="partager">${esc(t('Partager mon score'))}</button>`,
    );
  }

  // ---- Dessin : 10 pixels par case, agrandi sans lissage
  const apple = ['...gg.....', '....gb.G..', '..rr.brr..', '.rRRrrrrr.', '.rRrrrrrd.', '.rrrrrrrd.', '.rrrrrrrd.', '..rrrrrd..', '...rd.d...'];
  const inks = { g: '#4fae5a', G: '#7ed06e', b: '#7a4a2b', r: '#ef4757', R: '#ffb3b0', d: '#b92b45' };
  const golds = { g: '#8a6a1c', G: '#fff3b0', b: '#a8791a', r: '#ffc93d', R: '#fff7d0', d: '#d9921f' };
  const sprite = (rows, ink, x, y) =>
    rows.forEach((row, j) => [...row].forEach((k, i) => {
      if (k === '.') return;
      c.fillStyle = ink[k];
      c.fillRect(x + i, y + j, 1, 1);
    }));
  function paint(now) {
    const kit = skin(),
      p = state === 'joue' ? Math.min(1, carry / M.pace(s)) : 1,
      ox = 4 + (shake ? Math.round(Math.sin(now / 18) * 2) : 0);
    c.fillStyle = '#2d6a49';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(ox, 4);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        c.fillStyle = (x + y) % 2 ? '#a7dd6c' : '#b4e67a';
        c.fillRect(x * C, y * C, C, C);
        if ((x * 7 + y * 13) % 11 === 0) {
          c.fillStyle = '#8fcb58';
          c.fillRect(x * C + 3, y * C + 6, 1, 2);
          c.fillRect(x * C + 5, y * C + 5, 1, 3);
        }
      }
    const bob = api.moving() && state === 'joue' ? Math.round(Math.sin(now / 240)) : 0;
    if (s.apple) {
      c.fillStyle = '#0003';
      c.fillRect(s.apple[0] * C + 2, s.apple[1] * C + 9, 6, 1);
      sprite(apple, inks, s.apple[0] * C, s.apple[1] * C + bob);
    }
    if (s.gold && (s.goldLeft > 12 || Math.floor(now / 130) % 2)) {
      sprite(apple, golds, s.gold[0] * C, s.gold[1] * C - bob);
      c.fillStyle = '#fff';
      const k = Math.floor(now / 160) % 4;
      c.fillRect(s.gold[0] * C + [0, 9, 8, 1][k], s.gold[1] * C + [1, 0, 8, 8][k], 1, 1);
    }
    snake(kit, p, now);
    c.restore();
    for (const b of bits) {
      c.fillStyle = b.color;
      c.fillRect(Math.round(b.x), Math.round(b.y), b.life > 200 ? 2 : 1, b.life > 200 ? 2 : 1);
    }
  }
  // Le corps reste posé sur ses cases ; seules la tête avance et la queue se retire, donc les virages
  // restent pleins. En Infini, ce qui sort d'un côté ressort de l'autre.
  function snake(kit, p, now) {
    const cells = s.body,
      n = cells.length,
      spots = [];
    const lay = (b, a, k, i) => {
      let dx = a[0] - b[0],
        dy = a[1] - b[1];
      const wrapX = Math.abs(dx) > 1 ? -Math.sign(dx) : 0,
        wrapY = Math.abs(dy) > 1 ? -Math.sign(dy) : 0;
      dx = wrapX || dx;
      dy = wrapY || dy;
      const x = (b[0] + dx * k) * C,
        y = (b[1] + dy * k) * C;
      spots.push([x, y, i]);
      if (wrapX) spots.push([x - wrapX * W * C, y, i]);
      if (wrapY) spots.push([x, y - wrapY * H * C, i]);
    };
    if (s.from) for (const k of [p, (1 + p) / 2]) lay(s.from, cells[n - 1], k, n - 0.5);
    for (let i = n - 1; i > 0; i--) {
      lay(cells[i], cells[i - 1], 0, i);
      if (i > 1) for (const k of [0.33, 0.67]) lay(cells[i], cells[i - 1], k, i - 0.5);
    }
    lay(cells[1], cells[0], p / 2, 0.5);
    lay(cells[1], cells[0], p, 0);
    c.save();
    c.beginPath();
    c.rect(0, 0, W * C, H * C);
    c.clip();
    const girth = (i) => (i > n - 1.2 ? 2.5 : i > n - 2.2 ? 3 : i > n - 3.2 ? 3.5 : 4);
    const box = ([x, y, i], extra, color) => {
      const r = girth(i) + extra;
      c.fillStyle = color;
      c.fillRect(Math.round(x + 5 - r), Math.round(y + 5 - r + 1), Math.round(r * 2), Math.round(r * 2 - 2));
      c.fillRect(Math.round(x + 5 - r + 1), Math.round(y + 5 - r), Math.round(r * 2 - 2), Math.round(r * 2));
    };
    for (const spot of spots) box(spot, 1, kit.tones[2]);
    for (const spot of spots) {
      const i = Math.ceil(spot[2]);
      box(spot, 0, kit.rainbow ? rainbow[i % 6] : kit.tones[Math.floor(i / 2) % 2]);
      if (kit.stars && i % 3 === 1 && spot[2] === i) {
        c.fillStyle = '#ffe9a8';
        c.fillRect(Math.round(spot[0]) + 4, Math.round(spot[1]) + 4, 1, 1);
      }
    }
    // Reflet sur le dos
    c.fillStyle = '#ffffff44';
    for (const [x, y, i] of spots) if (Number.isInteger(i) && i) c.fillRect(Math.round(x) + 3, Math.round(y) + 2, 3, 1);
    // Tête : yeux tournés vers l'avant, bouche ouverte près d'une pomme, langue de temps en temps
    const [dx, dy] = s.dir;
    for (const [hx, hy, i] of spots) {
      if (i !== 0) continue;
      const x = Math.round(hx) + 5,
        y = Math.round(hy) + 5;
      c.fillStyle = kit.tones[2];
      c.fillRect(x - 5, y - 4, 10, 8);
      c.fillRect(x - 4, y - 5, 8, 10);
      c.fillStyle = kit.rainbow ? '#ffd86b' : kit.tones[0];
      c.fillRect(x - 4, y - 3, 8, 6);
      c.fillRect(x - 3, y - 4, 6, 8);
      if (now > blinkAt + 2600) blinkAt = now;
      const shut = (now - blinkAt < 120 && api.moving()) || state === 'fin';
      for (const side of [-1, 1]) {
        const ex = x - 1 + dx * 1 + (dy ? side * 2.5 : 0),
          ey = y - 1 + dy * 1 + (dx ? side * 2.5 : 0);
        c.fillStyle = shut ? kit.tones[2] : '#fff';
        c.fillRect(Math.round(ex), Math.round(ey) + (shut ? 1 : 0), 2, shut ? 1 : 2);
        if (!shut) {
          c.fillStyle = '#1c1a2b';
          c.fillRect(Math.round(ex) + (dx > 0 ? 1 : 0), Math.round(ey) + (dy > 0 ? 1 : 0), 1, 1);
        }
      }
      const near = [s.apple, s.gold].some((f) => f && Math.abs(f[0] - s.body[0][0]) + Math.abs(f[1] - s.body[0][1]) < 2);
      c.fillStyle = near || now - chewed < 120 ? '#7c1f3a' : kit.tones[3];
      const mx = x + dx * 4 - (dx > 0 ? 1 : 0),
        my = y + dy * 4 - (dy > 0 ? 1 : 0);
      if (near) c.fillRect(mx - (dy ? 1 : 0), my - (dx ? 1 : 0), dy ? 3 : 1, dx ? 3 : 1);
      else if (state === 'joue' && now % 1500 < 260) {
        c.fillStyle = '#e8405a';
        c.fillRect(x + dx * 5 - (dx < 0 ? 1 : 0), y + dy * 5 - (dy < 0 ? 1 : 0), dx ? 2 : 1, dy ? 2 : 1);
      }
    }
    c.restore();
  }
  // Vitrine de la salle : un petit serpent qui va vers sa pomme.
  function showcase(target) {
    const keep = [c, canvas, s, state, api, memory];
    canvas = target;
    c = target.getContext('2d');
    api ||= { moving: () => false, level: () => 1 };
    memory ||= { skin: 'menthe' };
    s = M.create('classique');
    s.body = [[8, 7], [7, 7], [6, 7], [6, 8], [6, 9], [5, 9], [4, 9], [4, 8], [4, 7]];
    s.apple = [10, 7];
    state = 'vitrine';
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, target.width, target.height);
    c.save();
    c.translate(-24, -30);
    snake(skin(), 1, 0);
    sprite(apple, inks, s.apple[0] * C, s.apple[1] * C);
    c.restore();
    [c, canvas, s, state, api, memory] = keep;
  }
  return { mount, unmount, showcase, pause: () => state === 'joue' && pause(true), skins, get active() { return !!root; } };
})();
if (typeof module !== 'undefined') module.exports = KumoSnakeModel;
