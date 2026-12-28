'use strict';
// Paramètres › Spécial : le chat compagnon, le curseur et le petit nuage. Tout est coupé au départ,
// rien ne quitte cet appareil. Une seule boucle, arrêtée dès que plus rien ne bouge.
const KumoSpecial = (() => {
  const t = (s) => KumoI18n.t(s);
  const fill = (s, values) => t(s).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const moving = () => KumoThemes.motion();
  const now = () => performance.now();
  let serial = 0;

  // ---- Réglages
  const store = 'kumo.special';
  const coats = {
    roux: { name: 'Roux tigré', base: '#f4a75c', dark: '#dc8138', light: '#ffe9cf', line: '#7d3f18', eye: '#4c9a63', mark: 'tigre' },
    ardoise: { name: 'Gris tigré', base: '#a4b0c3', dark: '#74829a', light: '#f1f4f9', line: '#3c465b', eye: '#e8b13f', mark: 'tigre' },
    nuit: { name: 'Noir', base: '#3b4060', dark: '#2a2e47', light: '#525a82', line: '#aeb8e8', eye: '#ffd95f', mark: 'uni' },
    neige: { name: 'Blanc', base: '#fdfcfa', dark: '#e2deea', light: '#ffffff', line: '#7d7896', eye: '#58a5ea', mark: 'uni' },
    ecaille: { name: 'Trois couleurs', base: '#fff8ee', dark: '#eadbc9', light: '#ffffff', line: '#69483b', eye: '#6fa05a', mark: 'taches', a: '#ee9a50', b: '#54444a' },
    masque: { name: 'Crème à masque', base: '#f6e8d5', dark: '#7d5b4b', light: '#fffaf1', line: '#573a2e', eye: '#58b4f2', mark: 'masque' },
    nuage: { name: 'Bleu nuage', base: '#b9d6ff', dark: '#8fb4f4', light: '#ffffff', line: '#4463b8', eye: '#3a55c9', mark: 'nuages' },
  };
  const cursors = [
    ['', 'Aucun'],
    ['glitch', 'Glitché'],
    ['pixel', 'Pixel'],
    ['etoile', 'Étoile filante'],
    ['patte', 'Patte'],
    ['bulle', 'Bulle'],
  ];
  const paces = { discrete: 'Discrète', normale: 'Normale', bavarde: 'Bavarde' };
  // Un accessoire par palier de niveau, porté par le chat ou par le nuage.
  const gifts = [
    { id: 'echarpe', nom: 'Écharpe tricotée', niveau: 1 },
    { id: 'noeud', nom: 'Nœud à grelot', niveau: 5 },
    { id: 'bonnet', nom: 'Bonnet à pompon', niveau: 10 },
    { id: 'lunettes', nom: 'Lunettes rondes', niveau: 20 },
    { id: 'fleurs', nom: 'Couronne de fleurs', niveau: 30 },
    { id: 'casque', nom: 'Casque audio', niveau: 45 },
    { id: 'cape', nom: 'Cape d’étoiles', niveau: 60 },
    { id: 'lune', nom: 'Lune flottante', niveau: 80 },
    { id: 'couronne', nom: 'Couronne d’aurore', niveau: 100 },
  ];
  const base = {
    cat: false, name: '', coat: 'roux', size: 100, speed: 100, catWear: '',
    cursor: '', force: 60, calm: false,
    cloud: false, pace: 'normale', talk: true, cloudWear: '',
  };
  function clean(raw) {
    const v = { ...base };
    if (!raw || typeof raw !== 'object') return v;
    for (const k of ['cat', 'calm', 'cloud', 'talk']) if (typeof raw[k] === 'boolean') v[k] = raw[k];
    for (const [k, min, max] of [['size', 70, 150], ['speed', 50, 160], ['force', 10, 100]])
      if (Number.isFinite(raw[k])) v[k] = clamp(Math.round(raw[k]), min, max);
    if (typeof raw.name === 'string') v.name = raw.name.slice(0, 16);
    if (Object.hasOwn(coats, raw.coat)) v.coat = raw.coat;
    if (Object.hasOwn(paces, raw.pace)) v.pace = raw.pace;
    if (cursors.some(([id]) => id === raw.cursor)) v.cursor = raw.cursor;
    for (const k of ['catWear', 'cloudWear']) if (gifts.some((g) => g.id === raw[k])) v[k] = raw[k];
    return v;
  }
  let set;
  function read() {
    try {
      set = clean(JSON.parse(localStorage.getItem(store)));
    } catch {
      set = clean(null);
    }
  }
  read();
  function save() {
    try {
      localStorage.setItem(store, JSON.stringify(set));
    } catch {
      /* Stockage refusé : valable pour cette page. */
    }
  }
  const inside = () => typeof data !== 'undefined' && !!data && who !== null;
  const level = () => (inside() && me()?.level) || 1;
  const worn = (id) => (gifts.some((g) => g.id === id && g.niveau <= level()) ? id : '');

  // ---- Accessoires. Repère : centre du visage, rayon 20. Devant et derrière sont séparés.
  const flower = (x, y, c, s = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map((a) => `<circle r="2.9" cy="-3.4" transform="rotate(${a})" fill="${c}"/>`).join('')}<circle r="2.3" fill="#ffd55e"/></g>`;
  const wool = '<path d="M-15-13C-15-30 15-30 15-13Z" fill="#e85d75" stroke="#8d2742" stroke-width="1.8"/><path d="M-7-14c-.5-6 .5-10 3-12M2-14v-12M9-14c0-6-1-9-3-11" fill="none" stroke="#c43f5c" stroke-width="1.6" stroke-linecap="round"/><rect x="-17.5" y="-16.5" width="35" height="7.5" rx="3.7" fill="#ffe4e0" stroke="#8d2742" stroke-width="1.8"/><circle cy="-28" r="5.2" fill="#fff4ef" stroke="#8d2742" stroke-width="1.6"/><path d="M-2-30l1.5 1.5M2-27l-1 1.6" stroke="#e0b2ad" stroke-width="1.2" stroke-linecap="round"/>';
  const hats = {
    bonnet: wool,
    fleurs: `<path d="M-16-10Q0-20 16-10" fill="none" stroke="#4e9d63" stroke-width="3" stroke-linecap="round"/><path d="M-10-15l-3-4 5 1ZM9-15l4-4-5 1Z" fill="#6bbd7c"/>${flower(-14, -11, '#ff9ec4')}${flower(-5, -15.5, '#fff2f8', 0.9)}${flower(5, -15.5, '#b79dff', 1.05)}${flower(14, -11, '#ff9ec4', 0.9)}`,
    couronne: '<path d="M-14-12-17-27l8 6L0-32l9 11 8-6-3 15Q0-8-14-12Z" fill="url(#ks-aurore)" stroke="#5a3a9a" stroke-width="1.7" stroke-linejoin="round"/><circle cy="-17" r="2.6" fill="#fff"/><circle cx="-8.5" cy="-16" r="1.7" fill="#fff" opacity=".85"/><circle cx="8.5" cy="-16" r="1.7" fill="#fff" opacity=".85"/><g class="ks-flotte" fill="#fff6c9"><circle cx="-17" cy="-31" r="1.8"/><circle cy="-37" r="2.2"/><circle cx="17" cy="-31" r="1.8"/></g>',
    lune: '<g class="ks-flotte"><circle cy="-34" r="11" fill="#ffe9a3" opacity=".18"/><path d="M4-43A9.5 9.5 0 1 0 8.5-29 8 8 0 0 1 4-43Z" fill="#ffe9a3" stroke="#c99a35" stroke-width="1.4" stroke-linejoin="round"/><path d="m12-41 .9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z" fill="#fff"/></g>',
  };
  const glasses = '<g fill="#bfe6ff" fill-opacity=".32" stroke="#4b3a63" stroke-width="2"><circle cx="-8" r="7"/><circle cx="8" r="7"/></g><path d="M-1-1.5Q0-3 1-1.5M-15-1l-4-2.5M15-1l3-2" stroke="#4b3a63" stroke-width="2" fill="none" stroke-linecap="round"/><path d="m-11-2 3-2.5M5-2l3-2.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>';
  const bow = '<path d="M0 0C-5-6-12-6-12 0s7 6 12 0c5-6 12-6 12 0S5 6 0 0Z" fill="#5f8dff" stroke="#28458f" stroke-width="1.7" stroke-linejoin="round"/><circle cy="1.5" r="4" fill="#ffd55e" stroke="#9b6b13" stroke-width="1.5"/><path d="M-1.8 2.3h3.6" stroke="#9b6b13" stroke-width="1.2"/>';
  const helmet = '<path d="M-17-9C-17-27 17-27 17-9Z" fill="#ffc53d" stroke="#96600a" stroke-width="1.9"/><path d="M-4.5-21.5h9V-9h-9Z" fill="#ffdc7d"/><path d="M-22-9.5Q0-15 22-9.5q1.5 4-2 4Q0-9.5-20-5.5q-3.5 0-2-4Z" fill="#ffb21f" stroke="#96600a" stroke-width="1.8" stroke-linejoin="round"/>';
  const starry = (d) => `<path d="${d}" fill="url(#ks-nuit)" stroke="#1f1b52" stroke-width="2" stroke-linejoin="round"/>`;
  const star = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-4 1.2-1.2 4 0 1.2 1.2 0 4-1.2 1.2-4 0-1.2-1.2Z" fill="#fff3b8"/>`;

  // ---- Le chat. Vue de profil, tourné vers la droite, sol à y = 92.
  const shapes = {
    cote: 'M27 55C33 43 52 45 66 44 82 42 97 45 97 58 97 73 84 77 64 77 43 78 28 78 25 68 24 63 25 59 27 55Z',
    alerte: 'M27 57C31 40 45 30 62 30 80 30 97 42 97 57 97 71 86 72 78 70 68 64 54 64 46 71 36 78 25 74 25 67 25 62 26 60 27 57Z',
    assis: 'M36 92C29 84 32 66 45 54 53 45 70 42 78 52 85 62 84 80 83 92Z',
    rond: 'M20 80C18 62 40 54 62 55 86 56 104 66 102 80 101 91 88 92 62 92 34 92 21 92 20 80Z',
  };
  function marks(c, shape) {
    if (c.mark === 'tigre') {
      const lines = {
        cote: 'M40 40l3 13M52 40l2 14M64 40l1 13M76 40l-1 11M30 58l9 3',
        alerte: 'M42 30l5 15M54 26l3 16M66 25l0 16M78 30l-4 14M29 52l9 5',
        assis: 'M40 58l11 6M34 70l12 4M33 82l10 1',
        rond: 'M34 54l5 13M48 50l3 14M63 50v13M24 68l10 5',
      }[shape];
      return `<path d="${lines}" stroke="${c.dark}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
    }
    if (c.mark === 'taches') {
      const [x, y, u, v] = { cote: [40, 50, 72, 46], alerte: [40, 50, 72, 36], assis: [44, 82, 58, 54], rond: [34, 66, 64, 56] }[shape];
      return `<ellipse cx="${x}" cy="${y}" rx="15" ry="12" fill="${c.a}"/><ellipse cx="${u}" cy="${v}" rx="11" ry="9" fill="${c.b}"/>`;
    }
    if (c.mark === 'nuages') {
      const [x, y, u, v] = { cote: [44, 58, 74, 52], alerte: [44, 52, 72, 42], assis: [48, 78, 56, 60], rond: [42, 70, 70, 66] }[shape];
      return [[x, y, 1], [u, v, 0.75]].map(([a, b, s]) => `<path transform="translate(${a} ${b}) scale(${s})" d="M-9 4a4.5 4.5 0 0 1 1-8.5 7 7 0 0 1 13 0A4.5 4.5 0 0 1 8 4Z" fill="#fff" opacity=".9"/>`).join('');
    }
    return '';
  }
  function body(c, shape, uid) {
    const belly = {
      cote: '<ellipse cx="66" cy="79" rx="30" ry="9"',
      alerte: '<ellipse cx="62" cy="72" rx="26" ry="8"',
      assis: '<ellipse cx="78" cy="72" rx="10" ry="21"',
      rond: '<ellipse cx="66" cy="94" rx="34" ry="10"',
    }[shape];
    return `<clipPath id="${uid + shape}"><path d="${shapes[shape]}"/></clipPath><path d="${shapes[shape]}" fill="${c.base}"/><g clip-path="url(#${uid + shape})">${belly} fill="${c.light}"/>${marks(c, shape)}</g><path class="trait" d="${shapes[shape]}" fill="none" stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round"/>`;
  }
  // Un trait épais cerné d'un trait plus large : pattes et queue.
  const limb = (d, c, color, w, cls = '') =>
    `<path class="${cls} bord" d="${d}" fill="none" stroke="${c.line}" stroke-width="${w + 4.6}" stroke-linecap="round" stroke-linejoin="round"/><path class="${cls} plein" d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  function catHead(c, wear) {
    const point = c.mark === 'masque' ? c.dark : c.base;
    const face = 'M-21 3C-21-13-11-17 0-17s21 4 21 20C21 14 11 17.5 0 17.5S-21 14-21 3Z';
    return `<g class="ks-tete">
      <g class="ks-oreilles"><path d="M-19-5-18.5-25Q-17.5-29-14-26L-3-15Z" fill="${c.mark === 'taches' ? c.b : point}" stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M19-5 18.5-25Q17.5-29 14-26L3-15Z" fill="${c.mark === 'taches' ? c.a : point}" stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M-15.5-10-15.3-20.5-8.5-14.5ZM15.5-10 15.3-20.5 8.5-14.5Z" fill="#ffb3c0" opacity=".85"/></g>
      <path d="${face}" fill="${c.base}"/>
      ${c.mark === 'tigre' ? `<path d="M-5-16.5l1.5 7M1-17v8M7-16.5l-1.5 7M-20 1l6 1.5M-19 7l5.5-.5M20 1l-4 1.2" stroke="${c.dark}" stroke-width="2.7" stroke-linecap="round" fill="none"/>` : ''}
      ${c.mark === 'taches' ? `<path d="M-19.5-5C-18-14-11-17-3-17-2-9-6-3-13-2-17-1-19-2-19.5-5Z" fill="${c.b}"/><path d="M8-16.5c7 1 11 6 12 13-7 1-12-4-12-13Z" fill="${c.a}"/>` : ''}
      ${c.mark === 'masque' ? `<ellipse cx="4" cy="4" rx="13" ry="11.5" fill="${c.dark}" opacity=".82"/>` : ''}
      ${c.mark === 'nuages' ? '<path d="M-14-8a3.6 3.6 0 0 1 1-6.5A6 6 0 0 1-2-14.5 3.5 3.5 0 0 1-2-8Z" fill="#fff" opacity=".9"/>' : ''}
      <ellipse cx="4" cy="9.5" rx="9" ry="6.2" fill="${c.mark === 'masque' ? '#a98572' : c.light}"/>
      <path d="${face}" fill="none" stroke="${c.line}" stroke-width="2.4"/>
      <g class="ks-yeux">${[-5, 12].map((x) => `<ellipse cx="${x}" cy="0" rx="4.3" ry="5.2" fill="${c.eye}"/><ellipse cx="${x + 0.8}" cy=".3" rx="2.5" ry="4.3" fill="#1c1a2b"/><circle cx="${x + 1.8}" cy="-2" r="1.3" fill="#fff"/>`).join('')}</g>
      <path class="ks-yeux-clos" d="M-9.5 1q4.5 4 8.5 0M8 1q4 4 8.5 0" fill="none" stroke="${c.line}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M2 6.2h4.4L4.2 8.7Z" fill="#f07f96" stroke="#f07f96" stroke-width="1.2" stroke-linejoin="round"/>
      <path class="ks-bouche" d="M4.2 8.9v1.6M4.2 10.5q-2.4 3-5 1M4.2 10.5q2.4 3 5 1" fill="none" stroke="${c.line}" stroke-width="1.6" stroke-linecap="round"/>
      <g class="ks-baille"><ellipse cx="4.2" cy="12" rx="4.6" ry="5.4" fill="#8c2f48" stroke="${c.line}" stroke-width="1.5"/><ellipse cx="4.2" cy="15" rx="3" ry="2.2" fill="#ff9fb2"/></g>
      <path class="ks-langue" d="M2 11.5h4.6v3a2.3 2.3 0 0 1-4.6 0Z" fill="#ff8fa6"/>
      <path d="M-13 8.5-23 7M-13 11.5-22 13M17 8.5 26 7M17 11.5 25 13" stroke="${c.line}" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
      ${wear === 'lunettes' ? `<g transform="translate(3.5 0)">${glasses}</g>` : ''}
      ${hats[wear] || ''}
      ${wear === 'casque' ? '<path d="M-21 0C-23-27 23-27 21 0" fill="none" stroke="#352f5c" stroke-width="4.5"/><path d="M-19-6C-17-22 17-22 19-6" fill="none" stroke="#8d83dc" stroke-width="1.5"/><rect x="-26" y="-6" width="9" height="15" rx="4.5" fill="#7d6bff" stroke="#352f5c" stroke-width="1.8"/><rect x="17" y="-6" width="9" height="15" rx="4.5" fill="#7d6bff" stroke="#352f5c" stroke-width="1.8"/>' : ''}
    </g>`;
  }
  const neck = {
    echarpe: '<path d="M-13 0Q0 9 13 0l1.5 6Q0 16-14.5 6Z" fill="#ff7a59" stroke="#8c2f1c" stroke-width="2" stroke-linejoin="round"/><path class="ks-pan" d="M-9 7l-6 16 8 3 5-16Z" fill="#ff7a59" stroke="#8c2f1c" stroke-width="2" stroke-linejoin="round"/><path d="M-13 17l7.5 3M-5 6l-1.5 5M4 7l1 5" stroke="#ffd7a8" stroke-width="2.2" stroke-linecap="round"/>',
    noeud: `<g transform="translate(2 5)">${bow}</g>`,
  };
  // Place de la tête et du cou dans chaque posture.
  const joints = {
    cote: { head: [94, 40, 0], neck: [88, 53, -12] },
    alerte: { head: [98, 46, 6], neck: [91, 58, -10] },
    assis: { head: [68, 34, 0], neck: [67, 49, 0] },
    rond: { head: [84, 74, 7], neck: [82, 86, 0] },
  };
  const at = ([x, y, r]) => `translate(${x} ${y}) rotate(${r})`;
  const capes = {
    cote: 'M88 46C70 38 44 38 20 47 16 58 16 66 20 74 44 66 66 66 84 60Z',
    alerte: 'M90 48C78 30 50 24 26 40 16 50 14 58 16 66 40 52 66 48 84 62Z',
    assis: 'M72 48C56 46 36 62 26 90 40 96 54 94 62 90 66 76 70 62 76 54Z',
    rond: 'M84 62C64 50 34 52 18 72 16 82 18 88 22 92 40 82 60 78 80 82Z',
  };
  const tails = {
    cote: 'M29 60C16 60 6 50 9 34 10 28 15 25 18 29',
    alerte: 'M29 60C16 52 12 34 15 10',
    assis: 'M42 87C24 95 10 86 14 71 16 65 22 65 23 70',
    rond: 'M24 82C20 96 46 97 66 90',
  };
  const defs = `<svg class="ks-defs" width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="ks-aurore" x2="1" y2="1"><stop stop-color="#7ff0d4"/><stop offset=".5" stop-color="#8fb0ff"/><stop offset="1" stop-color="#f09bff"/></linearGradient>
    <linearGradient id="ks-nuit" x2=".5" y2="1"><stop stop-color="#4c47b5"/><stop offset="1" stop-color="#231f63"/></linearGradient>
    <linearGradient id="ks-ouate" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#f3f7ff"/><stop offset="1" stop-color="#c6d8ff"/></linearGradient>
    <linearGradient id="ks-or" x2="1" y2="1"><stop stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd457"/><stop offset="1" stop-color="#ff9d5c"/></linearGradient>
    <linearGradient id="ks-savon" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".4" stop-color="#a9e6ff" stop-opacity=".45"/><stop offset="1" stop-color="#d5a8ff" stop-opacity=".7"/></linearGradient>
  </defs></svg>`;
  // Les dégradés communs sont posés une fois dans la page, au premier dessin.
  function palette() {
    if (!document.querySelector('.ks-defs')) document.body.insertAdjacentHTML('beforeend', defs);
  }
  function catArt(coat, wear = '', pose = 'assis') {
    palette();
    const c = coats[coat],
      uid = 'ksc' + ++serial,
      far = c.mark === 'masque' ? '#6b4c3e' : c.dark,
      paw = c.mark === 'masque' ? c.dark : c.base,
      tail = c.mark === 'taches' ? c.b : c.mark === 'masque' ? c.dark : c.base;
    const cape = (p) => (wear === 'cape' ? `<g class="ks-cape">${starry(capes[p])}${({ cote: [[34, 52, 1], [52, 48, 0.7], [68, 53, 1.1], [27, 65, 0.7]], alerte: [[34, 46, 1], [54, 38, 0.8], [70, 45, 1], [24, 56, 0.7]], assis: [[46, 68, 1], [38, 82, 0.8], [58, 58, 0.8], [54, 84, 1.1]], rond: [[34, 70, 1], [50, 62, 0.8], [66, 68, 1], [27, 82, 0.7]] })[p].map((s) => star(...s)).join('')}</g>` : '');
    const legs = (list, color) => list.map((k) => limb('', c, color, 7.5, 'jambe-' + k)).join('');
    const stand = (p) => `<g class="ks-p ks-p-${p}">
      ${p === 'cote' ? limb(tails.cote, c, tail, 6.5, 'queue') : `<path d="M27 62C8 58 4 36 9 8 11 2 21 2 21 10l4 5-3 5 5 6-3 6 6 7-3 6 7 7Z" fill="${tail}" stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round"/>`}
      ${p === 'cote' ? legs(['al', 'pl'], far) + body(c, p, uid) + legs(['ap', 'pp'], paw) : limb('M36 68 31 90', c, far, 7.5) + limb('M86 66 92 90', c, far, 7.5) + limb('M42 68 41 90', c, paw, 7.5) + limb('M80 66 80 90', c, paw, 7.5) + body(c, p, uid)}
      ${cape(p)}</g>`;
    return `<svg class="ks-chat" viewBox="-6 -20 140 118" data-pose="${pose}" aria-hidden="true" focusable="false">
      <ellipse class="ks-ombre" cx="60" cy="94" rx="40" ry="4" fill="#0a0f22" opacity=".22"/>
      ${stand('cote')}${stand('alerte')}
      <g class="ks-p ks-p-assis">
        <g class="ks-queue-assise">${limb(tails.assis, c, tail, 6.5)}</g>
        ${limb('M72 66 70 89', c, far, 7.5)}${body(c, 'assis', uid)}
        <path d="M37 91C34 78 44 70 54 74 62 78 63 88 60 91" fill="${c.base}" stroke="${c.line}" stroke-width="2.2" stroke-linecap="round"/>
        ${limb('M53 90h7', c, paw, 6)}
        ${cape('assis')}
        <g class="ks-appui">${limb('M79 66 80 89', c, paw, 7.5)}</g>
        <g class="ks-patte">${limb('M76 64C86 66 92 60 90 50', c, paw, 7.5)}</g>
      </g>
      <g class="ks-p ks-p-rond">${body(c, 'rond', uid)}${cape('rond')}${limb(tails.rond, c, tail, 6.5)}</g>
      ${neck[wear] ? `<g class="ks-cou">${neck[wear]}</g>` : ''}
      <g class="ks-place">${catHead(c, wear)}</g>
      <g class="ks-zzz" fill="none" stroke="var(--ks-trait)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M104 44h7l-7 8h7"/><path d="M114 28h8l-8 9h8"/><path d="M106 12h9l-9 10h9"/></g>
    </svg>`;
  }
  // Une posture = un groupe visible, la tête et le cou replacés.
  function catPose(svg, pose) {
    svg.dataset.pose = pose;
    svg.querySelector('.ks-place').setAttribute('transform', at(joints[pose].head));
    svg.querySelector('.ks-cou')?.setAttribute('transform', at(joints[pose].neck));
  }
  function limbTo(svg, name, d) {
    for (const node of svg.querySelectorAll('.' + name)) node.setAttribute('d', d);
  }
  // Allure : chaque patte pousse au sol puis revient en l'air. Marche à quatre temps, galop par paires.
  const gaits = {
    marche: { stride: 15, duty: 0.62, lift: 6, beat: { pp: 0, ap: 0.25, pl: 0.5, al: 0.75 } },
    course: { stride: 30, duty: 0.42, lift: 11, beat: { pp: 0, pl: 0.1, ap: 0.5, al: 0.6 } },
  };
  const hips = { pp: [37, 68], pl: [32, 67], ap: [86, 67], al: [80, 67] };
  function walkCat(svg, phase, run, still) {
    const g = run ? gaits.course : gaits.marche;
    for (const [k, [x, y]] of Object.entries(hips)) {
      const p = (phase + g.beat[k]) % 1,
        push = p < g.duty,
        u = push ? p / g.duty : (p - g.duty) / (1 - g.duty);
      const dx = still ? 0 : push ? g.stride * (0.5 - u) : g.stride * (u - 0.5),
        up = still || push ? 0 : g.lift * Math.sin(u * Math.PI);
      const fx = x + dx + 1,
        fy = 89.5 - up,
        back = k[0] === 'p' ? -3.5 : 2.5;
      limbTo(svg, 'jambe-' + k, `M${x} ${y}Q${(x + dx * 0.3 + back).toFixed(1)} ${((y + fy) / 2).toFixed(1)} ${fx.toFixed(1)} ${fy.toFixed(1)}h2.5`);
    }
    const s = still ? 0 : Math.sin(phase * Math.PI * 2),
      c = still ? 0 : Math.cos(phase * Math.PI * 2);
    const w = run ? 10 : 4;
    limbTo(svg, 'queue', run && !still ? `M29 60C16 ${56 + s * 5} 4 ${50 + c * w} -8 ${50 - s * w}` : `M29 60C${16 + s * 2} 60 ${6 + s * w} 50 ${9 + s * w} 34 ${10 + c * w} 28 ${15 + c * w} 25 ${18 + c * w} 29`);
    const [hx, hy] = joints.cote.head;
    svg.querySelector('.ks-place').setAttribute('transform', `translate(${(hx + (run ? c * 2 : 0)).toFixed(1)} ${(hy + (still ? 0 : run ? s * 2.5 : Math.sin(phase * Math.PI * 4) * 1.2)).toFixed(1)}) rotate(${run ? 4 : 0})`);
    return run && !still ? s : 0;
  }

  // ---- Le petit nuage. Corps du logo Kumo, avec bras, jambes et expressions. Sol à y = 112.
  const puff = 'M31 86C12 86 8 63 24 58 21 40 39 32 50 39 58 21 86 25 88 45 106 43 112 66 101 77 97 84 92 86 86 86Z';
  const cloudWearFront = {
    echarpe: '<path d="M27 78Q59 94 100 78l2 8Q60 104 25 86Z" fill="#ff7a59" stroke="#8c2f1c" stroke-width="2.2" stroke-linejoin="round"/><path d="M80 89l5 17 9-3-5-17Z" fill="#ff7a59" stroke="#8c2f1c" stroke-width="2.2" stroke-linejoin="round"/><path d="M42 86l-1.5 7M59 89v7M75 87l1.5 6M84 99l8-2.5" stroke="#ffd7a8" stroke-width="2.5" stroke-linecap="round"/>',
    noeud: `<g transform="translate(59 87) scale(1.15)">${bow}</g>`,
    lunettes: `<g transform="translate(59 59) scale(1.18)">${glasses}</g>`,
    casque: '<path d="M22 60C16 6 106 8 102 60" fill="none" stroke="#352f5c" stroke-width="5"/><path d="M27 44C36 18 84 18 95 44" fill="none" stroke="#8d83dc" stroke-width="1.6"/><rect x="13" y="51" width="13" height="21" rx="6" fill="#7d6bff" stroke="#352f5c" stroke-width="2"/><rect x="97" y="51" width="13" height="21" rx="6" fill="#7d6bff" stroke="#352f5c" stroke-width="2"/>',
  };
  function cloudArt({ wear = '', pose = 'debout', face = 'normal', extra = '' } = {}) {
    palette();
    const line = '#5474d6',
      member = (d) => `<path d="${d}" stroke="${line}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#dfe9ff" stroke-width="5.8" fill="none" stroke-linecap="round"/>`;
    const leg = (side, x) => `<g class="ks-j${side}">${member(`M${x} 84V104`)}<path d="M${x - 5} 109.5c-1.5-7 9-8.5 12-3 1.2 3 0 4.5-2 4.5h-7.5q-2 0-2.5-1.5Z" fill="#7f9df4" stroke="${line}" stroke-width="2.2" stroke-linejoin="round"/></g>`;
    const hat = hats[wear] || (extra === 'chantier' ? helmet : '');
    const uid = 'ksn' + ++serial;
    return `<svg class="ks-nuage" viewBox="0 0 120 116" data-pose="${pose}" data-face="${face}" aria-hidden="true" focusable="false">
      <ellipse class="ks-ombre" cx="60" cy="112" rx="32" ry="3.5" fill="#0a0f22" opacity=".22"/>
      <g class="ks-corps">
      ${wear === 'cape' ? `<g class="ks-cape">${starry('M30 60C18 78 12 94 10 106 36 100 84 100 112 106 110 92 104 78 94 60Z')}${star(24, 92, 1.1)}${star(102, 94, 1.1)}${star(20, 101, 0.7)}</g>` : ''}
      ${leg('g', 48)}${leg('d', 71)}
      <g class="ks-bg">${member('M25 70 11 81')}</g>
      <path d="${puff}" fill="url(#ks-ouate)"/>
      <clipPath id="${uid}"><path d="${puff}"/></clipPath><g clip-path="url(#${uid})"><path d="M8 74C24 82 40 76 52 80S88 84 108 68V92H8Z" fill="#a9c2ff" opacity=".45"/><path d="M57 38C62 30 74 29 80 36M27 62C27 56 31 53 36 53" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></g>
      <path d="${puff}" fill="none" stroke="${line}" stroke-width="2.8" stroke-linejoin="round"/>
      <g class="ks-visage">
        <ellipse cx="40" cy="69" rx="5" ry="3.2" fill="#ffb2c8" opacity=".8"/><ellipse cx="78" cy="69" rx="5" ry="3.2" fill="#ffb2c8" opacity=".8"/>
        <g class="f-normal"><path class="ks-cils" d="M50 55v7M68 55v7" stroke="#364fbd" stroke-width="6.2" stroke-linecap="round"/><path d="M54.5 68.5q4.5 5 9 0" stroke="#364fbd" stroke-width="2.7" stroke-linecap="round" fill="none"/></g>
        <g class="f-heureux" fill="none" stroke="#364fbd" stroke-linecap="round"><path d="M45.5 60q4.5-7 9 0M63.5 60q4.5-7 9 0" stroke-width="3.7"/><path d="M53 66.5h12q-1 8-6 8t-6-8Z" fill="#364fbd" stroke-width="2" stroke-linejoin="round"/><path d="M56.5 72.5q2.5-2 5 0" stroke="#ff9fb8" stroke-width="2.2"/></g>
        <g class="f-dort" fill="none" stroke="#364fbd" stroke-linecap="round"><path d="M45.5 58q4.5 5 9 0M63.5 58q4.5 5 9 0" stroke-width="3.4"/><ellipse cx="59" cy="70" rx="2.6" ry="2.3" stroke-width="2.2"/></g>
        <g class="f-surpris"><g fill="#fff" stroke="#364fbd" stroke-width="2.6"><circle cx="50" cy="57" r="6"/><circle cx="68" cy="57" r="6"/></g><circle cx="50" cy="57" r="2.4" fill="#364fbd"/><circle cx="68" cy="57" r="2.4" fill="#364fbd"/><ellipse cx="59" cy="71.5" rx="3.3" ry="4" fill="#364fbd"/></g>
        <g class="f-clin" fill="none" stroke="#364fbd" stroke-linecap="round"><path d="M50 55v7" stroke-width="6.2"/><path d="M63.5 59.5q4.5-5 9 0" stroke-width="3.7"/><path d="M54 67.5q5 7 10.5 0" stroke-width="2.7"/></g>
      </g>
      ${cloudWearFront[wear] || ''}
      ${hat ? `<g transform="translate(66 46) scale(1.18)">${hat}</g>` : ''}
      <g class="ks-bd">${member('M97 70 111 81')}${extra === 'chantier' ? '<g class="ks-outil"><path d="M109 88V60" stroke="#8a5a2b" stroke-width="4.5" stroke-linecap="round"/><path d="M99 55h18q3 0 3 3v5H99Z" fill="#cbd6ea" stroke="#3f4c74" stroke-width="2.2" stroke-linejoin="round"/></g>' : `<g class="ks-parapluie" transform="rotate(-17 110 82) translate(-2 -15)"><path d="M109 84V20" stroke="#5b4a8a" stroke-width="3.4" stroke-linecap="round"/><path d="M58 24C64-14 148-14 156 24 150 19 142 19 137 24 131 18 119 18 107 24 98 18 86 18 78 24 72 19 64 19 58 24Z" fill="#7e8cf5" stroke="#3a3f8f" stroke-width="2.6" stroke-linejoin="round"/><path d="M107 24C104 6 106-2 107-6 98 0 82 10 78 24" fill="#a4aefc" opacity=".7"/><path d="M107-7v-5" stroke="#3a3f8f" stroke-width="3.4" stroke-linecap="round"/></g>`}</g>
      <path class="ks-eclat" d="M103 22q1.4 7.5 8 9-6.6 1.5-8 9-1.4-7.5-8-9 6.6-1.5 8-9Z" fill="#fff" stroke="#8fb0ff" stroke-width="1.4" stroke-linejoin="round"/>
      </g>
      <g class="ks-zzz" fill="none" stroke="var(--ks-trait)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M92 40h8l-8 9h8"/><path d="M102 22h9l-9 10h9"/><path d="M94 4h10L94 15h10"/></g>
    </svg>`;
  }

  // ---- La boucle : une seule pour tout, qui s'endort jusqu'au prochain rendez-vous.
  const actors = new Set();
  let raf = 0,
    alarm = 0,
    before = 0,
    frames = 0;
  function wake() {
    if (raf || document.hidden || !actors.size) return;
    clearTimeout(alarm);
    alarm = 0;
    before = now();
    raf = requestAnimationFrame(turn);
  }
  function turn(time) {
    raf = 0;
    frames++;
    const dt = clamp((time - before) / 1000, 0.001, 0.05);
    before = time;
    let next = Infinity;
    for (const actor of actors) next = Math.min(next, actor.step(time, dt));
    if (next < 24) raf = requestAnimationFrame(turn);
    else if (next < Infinity) {
      clearTimeout(alarm);
      alarm = setTimeout(wake, next);
    }
  }
  function rest() {
    cancelAnimationFrame(raf);
    clearTimeout(alarm);
    raf = alarm = 0;
  }

  // ---- Le monde : une couche sous les menus et les fenêtres. Dans l'onglet Spécial, elle passe devant.
  let world = null;
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, touch: false, at: 0 };
  let typed = -1e9,
    field = null;
  function ground() {
    if (!world) {
      palette();
      world = document.createElement('div');
      world.id = 'ks-monde';
      world.setAttribute('aria-hidden', 'true');
      world.setAttribute('translate', 'no');
      document.body.append(world);
    }
    return world;
  }
  const boxes = new Map();
  // Position d'un élément visible, relue au plus trois fois par seconde.
  function box(selector) {
    const old = boxes.get(selector);
    if (old && now() - old.at < 320) return old.r;
    const r = document.querySelector(selector)?.getBoundingClientRect();
    const value = r?.width && r.height && r.right > 0 && r.left < innerWidth ? r : null;
    boxes.set(selector, { at: now(), r: value });
    return value;
  }
  const composer = () => box('#composer');
  const typing = () => now() - typed < 2600;
  function hearts(x, y, count) {
    if (!moving()) count = 1;
    for (let i = 0; i < count; i++) {
      const h = document.createElement('i');
      h.className = 'ks-coeur';
      h.style.cssText = `left:${x + (i - (count - 1) / 2) * 15}px;top:${y}px;--d:${i * 170}ms;--dx:${rand(-12, 12)}px`;
      h.innerHTML = '<svg viewBox="0 0 20 20"><path fill="#ff7f9f" stroke="#b8395c" stroke-width="1.3" d="M10 17.5C2.5 12 1.2 8.7 1.2 6.2A4.5 4.5 0 0 1 10 4.7a4.5 4.5 0 0 1 8.8 1.5c0 2.5-1.3 5.8-8.8 11.3Z"/></svg>';
      ground().append(h);
      setTimeout(() => h.remove(), 1900 + i * 170);
    }
  }

  // ---- Corps du chat : ce qui se dessine, sans décider de rien.
  class CatBody {
    constructor(host, scale) {
      this.el = document.createElement('div');
      this.el.className = 'ks-acteur';
      host.append(this.el);
      this.scale = scale;
      this.dir = 1;
      this.phase = 0;
      this.dress();
    }
    dress() {
      this.key = set.coat + worn(set.catWear);
      this.el.innerHTML = catArt(set.coat, worn(set.catWear));
      this.svg = this.el.firstChild;
      this.pose = '';
      this.show('assis');
    }
    show(pose, act = '') {
      if (this.pose !== pose) {
        this.pose = pose;
        catPose(this.svg, pose);
        if (pose === 'cote') walkCat(this.svg, this.phase, false, true);
      }
      if (this.svg.dataset.act !== act) this.svg.dataset.act = act;
    }
    // Avance de `step` pixels : la foulée suit la distance, les pattes ne glissent pas.
    walk(step, speed) {
      const run = speed > 175 * this.scale;
      this.show('cote');
      this.phase = (this.phase + step / (this.unit * (run ? 71 : 24))) % 1;
      return walkCat(this.svg, this.phase, run, false) * 4;
    }
    get unit() {
      return this.width / 140;
    }
    get width() {
      return 84 * this.scale;
    }
    place(x, y, tilt = 0, lift = 0) {
      const w = this.width;
      this.svg.dataset.sens = this.dir;
      this.el.style.width = w + 'px';
      this.el.style.transform = `translate3d(${(x - w / 2).toFixed(1)}px,${(y - w * 0.802 - lift).toFixed(1)}px,0) scaleX(${this.dir}) rotate(${tilt.toFixed(1)}deg)`;
    }
  }

  // ---- Le chat compagnon : ce qu'il a en tête.
  const cat = {
    on: false,
    start() {
      this.body = new CatBody(ground(), set.size / 100);
      const c = composer();
      Object.assign(this, { on: true, x: c ? c.right - 60 : innerWidth - 70, y: c ? c.top + 1 : innerHeight - 30, vx: 0, vy: 0, mode: 'repos', since: now(), next: now() + 1800, act: '' });
      // Il attend sur place que le pointeur bouge.
      this.goal = { x: this.x, y: this.y, edge: true };
      this.body.dir = -1;
      actors.add(this);
      wake();
    },
    stop() {
      this.on = false;
      actors.delete(this);
      this.body?.el.remove();
      this.tag?.remove();
      this.tag = null;
    },
    // Où aller : à côté du pointeur, jamais dessus, jamais sur la saisie.
    target() {
      const w = this.body.width,
        c = composer();
      let x, y;
      if (typing() && (c || field?.isConnected)) {
        const r = c || field.getBoundingClientRect();
        x = r.right - w * 0.5;
        y = r.top + 1;
      } else if (this.goal) ({ x, y } = this.goal);
      else {
        // Le chat reste du côté où il se trouve, pour ne pas traverser le pointeur.
        const side = this.x < pointer.x ? -1 : 1;
        x = pointer.x + side * (w * 0.5 + 26);
        if (x < w / 2 || x > innerWidth - w / 2) x = pointer.x - side * (w * 0.5 + 26);
        y = pointer.y + w * 0.36;
      }
      x = clamp(x, w * 0.45, innerWidth - w * 0.45);
      y = clamp(y, w, innerHeight - 4);
      const avoid = [c, typing() && field?.isConnected ? field.getBoundingClientRect() : null];
      for (const r of avoid) if (r && x > r.left - w / 2 && x < r.right + w / 2 && y > r.top + 1 && y - w * 0.8 < r.bottom) y = Math.max(w * 0.8, r.top + 1);
      return { x, y };
    },
    do(act, ms, pose = 'assis') {
      this.mode = 'repos';
      this.act = act;
      this.body.show(pose, act);
      this.next = now() + ms;
    },
    settle() {
      this.vx = this.vy = 0;
      if (this.goal?.nest) return this.do('dort', 60000, 'rond');
      this.mode = 'repos';
      this.since = now();
      this.act = 'debout';
      this.body.show('cote');
      walkCat(this.body.svg, this.body.phase, false, true);
      this.next = now() + 420;
      if (this.goal?.edge === false) {
        // Au doigt : il rejoint le toucher, puis va se poser au bord.
        this.goal = { x: innerWidth, y: this.y, edge: true };
        this.next = now() + 1300;
      } else if (this.goal) this.body.dir = -1;
    },
    leap(x, y, ms, high) {
      this.mode = 'bond';
      this.jump = { x0: this.x, y0: this.y, x, y, high, t: now(), ms };
      this.body.show('cote');
      if (Math.abs(x - this.x) > 4) this.body.dir = x > this.x ? 1 : -1;
      wake();
    },
    startle() {
      if (!moving()) return;
      this.leap(this.x, this.y, 380, 20 * this.body.scale);
      this.body.show('alerte', 'peur');
      this.jump.stay = true;
    },
    step(time, dt) {
      const b = this.body;
      if (!moving()) {
        const c = composer(),
          w = b.width;
        this.x = innerWidth - w * 0.6;
        this.y = c ? c.top + 1 : innerHeight - 4;
        if (c && c.right - w * 0.6 < this.x && c.right > innerWidth * 0.5) this.x = c.right - w * 0.6;
        b.dir = -1;
        b.show('assis', this.act === 'ronron' && time < this.next ? 'ronron' : '');
        b.place(this.x, this.y);
        return this.act === 'ronron' && time < this.next ? this.next - time + 30 : 1000;
      }
      if (this.mode === 'bond') {
        const j = this.jump,
          u = Math.min(1, (time - j.t) / j.ms);
        this.x = j.x0 + (j.x - j.x0) * u;
        this.y = j.y0 + (j.y - j.y0) * u;
        b.place(this.x, this.y, j.stay ? 0 : (u - 0.5) * 26, Math.sin(u * Math.PI) * j.high);
        if (u < 1) return 0;
        this.mode = 'repos';
        this.since = time;
        if (j.stay) this.do('peur', 420, 'alerte');
        else this.do('joue', 1300);
        return 0;
      }
      const goal = this.target(),
        dx = goal.x - this.x,
        dy = goal.y - this.y,
        far = Math.hypot(dx, dy);
      if (this.mode === 'repos') {
        const asleep = this.act === 'dort',
          reach = typing() || this.goal ? 26 : asleep ? 260 : 84;
        if (far > reach && (time >= this.next || this.act !== 'peur')) {
          if (asleep && !typing()) {
            // Réveil : il s'étire avant de repartir.
            this.do('baille', 1100);
            this.since = time;
            return 1100;
          }
          if (this.act !== 'baille' || time >= this.next || typing()) {
            this.mode = 'va';
            this.act = '';
          }
        }
      }
      if (this.mode === 'repos') {
        if (time >= this.next) this.muse(time, far);
        if (this.mode !== 'repos') return 0;
        // Il regarde le pointeur.
        if (!asleepish(this.act) && Math.abs(pointer.x - this.x) > 26 && !this.goal) b.dir = pointer.x > this.x ? 1 : -1;
        b.place(this.x, this.y);
        return Math.max(30, this.next - time);
      }
      const pace = set.speed / 100,
        top = clamp(far * 2.6, 70, 560) * pace,
        k = 1 - Math.exp(-dt * 5.5);
      const wanted = Math.min(top, far / dt);
      this.vx += ((dx / (far || 1)) * wanted - this.vx) * k;
      this.vy += ((dy / (far || 1)) * wanted - this.vy) * k;
      const v = Math.hypot(this.vx, this.vy);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (Math.abs(this.vx) > 14) b.dir = this.vx > 0 ? 1 : -1;
      const tilt = b.walk(v * dt, v);
      b.place(this.x, this.y, tilt * 0.8 + clamp((this.vy / (v || 1)) * 9 * (v / 300), -9, 9), Math.abs(tilt) * 0.8);
      if (far < 7) this.settle();
      return 0;
    },
    // Que fait un chat qui n'a rien à faire ?
    muse(time, far) {
      const idle = time - Math.max(this.since, pointer.at);
      if (this.act === 'dort') return this.do('dort', 60000, 'rond');
      if (idle > 26000) {
        // Il ne dort pas sur un message : son coin est au bout de la saisie.
        const c = composer(),
          w = this.body.width,
          x = c ? c.right - w * 0.6 : innerWidth - w * 0.6,
          y = c ? c.top + 1 : innerHeight - 6;
        if (Math.hypot(x - this.x, y - this.y) < 30) return this.do('dort', 60000, 'rond');
        this.goal = { x, y, edge: true, nest: true };
        this.mode = 'va';
        this.act = '';
        return wake();
      }
      if (idle > 17000 && this.act !== 'baille') return this.do('baille', 1500);
      const near = !pointer.touch && !this.goal && far < 110 && time - pointer.at < 1600;
      if (near && Math.random() < 0.5) return this.do('joue', 1500);
      if (near && Math.random() < 0.3) {
        const goal = this.target();
        return this.leap(goal.x, goal.y, 430, 34);
      }
      if (this.act === '' && Math.random() < 0.45) return this.do('leche', 2600);
      this.do('', rand(1800, 4200));
    },
    purr() {
      this.since = now();
      this.do('ronron', 2800, this.act === 'dort' ? 'rond' : 'assis');
      hearts(this.x, this.y - this.body.width * 0.78, 3);
      if (set.name) {
        this.tag?.remove();
        const tag = (this.tag = document.createElement('span'));
        tag.className = 'ks-nom';
        tag.textContent = set.name;
        ground().append(tag);
        tag.style.left = clamp(this.x, tag.offsetWidth / 2 + 6, innerWidth - tag.offsetWidth / 2 - 6) + 'px';
        tag.style.top = this.y + 3 + tag.offsetHeight < innerHeight ? this.y + 3 + 'px' : this.y - this.body.width * 0.3 + 'px';
        setTimeout(() => tag.remove(), 2600);
      }
      wake();
    },
    hit(x, y) {
      const w = this.body.width;
      return Math.abs(x - this.x) < Math.max(24, w * 0.34) && y < this.y + 4 && y > this.y - Math.max(44, w * 0.72);
    },
    react(kind) {
      if (!moving() || this.mode !== 'repos') return;
      if (kind === 'message') {
        this.since = now();
        this.startle();
      } else if (kind === 'niveau') {
        this.leap(this.x, this.y, 420, 34);
        hearts(this.x, this.y - this.body.width * 0.8, 3);
      } else if (kind === 'envoi' && this.act !== 'dort') {
        this.do('content', 1100);
        wake();
      }
    },
  };
  const asleepish = (act) => act === 'dort' || act === 'ronron';

  // ---- Le petit nuage : il entre par un bord, fait un tour, puis repart.
  const music = new Set();
  const listening = () => {
    for (const m of music) if (!m.isConnected || m.paused || m.muted) music.delete(m);
    return music.size > 0 || (inside() && KumoActivity.detail(me()).includes('ka-album'));
  };
  const night = () => new Date().getHours() >= 23 || new Date().getHours() < 6;
  const quiet = () => inside() && me()?.status === 'busy';
  const lines = {
    calme: ['Coucou !', 'Belle journée, non ?', 'Je passais par là.', 'Quelle vue, d’ici !', 'Tu veux qu’on papote ?', 'Pense à boire un peu d’eau.', 'J’ai compté les étoiles : il y en a beaucoup.', 'Je ne pleus jamais, promis.'],
    nuit: ['Il est tard, non ?', 'Je pique un petit somme…', 'Bonne nuit, bientôt ?'],
    musique: ['J’adore ce morceau !', 'On danse ?'],
    vocal: ['Oh, du monde en vocal !', 'Bienvenue !'],
    message: ['Un message pour toi !'],
    niveau: ['Niveau suivant, bravo !'],
    pris: ['Hé, ça chatouille !', 'Je vole !'],
  };
  const rests = { discrete: [240, 480], normale: [70, 160], bavarde: [12, 30] };
  const stays = { discrete: 2, normale: 4, bavarde: 8 };
  const cloud = {
    on: false,
    size: 64,
    start() {
      this.el = document.createElement('div');
      this.el.className = 'ks-acteur ks-nue';
      ground().append(this.el);
      this.dress();
      Object.assign(this, { on: true, mode: 'dehors', until: now() + 1600, plan: [], dir: -1, x: innerWidth + 80, y: innerHeight, said: 0 });
      this.el.hidden = true;
      this.el.onpointerdown = (e) => this.grab(e);
      actors.add(this);
      wake();
    },
    stop() {
      this.on = false;
      actors.delete(this);
      this.el?.remove();
      this.hush();
    },
    dress() {
      this.key = worn(set.cloudWear);
      this.el.innerHTML = cloudArt({ wear: this.key });
      this.svg = this.el.firstChild;
    },
    look(pose, face = 'normal') {
      if (this.svg.dataset.pose !== pose) this.svg.dataset.pose = pose;
      if (this.svg.dataset.face !== face) this.svg.dataset.face = face;
      const wet = quiet() && !['pris', 'tombe', 'dort'].includes(pose);
      this.svg.classList.toggle('ks-pluie', wet);
    },
    // Bords utiles : la barre des serveurs reste libre.
    range() {
      const r = box('#servers'),
        half = this.size * 0.55;
      let left = half,
        right = innerWidth - half;
      if (r && r.height > r.width) {
        if (r.left < innerWidth / 2) left = r.right + half;
        else right = r.left - half;
      }
      return { left, right, side: left > half ? 1 : right < innerWidth - half ? -1 : 0 };
    },
    // Le sol suit le haut de la saisie et de la carte de compte.
    floor(x) {
      let y = innerHeight - 1;
      const reach = this.size * 0.36;
      for (const s of ['#composer', '#account', '#call', '#servers']) {
        const r = box(s);
        if (r && !(s === '#servers' && r.height > r.width) && r.height < 200 && r.top > innerHeight * 0.4 && x > r.left - reach && x < r.right + reach) y = Math.min(y, r.top + 1);
      }
      return y;
    },
    draw(lift = 0) {
      const w = this.size;
      this.el.style.transform = `translate3d(${(this.x - w / 2).toFixed(1)}px,${(this.y - w * 0.94 - lift).toFixed(1)}px,0)`;
      const turned = this.dir < 0 && this.mode !== 'coucou';
      this.svg.dataset.sens = turned ? -1 : 1;
      this.svg.style.transform = turned ? 'scaleX(-1)' : '';
      if (this.bubble) this.hang();
    },
    say(kind, sure = false) {
      const time = now();
      if (!set.talk || quiet() || this.bubble || time - this.said < (sure ? 9000 : 45000)) return;
      if (!sure && Math.random() > 0.45) return;
      this.said = time;
      const b = (this.bubble = document.createElement('span'));
      b.className = 'ks-bulle';
      b.textContent = t(pick(lines[kind]));
      ground().append(b);
      b.half = b.offsetWidth / 2;
      this.hang();
      this.hushing = setTimeout(() => this.hush(), 3400);
    },
    hang() {
      const x = clamp(this.x, this.bubble.half + 8, innerWidth - this.bubble.half - 8);
      this.bubble.style.transform = `translate3d(${(x - this.bubble.half).toFixed(1)}px,${(this.y - this.size * 1.04).toFixed(1)}px,0) translateY(-100%)`;
      this.bubble.style.setProperty('--pointe', (this.x - x + this.bubble.half).toFixed(0) + 'px');
    },
    hush() {
      clearTimeout(this.hushing);
      this.bubble?.remove();
      this.bubble = null;
    },
    enter() {
      const r = this.range(),
        side = r.side || pick([1, -1]);
      this.edge = side;
      this.el.hidden = false;
      this.visits = stays[set.pace] + Math.floor(rand(0, 3));
      this.x = side > 0 ? innerWidth + this.size * 0.02 : -this.size * 0.02;
      this.y = this.floor(clamp(this.x, 1, innerWidth - 1));
      this.dir = -side;
      this.mode = 'coucou';
      this.until = now() + 2100;
      this.svg.style.setProperty('--penche', side > 0 ? '-14deg' : '14deg');
      this.look('coucou', 'normal');
      this.draw();
    },
    stroll() {
      const r = this.range();
      const go = clamp(this.x + rand(80, 320) * (this.x < r.left + 90 ? 1 : this.x > r.right - 90 ? -1 : pick([1, -1])), r.left, r.right);
      this.walkTo(go);
    },
    walkTo(x, then = '') {
      this.goal = x;
      this.after = then;
      this.mode = 'marche';
      this.dir = x > this.x ? 1 : -1;
      this.look('marche');
    },
    act(pose, face, ms) {
      this.mode = 'pose';
      this.look(pose, face);
      this.until = now() + ms;
    },
    muse() {
      if (this.visits-- <= 0) {
        const r = this.range();
        const side = r.side || (this.x > innerWidth / 2 ? 1 : -1);
        return this.walkTo(side > 0 ? innerWidth + this.size : -this.size, 'dehors');
      }
      if (listening()) {
        this.visits = Math.max(this.visits, 1);
        this.say('musique');
        return this.act('danse', 'heureux', 5200);
      }
      const last = this.svg.dataset.pose;
      if (last !== 'marche' && Math.random() < 0.6) return this.stroll();
      if (night() && Math.random() < 0.7) {
        this.say('nuit');
        return this.act('dort', 'dort', rand(14000, 26000));
      }
      const roll = Math.random();
      if (roll < 0.4) {
        this.act('assis', 'normal', rand(4000, 8000));
        return this.say('calme');
      }
      if (roll < 0.6) return this.act('salut', 'clin', 1800);
      if (roll < 0.72) return this.act('fete', 'heureux', 1300);
      if (roll < 0.84) return this.act('dort', 'dort', rand(6000, 12000));
      this.act('debout', 'normal', rand(1600, 3200));
      this.say('calme');
    },
    step(time, dt) {
      if (!inside() || $('#app').hidden) {
        this.el.hidden = true;
        this.mode = 'dehors';
        this.until = time + 3000;
        return 2000;
      }
      if (!moving()) {
        const r = this.range();
        this.el.hidden = false;
        this.hush();
        // Du côté opposé au chat, assis et immobile.
        const c = composer();
        this.mode = 'pose';
        this.until = 0;
        this.visits = 1;
        this.dir = 1;
        this.x = c ? c.left + this.size * 0.6 : r.left;
        this.y = this.floor(this.x);
        this.look('assis', night() ? 'dort' : 'normal');
        this.draw();
        return 1200;
      }
      if (this.mode === 'pris') return Infinity;
      if (this.mode === 'dehors') {
        if (time < this.until) return this.until - time;
        this.enter();
      }
      if (this.mode === 'coucou') {
        this.draw();
        if (time < this.until) return this.until - time;
        const r = this.range();
        if (set.pace === 'discrete' && Math.random() < 0.5) this.walkTo(this.edge > 0 ? innerWidth + this.size : -this.size, 'dehors');
        else this.walkTo(this.edge > 0 ? r.right - rand(20, 160) : r.left + rand(20, 160));
      }
      if (this.mode === 'tombe') {
        this.v += 2300 * dt;
        this.y += this.v * dt;
        const y = this.floor(clamp(this.x, 1, innerWidth - 1));
        if (this.y >= y) {
          this.y = y;
          if (this.v > 520) {
            this.v *= -0.32;
            this.y -= 1;
          } else {
            this.v = 0;
            this.act('atterrit', 'surpris', 620);
          }
        }
        this.draw();
        return 0;
      }
      if (this.mode === 'saut') {
        const j = this.hop,
          u = Math.min(1, (time - j.t) / j.ms);
        this.x = j.x0 + (j.x - j.x0) * u;
        this.y = j.y0 + (j.y - j.y0) * u;
        this.draw(Math.sin(u * Math.PI) * j.high);
        if (u < 1) return 0;
        this.mode = 'marche';
        this.look('marche');
      }
      if (this.mode === 'marche') {
        const left = this.goal - this.x;
        if (Math.abs(left) < 2) {
          if (this.after === 'dehors') {
            const [a, b] = rests[set.pace];
            this.mode = 'dehors';
            this.el.hidden = true;
            this.hush();
            this.until = time + rand(a, b) * 1000;
            return this.until - time;
          }
          this.act('debout', 'normal', rand(500, 1200));
          this.draw();
          return 30;
        }
        const step = Math.sign(left) * Math.min(Math.abs(left), 52 * dt),
          ahead = this.x + Math.sign(left) * 24,
          y = this.floor(clamp(ahead, 1, innerWidth - 1));
        if (Math.abs(y - this.y) > 5) {
          const high = Math.max(16, this.y - y > 0 ? (this.y - y) * 0.35 + 18 : 14);
          this.hop = { x0: this.x, y0: this.y, x: ahead, y, high, t: time, ms: 460 };
          this.mode = 'saut';
          this.look('saute', 'heureux');
          return 0;
        }
        this.x += step;
        this.y = y;
        this.draw();
        return 0;
      }
      // Posture sur place : le sol peut monter quand la saisie s'agrandit.
      if (time >= this.until) {
        this.muse();
        return 0;
      }
      this.y = this.floor(this.x);
      this.look(this.svg.dataset.pose, this.svg.dataset.face);
      this.draw();
      return Math.min(700, Math.max(30, this.until - time));
    },
    grab(e) {
      if (e.button) return;
      e.preventDefault();
      const start = { x: e.clientX, y: e.clientY, ox: this.x - e.clientX, oy: this.y - e.clientY };
      let far = false;
      const el = this.el;
      el.setPointerCapture?.(e.pointerId);
      const move = (ev) => {
        if (!far && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
        if (!moving()) return;
        if (!far) {
          far = true;
          this.mode = 'pris';
          this.look('pris', 'surpris');
          this.say('pris', true);
          el.classList.add('ks-tenu');
        }
        this.x = clamp(ev.clientX + start.ox, 0, innerWidth);
        this.y = clamp(ev.clientY + start.oy, this.size, innerHeight);
        this.svg.style.setProperty('--ballant', clamp((ev.movementX || 0) * 2.4, -24, 24) + 'deg');
        this.draw();
      };
      const drop = (ev) => {
        el.removeEventListener('pointermove', move);
        el.classList.remove('ks-tenu');
        for (const type of ['pointerup', 'pointercancel']) el.removeEventListener(type, drop);
        if (far) {
          const r = this.range();
          this.x = clamp(this.x, r.left, r.right);
          this.mode = 'tombe';
          this.v = 0;
          this.visits = Math.max(this.visits, 2);
          this.look('tombe', 'surpris');
          return wake();
        }
        if (ev.type !== 'pointerup') return;
        // Un simple appui sur un bouton caché derrière lui revient à ce bouton.
        const under = document.elementsFromPoint(ev.clientX, ev.clientY).find((n) => !world.contains(n));
        const wanted = under?.closest(active);
        if (wanted) return wanted.click();
        if (!moving()) return;
        this.act(pick(['fete', 'salut', 'danse']), 'heureux', 1700);
        this.say('calme', true);
        wake();
      };
      el.addEventListener('pointermove', move);
      for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, drop);
    },
    react(kind) {
      if (!moving() || quiet() || document.hidden) return;
      const here = ['pose', 'marche'].includes(this.mode) && this.after !== 'dehors';
      // Une arrivée en vocal ou un niveau le fait venir. Un message ne le dérange que s'il est là.
      if (!here) {
        if (this.mode === 'dehors' && ['vocal', 'niveau'].includes(kind)) {
          this.until = 0;
          this.enter();
          this.say(kind, true);
          wake();
        }
        return;
      }
      if (kind === 'vocal') this.act('salut', 'heureux', 2600);
      else if (kind === 'niveau') this.act('fete', 'heureux', 3900);
      else if (kind === 'message') this.act('salut', 'surpris', 1500);
      else if (this.svg.dataset.pose !== 'dort') this.act('fete', 'heureux', 700);
      else return;
      if (kind !== 'envoi') this.say(kind, kind !== 'message');
      wake();
    },
  };
  const active = 'button,a,input,textarea,select,label,summary,[role=button],[contenteditable=true],[data-act]';

  // ---- Le curseur : posé exactement sous la souris, seul l'effet traîne.
  const paths = {
    fleche: 'M0 0V21.5L5.6 16.8 9.3 25 13.6 23.1 10 15.1H17.4Z',
    main: 'M0-1C2-1 3 .4 3 2V9.5C3.6 8.3 6.4 8.3 7 9.9 8 8.8 10.4 9.4 10.7 11.1 12 10.4 14 11.3 14 13.2V18C14 24 10.5 27 6.5 27H4C.8 27-1 25.6-2.6 23L-6.7 16.6C-8 14.5-5.4 12.7-3.8 14.2L-3 15V2C-3 .4-2-1 0-1Z',
    texte: 'M-5.5-11Q0-11 0-7.5 0-11 5.5-11M0-7.5V7.5M-5.5 11Q0 11 0 7.5 0 11 5.5 11',
  };
  const bits = {
    fleche: ['o', 'oo', 'ooo', 'oooo', 'ooooo', 'oooooo', 'ooooooo', 'oooooooo', 'ooooo', 'oo.oo', 'o..oo', '....oo', '....oo'],
    main: ['...oo', '...oo', '...oo', '...ooooo', '...oooooooo', 'oo.oooooooo', 'ooooooooooo', '.oooooooooo', '..ooooooooo', '..oooooooo', '...ooooooo', '...oooooo'],
    texte: ['oo.oo', '..o', '..o', '..o', '..o', '..o', '..o', '..o', 'oo.oo'],
  };
  const five = (r, inner) => Array.from({ length: 10 }, (_, i) => {
    const a = (-135 + i * 36) * (Math.PI / 180),
      d = i % 2 ? inner : r;
    return `${(10.6 + Math.cos(a) * d).toFixed(1)} ${(10.6 + Math.sin(a) * d).toFixed(1)}`;
  }).join('L');
  const svgc = (body, cls = '') => `<svg class="${cls}" viewBox="-12 -14 44 46" width="44" height="46">${body}</svg>`;
  function sprite(style, state) {
    const d = paths[state],
      bar = state === 'texte';
    const plain = (paint, edge, w = 1.8) =>
      bar
        ? `<path d="${d}" fill="none" stroke="${edge}" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${paint}" stroke-width="2.2" stroke-linecap="round"/>`
        : `<path d="${d}" fill="${paint}" stroke="${edge}" stroke-width="${w}" stroke-linejoin="round"/>`;
    if (style === 'glitch') {
      const tint = (c) => svgc(bar ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>` : `<path d="${d}" fill="${c}"/>`, c === '#ff2f6d' ? 'g-rouge' : 'g-cyan');
      const whole = plain('#f8faff', '#10131f');
      return tint('#ff2f6d') + tint('#1fe6ff') + [1, 2, 3].map((i) => svgc(whole, 'g-tranche g-' + i)).join('');
    }
    if (style === 'pixel') {
      const rows = bits[state],
        [ox, oy] = { fleche: [0, 0], main: [-8, -1], texte: [-5, -9] }[state];
      const cells = rows.flatMap((row, y) => [...row].map((c, x) => (c === 'o' ? [ox + x * 2, oy + y * 2, y / rows.length] : null))).filter(Boolean);
      return svgc(`<g shape-rendering="crispEdges">${cells.map(([x, y]) => `<path d="M${x - 2} ${y}h6v2h-6ZM${x} ${y - 2}h2v6h-2Z" fill="#1a1636"/>`).join('')}${cells.map(([x, y, k]) => `<path d="M${x} ${y}h2v2h-2Z" fill="${bar ? '#8ff5ff' : k < 0.34 ? '#8ff5ff' : k < 0.67 ? '#a8a4ff' : '#ff9ee0'}"/>`).join('')}</g>`);
    }
    if (style === 'etoile') {
      if (state === 'fleche') return svgc(`<path d="M${five(15, 7)}Z" fill="url(#ks-or)" stroke="#8a4a12" stroke-width="1.7" stroke-linejoin="round"/><path d="M6.5 9.5l3-2.5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);
      return svgc(plain('url(#ks-or)', '#8a4a12') + (bar ? '' : `<g transform="translate(5 17)">${star(0, 0, 1.3).replace('#fff3b8', '#fff')}</g>`));
    }
    if (style === 'patte') {
      const c = coats[set.coat],
        toe = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="1.7" ry="2.1" transform="rotate(${r} ${x} ${y})" fill="#ff9db0"/>`;
      const arm = c.mark === 'masque' ? c.dark : c.base;
      if (bar) return svgc(plain('#ff9db0', c.line === '#aeb8e8' ? '#1c1f33' : c.line));
      // Le bout du premier doigt est la pointe exacte.
      const open = state === 'main';
      const toes = [[3.2, 3.2, 4], [11.2, 0.4, 3.8], [0.4, 11.2, 3.8], [18.4, 3.6, 3.5]];
      const lobes = (color, more) => `<g fill="${color}" stroke="${color}" stroke-linecap="round"><path d="M13 13 26 27" stroke-width="${10 + more * 2}"/>${toes.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + more}" stroke="none"/>`).join('')}<circle cx="11" cy="11.6" r="${8.6 + more}" stroke="none"/></g>`;
      return svgc(`<g transform="translate(1.5 1.5)">${lobes(c.line, 1.9)}${lobes(arm, 0)}<path d="M10.5 8c3.600-1 6.5 1.800 5.700 4.600-.7 2.200-2.700 1.800-4 2.500-1.5.8-3.700 1.600-5-.4-1.600-2.700.3-5.900 3.300-6.700Z" fill="#ff9db0"/>${toe(3.4, 3.4, -45)}${toe(11, 0.8, -8)}${toe(0.9, 11, -82)}${toe(17.8, 4, 22)}</g>${open ? '<path d="M-5-2-8-4M-1.5-6-2.5-9.5M-6.5 4-10 4" stroke="#ff7f9f" stroke-width="2" stroke-linecap="round"/>' : ''}`);
    }
    // Bulle
    const drop = 'M0 0 15.5 1A12.6 12.6 0 1 1 1 15.5Z';
    const skin = `<path d="${drop}" fill="url(#ks-savon)" stroke="#6b93ee" stroke-width="1.9" stroke-linejoin="round"/><path d="M6.5 9.5Q9 5.5 14 5" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="19" cy="18.5" r="1.6" fill="#fff" opacity=".9"/>`;
    if (bar) return svgc(`<circle r="13" fill="url(#ks-savon)" stroke="#3f63b8" stroke-width="1.4" opacity=".8"/>` + plain('#ffffff', '#2f4d9c'));
    return svgc(skin + (state === 'main' ? `<circle cx="13" cy="13.5" r="4.5" fill="#fff" stroke="#3f63b8" stroke-width="1.8"/>` : ''));
  }
  const mouse = {
    on: false,
    shown: false,
    claimed: null,
    start() {
      palette();
      const el = (this.el = document.createElement('div'));
      el.id = 'ks-curseur';
      el.setAttribute('aria-hidden', 'true');
      if (el.showPopover) el.popover = 'manual';
      el.innerHTML = '<div class="ks-traine"></div><div class="ks-pointe"></div>';
      document.body.append(el);
      this.tip = el.lastChild;
      this.tail = el.firstChild;
      this.sprites = {};
      this.dress();
      Object.assign(this, { on: true, shown: false, state: '', x: pointer.x, y: pointer.y, lx: pointer.x, ly: pointer.y, burst: 0, calmAt: 0, parts: [], travel: 0, foot: 1, echo: [] });
      this.raise();
      el.hidden = true;
      actors.add(this);
    },
    stop() {
      this.release();
      this.on = this.shown = false;
      actors.delete(this);
      this.el?.remove();
    },
    dress() {
      this.style = set.cursor;
      this.el.dataset.style = this.style;
      this.tip.innerHTML = ['fleche', 'main', 'texte'].map((s) => `<span class="s-${s}">${sprite(this.style, s)}</span>`).join('');
      this.tail.replaceChildren();
      this.parts = [];
      this.echo = [];
      this.state = '';
    },
    // Au-dessus de tout, fenêtres comprises.
    raise() {
      if (!this.el.showPopover) return;
      if (this.el.matches(':popover-open')) this.el.hidePopover();
      this.el.showPopover();
    },
    // Le vrai curseur n'est masqué que sur l'élément survolé, et seulement si le nôtre s'affiche.
    release() {
      const c = this.claimed;
      this.claimed = null;
      if (!c) return;
      if (c.value) c.node.style.setProperty('cursor', c.value, c.priority);
      else c.node.style.removeProperty('cursor');
      if (!c.node.getAttribute('style')) c.node.removeAttribute('style');
    },
    claim(node) {
      this.release();
      if (!(node instanceof Element) || !node.style) return this.hide();
      const want = getComputedStyle(node).cursor;
      let state = { pointer: 'main', text: 'texte', default: 'fleche' }[want];
      if (want === 'auto') {
        const words = node.matches('input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=button],[type=submit]),textarea,[contenteditable=true]') ||
          ([...node.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && getComputedStyle(node).userSelect !== 'none' && !node.closest('button,select'));
        state = words ? 'texte' : 'fleche';
      }
      // Redimensionner, saisir, interdit : le système sait mieux le montrer.
      if (!state) return this.hide();
      this.claimed = { node, value: node.style.getPropertyValue('cursor'), priority: node.style.getPropertyPriority('cursor') };
      node.style.setProperty('cursor', 'none', 'important');
      if (this.state !== state) {
        this.state = state;
        this.el.dataset.state = state;
      }
      this.bars = node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1 ? node : null;
      this.show();
    },
    show() {
      if (this.shown) return;
      this.shown = true;
      this.el.hidden = false;
      this.lx = this.x;
      this.ly = this.y;
    },
    hide() {
      this.release();
      if (!this.shown) return;
      this.shown = false;
      this.el.hidden = true;
    },
    move(e) {
      if (e.pointerType !== 'mouse') return this.hide();
      this.x = e.clientX;
      this.y = e.clientY;
      this.tip.style.transform = `translate3d(${this.x}px,${this.y}px,0)`;
      if (this.claimed?.node !== e.target && e.target instanceof Element && !this.passing(e)) this.claim(e.target);
      else if (this.bars && this.passing(e)) this.hide();
      this.calmAt = now() + 3500;
      if (moving()) wake();
    },
    // Au-dessus d'une barre de défilement, le navigateur montre sa flèche.
    passing(e) {
      const n = e.target;
      if (!n.clientWidth || (n.scrollHeight <= n.clientHeight && n.scrollWidth <= n.clientWidth)) return false;
      const r = n.getBoundingClientRect();
      return e.clientX > r.left + n.clientLeft + n.clientWidth || e.clientY > r.top + n.clientTop + n.clientHeight;
    },
    press(down) {
      this.el.classList.toggle('ks-appuie', down);
      if (!down || !this.shown || !moving()) return;
      if (this.style === 'patte') this.leave('ks-empreinte', this.x + 8, this.y + 9, -36, 1100);
      if (this.style === 'bulle') this.leave('ks-pop', this.x, this.y, 0, 420);
      if (this.style === 'pixel') this.leave('ks-carre', this.x, this.y, 0, 380);
      if (this.style === 'etoile') for (let i = 0; i < 6; i++) this.emit(rand(-90, 90), rand(-90, 60), 0.55);
      this.calmAt = now() + 3500;
      wake();
    },
    leave(cls, x, y, turn, ms) {
      const n = document.createElement('i');
      n.className = cls;
      n.style.cssText = `left:${x}px;top:${y}px;--a:${turn}deg`;
      if (cls === 'ks-empreinte') n.innerHTML = '<svg viewBox="0 0 20 20"><path fill="currentColor" d="M10 9.5c3.5 0 6 3 5 5.7-.8 2-3 1.3-5 1.3s-4.2.7-5-1.3c-1-2.7 1.5-5.7 5-5.7Z"/><ellipse cx="3.5" cy="8.5" rx="1.9" ry="2.6"/><ellipse cx="7.6" cy="4.5" rx="1.9" ry="2.7"/><ellipse cx="12.4" cy="4.5" rx="1.9" ry="2.7"/><ellipse cx="16.5" cy="8.5" rx="1.9" ry="2.6"/></svg>';
      this.tail.append(n);
      setTimeout(() => n.remove(), ms);
    },
    emit(vx, vy, life) {
      if (this.parts.length > 22) return;
      const el = document.createElement('i');
      el.className = 'ks-grain';
      const s = rand(6, 13);
      el.style.width = el.style.height = s + 'px';
      el.innerHTML = this.style === 'bulle' ? '' : `<svg viewBox="0 0 20 20"><path fill="${pick(['#ffd457', '#fff3b8', '#ffab6b', '#9fd8ff'])}" d="M10 0l2.6 7.4L20 10l-7.4 2.6L10 20l-2.6-7.4L0 10l7.4-2.6Z"/></svg>`;
      this.tail.append(el);
      this.parts.push({ el, x: this.x + 7 - s / 2, y: this.y + 7 - s / 2, vx, vy, t: 0, life, spin: rand(-160, 160) });
    },
    step(time, dt) {
      if (!moving()) {
        this.tail.replaceChildren();
        this.parts = [];
        this.echo = [];
        this.tip.style.cssText = `transform:translate3d(${this.x}px,${this.y}px,0)`;
        return Infinity;
      }
      const f = set.force / 100,
        k = 1 - Math.exp(-dt * 13),
        ox = this.lx,
        oy = this.ly;
      this.lx += (this.x - this.lx) * k;
      this.ly += (this.y - this.ly) * k;
      const dx = this.lx - this.x,
        dy = this.ly - this.y,
        lag = Math.hypot(dx, dy),
        run = Math.hypot(this.lx - ox, this.ly - oy);
      const tip = this.tip.style;
      let wait = lag > 0.3 ? 0 : Infinity;
      if (this.style === 'glitch') {
        const cap = Math.min(1, 22 / (lag || 1)),
          s = (1.4 + f * 1.8);
        tip.setProperty('--rx', (-s + dx * cap * 0.55 * f).toFixed(1) + 'px');
        tip.setProperty('--ry', (dy * cap * 0.55 * f).toFixed(1) + 'px');
        tip.setProperty('--cx', (s + dx * cap * 0.95 * f).toFixed(1) + 'px');
        tip.setProperty('--cy', (dy * cap * 0.95 * f).toFixed(1) + 'px');
        // Sauts brefs : deux par seconde au plus, sans changement de luminosité.
        if (!set.calm) {
          if (this.torn && time >= this.torn) {
            this.torn = 0;
            tip.setProperty('--t2', '0px');
            tip.setProperty('--t3', '0px');
          }
          if (!this.torn && time >= this.burst && time < this.calmAt) {
            this.torn = time + rand(70, 120);
            this.burst = time + rand(560, 1500);
            const far = (3 + 8 * f) * pick([1, -1]);
            tip.setProperty('--t2', far.toFixed(1) + 'px');
            tip.setProperty('--t3', (-far * rand(0.3, 0.9)).toFixed(1) + 'px');
          }
          wait = Math.min(wait, this.torn ? Math.max(30, this.torn - time) : time < this.calmAt ? Math.max(30, this.burst - time) : Infinity);
        }
      } else if (this.style === 'pixel') {
        while (this.echo.length < 4) {
          const el = document.createElement('i');
          el.className = 'ks-echo';
          this.tail.append(el);
          this.echo.push({ el, x: this.x, y: this.y });
        }
        let tx = this.x + 5,
          ty = this.y + 9,
          open = false;
        for (const [i, e] of this.echo.entries()) {
          const q = 1 - Math.exp(-dt * (20 - i * 3));
          e.x += (tx - e.x) * q;
          e.y += (ty - e.y) * q;
          const gap = Math.hypot(this.x + 5 - e.x, this.y + 9 - e.y);
          if (gap > 1) open = true;
          e.el.style.transform = `translate3d(${Math.round(e.x / 4) * 4}px,${Math.round(e.y / 4) * 4}px,0)`;
          e.el.style.opacity = gap < 12 ? 0 : ((1 - i * 0.2) * (0.35 + f * 0.6)).toFixed(2);
          tx = e.x;
          ty = e.y;
        }
        if (open) wait = 0;
      } else if (this.style === 'bulle') {
        const a = Math.atan2(dy, dx),
          stretch = Math.min(0.28, lag / 160) * f;
        tip.setProperty('--etire', `rotate(${a.toFixed(2)}rad) scale(${(1 + stretch).toFixed(3)},${(1 - stretch * 0.7).toFixed(3)}) rotate(${(-a).toFixed(2)}rad)`);
      }
      // Ce qui reste derrière : grains d'étoile, petites bulles, traces de pattes.
      this.travel += run;
      const gap = this.style === 'patte' ? 62 : 26 - f * 14;
      if (this.travel > gap && this.shown) {
        this.travel = 0;
        if (this.style === 'etoile') this.emit(rand(-14, 14), rand(4, 30), 0.45 + f * 0.5);
        if (this.style === 'bulle' && Math.random() < 0.6) this.emit(rand(-10, 10), rand(-40, -16), 0.7 + f * 0.4);
        if (this.style === 'patte') {
          this.foot *= -1;
          const a = Math.atan2(-dy, -dx);
          this.leave('ks-empreinte', this.lx + 6 - Math.sin(a) * 7 * this.foot, this.ly + 8 + Math.cos(a) * 7 * this.foot, (a * 180) / Math.PI + 90, 1100);
        }
      }
      this.parts = this.parts.filter((p) => {
        p.t += dt;
        if (p.t >= p.life) return p.el.remove();
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const u = 1 - p.t / p.life;
        p.el.style.transform = `translate3d(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px,0) scale(${(0.3 + u * 0.7).toFixed(2)}) rotate(${(p.spin * (1 - u)).toFixed(0)}deg)`;
        p.el.style.opacity = Math.min(1, u * 1.6).toFixed(2);
        return true;
      });
      if (this.parts.length) wait = 0;
      return wait;
    },
  };

  // ---- Aperçus vivants de l'onglet Spécial.
  const stages = {
    cat: {
      mount(host) {
        this.host = host;
        this.body = new CatBody(host, 1);
        Object.assign(this, { x: 60, i: 0, until: now() + 1500, going: false });
        this.body.dir = 1;
        actors.add(this);
      },
      script: [['va', 0.78], ['', 1100], ['leche', 2600], ['va', 0.3], ['joue', 1700], ['va', 0.62], ['baille', 1500], ['dort', 4200], ['baille', 1100], ['va', 0.16], ['', 900]],
      step(time, dt) {
        if (!this.host.isConnected) return actors.delete(this), Infinity;
        const w = this.host.clientWidth,
          y = this.host.clientHeight - 17,
          b = this.body;
        b.scale = set.size / 100;
        if (!moving()) {
          b.show('assis');
          b.place(w / 2, y);
          return Infinity;
        }
        const [act, value] = this.script[this.i];
        if (act === 'va') {
          const left = value * w - this.x;
          if (Math.abs(left) < 3) return this.turn(time);
          const v = (w > 460 && Math.abs(left) > 120 ? 250 : 88) * (set.speed / 100);
          b.dir = left > 0 ? 1 : -1;
          this.x += Math.sign(left) * Math.min(v * dt, Math.abs(left));
          const tilt = b.walk(v * dt, v);
          b.place(this.x, y, tilt * 0.8, Math.abs(tilt) * 0.8);
          return 0;
        }
        b.show(act === 'dort' ? 'rond' : 'assis', act);
        b.place(this.x, y);
        return time > this.until ? this.turn(time) : this.until - time;
      },
      turn(time) {
        this.i = (this.i + 1) % this.script.length;
        this.until = time + (this.script[this.i][0] === 'va' ? 0 : this.script[this.i][1]);
        return 0;
      },
    },
    cloud: {
      mount(host) {
        this.host = host;
        host.querySelector('.ks-nue')?.remove();
        host.insertAdjacentHTML('beforeend', `<div class="ks-acteur ks-nue">${cloudArt({ wear: worn(set.cloudWear) })}</div>`);
        this.svg = host.querySelector('.ks-nuage');
        Object.assign(this, { i: 0, until: 0 });
        actors.add(this);
      },
      script: [['salut', 'clin', 1900], ['marche', 'normal', 2200], ['assis', 'normal', 2000], ['danse', 'heureux', 2800], ['pluie', 'normal', 2000], ['dort', 'dort', 2800], ['fete', 'heureux', 1500]],
      step(time) {
        if (!this.host.isConnected) return actors.delete(this), Infinity;
        const show = ([pose, face]) => {
          this.svg.dataset.pose = pose === 'pluie' ? 'debout' : pose;
          this.svg.dataset.face = face;
          this.svg.classList.toggle('ks-pluie', pose === 'pluie');
        };
        if (!moving()) return show(['assis', 'normal']), Infinity;
        if (time >= this.until) {
          show(this.script[this.i]);
          this.until = time + this.script[this.i][2];
          this.i = (this.i + 1) % this.script.length;
        }
        return Math.max(30, this.until - time);
      },
    },
  };

  // ---- Allumer et éteindre
  let ears = null,
    watch = null;
  const mice = () => matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
  function listen() {
    if (ears) return;
    ears = new AbortController();
    const signal = ears.signal,
      on = (type, fn, more = {}) => document.addEventListener(type, fn, { capture: true, passive: true, signal, ...more });
    on('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.touch = false;
      pointer.at = now();
      if (mouse.on) mouse.move(e);
      if (cat.on && moving()) {
        cat.goal = null;
        if (!raf && cat.mode === 'repos' && Math.hypot(pointer.x - cat.x, pointer.y - cat.y) > 100) wake();
      }
    });
    on('pointerover', (e) => mouse.on && e.pointerType === 'mouse' && mouse.move(e));
    on('pointerdown', (e) => {
      if (mouse.on && e.pointerType === 'mouse') mouse.press(true);
      if (e.pointerType !== 'touch' || !cat.on) return;
      Object.assign(pointer, { x: e.clientX, y: e.clientY, touch: true, at: now() });
      // Un appui sur un bouton n'est pas un appel : le chat ne vient pas s'asseoir dessus.
      if (cat.hit(e.clientX, e.clientY) || (e.target instanceof Element && e.target.closest(active)) || world?.contains(e.target)) return;
      cat.goal = { x: clamp(e.clientX + (e.clientX > innerWidth / 2 ? -46 : 46), 40, innerWidth - 40), y: Math.max(e.clientY + 30, 150), edge: false };
      wake();
    });
    for (const type of ['pointerup', 'pointercancel']) on(type, () => mouse.on && mouse.press(false));
    on('pointerout', (e) => !e.relatedTarget && mouse.on && mouse.hide());
    on('dragstart', () => mouse.on && mouse.hide());
    // Le chat ne prend jamais un clic : il l'entend seulement, si rien d'utile n'est dessous.
    on('click', (e) => {
      // Une page a pu changer sous le chat : il revérifie qu'il ne couvre pas la saisie.
      if (cat.on) setTimeout(() => (boxes.clear(), wake()), 200);
      if (!cat.on || !e.isTrusted || !(e.target instanceof Element) || e.target.closest(active) || world?.contains(e.target)) return;
      if (cat.hit(e.clientX, e.clientY)) cat.purr();
    });
    on('input', (e) => {
      if (!(e.target instanceof Element) || !e.target.matches('textarea,input[type=text],input[type=search],input:not([type]),[contenteditable=true]')) return;
      typed = now();
      field = e.target;
      if (cat.on) {
        if (cat.goal) cat.goal = null;
        wake();
      }
    });
    on('play', (e) => {
      if (e.target.muted) return;
      music.add(e.target);
      if (cloud.on && cloud.mode === 'pose') cloud.until = 0;
      wake();
    });
    // Une fenêtre ou une carte vient de s'ouvrir : le curseur repasse devant.
    const above = (e) => {
      if (mouse.on && e.target !== mouse.el && (e.type === 'focusin' || e.newState === 'open')) {
        const top = document.querySelector('dialog:modal');
        if (e.type === 'focusin' && top === mouse.under) return;
        mouse.under = top;
        mouse.raise();
      }
    };
    on('toggle', above);
    on('focusin', above);
    addEventListener('resize', () => (boxes.clear(), wake()), { signal });
    addEventListener('blur', () => mouse.on && mouse.hide(), { signal });
    // La classe .kv dit si les mouvements sont permis : le seul attribut suivi.
    watch = new MutationObserver(wake);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  function apply() {
    const wantCat = set.cat && inside(),
      wantCloud = set.cloud && inside(),
      wantMouse = !!set.cursor && mice();
    if (wantCat || wantCloud || wantMouse) listen();
    if (wantCat !== cat.on) wantCat ? cat.start() : cat.stop();
    else if (cat.on) {
      cat.body.scale = set.size / 100;
      if (cat.body.key !== set.coat + worn(set.catWear)) {
        cat.body.dress();
        cat.do('', 1200);
      }
    }
    if (wantCloud !== cloud.on) wantCloud ? cloud.start() : cloud.stop();
    else if (cloud.on && cloud.key !== worn(set.cloudWear)) cloud.dress();
    if (wantMouse !== mouse.on) wantMouse ? mouse.start() : mouse.stop();
    else if (mouse.on) mouse.dress();
    if (!wantCat && !wantCloud) {
      world?.remove();
      world = null;
    }
    if (!wantCat && !wantCloud && !wantMouse) {
      ears?.abort();
      watch?.disconnect();
      ears = watch = null;
      music.clear();
    }
    if (actors.size) wake();
    else rest();
    front();
  }
  // Dans l'onglet Spécial, les compagnons passent devant la fenêtre pour que l'on voie le résultat.
  function front() {
    if (!world?.showPopover) return;
    const seen = !!document.querySelector('#settings[open] .ks-page');
    if (!seen) {
      if (world.popover) world.popover = null;
      return;
    }
    world.popover = 'manual';
    if (world.matches(':popover-open')) world.hidePopover();
    world.showPopover();
    if (mouse.on) mouse.raise();
  }
  // Le compte arrive après la page : on l'attend seulement si un compagnon est demandé.
  let patience = 0;
  function attend() {
    clearTimeout(patience);
    if (!set.cat && !set.cloud) return;
    if (inside() !== (cat.on || cloud.on)) apply();
    patience = setTimeout(attend, inside() ? 2500 : 700);
  }
  function refresh() {
    apply();
    attend();
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? rest() : wake()));
  window.addEventListener('storage', (e) => {
    if (e.key !== store) return;
    read();
    refresh();
  });
  function react(kind) {
    if (document.hidden) return;
    if (cat.on) cat.react(kind);
    if (cloud.on) cloud.react(kind);
  }

  // Décor des deux aperçus : une prairie le jour, une colline la nuit.
  const puffs = (list, color) => list.map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M-24 10a11 11 0 0 1 2-21 17 17 0 0 1 32-3A12 12 0 0 1 22 10Z" fill="${color}"/>`).join('');
  const tufts = (list, color) => list.map(([x, y]) => `<path d="M${x} ${y}q-1-6-5-8M${x} ${y}V${y - 10}M${x} ${y}q1-6 5-8" stroke="${color}" stroke-width="2" stroke-linecap="round" fill="none"/>`).join('');
  const decors = {
    cat: `<circle cx="560" cy="34" r="17" fill="#ffe694"/>${puffs([[120, 40, 1.1], [300, 26, 0.7], [470, 48, 0.9], [640, 62, 0.7]], '#fff')}<path d="M0 104Q120 62 260 96T520 88 700 100V138H0Z" fill="#b4dba0"/><path d="M0 114Q180 104 350 112T700 110V138H0Z" fill="#7fbb6c"/>${tufts([[42, 134], [180, 128], [318, 136], [452, 129], [596, 135], [664, 127]], '#5b9a4d')}<g>${[[96, 126, '#ff9ec4'], [250, 132, '#fff'], [390, 126, '#ffd55e'], [540, 131, '#b79dff']].map(([x, y, c]) => flower(x, y, c, 0.9)).join('')}</g>`,
    cloud: `<g fill="#fff">${[[60, 30, 1.6], [150, 58, 1.1], [220, 22, 1.4], [300, 46, 1], [430, 28, 1.6], [500, 62, 1.1], [660, 72, 1.3]].map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q}"/>`).join('')}</g><path d="M590 18a20 20 0 1 0 18 30 17 17 0 0 1-18-30Z" fill="#ffedb5"/>${puffs([[110, 84, 1], [520, 92, 1.2]], '#ffffff22')}<path d="M0 106Q170 84 350 104T700 92V138H0Z" fill="#46549b"/><path d="M0 118Q200 108 380 117T700 113V138H0Z" fill="#333f7d"/><g stroke="#232c60" stroke-width="3" stroke-linecap="round"><path d="M150 126V96M560 124V94"/></g><g fill="#ffd98a"><circle cx="150" cy="92" r="5"/><circle cx="560" cy="90" r="5"/></g><g fill="#ffd98a" opacity=".2"><circle cx="150" cy="92" r="15"/><circle cx="560" cy="90" r="15"/></g>`,
  };
  const stage = (id) =>
    `<div class="ks-scene ks-s-${id}" data-ks-scene="${id}" aria-hidden="true"><svg class="ks-decor" viewBox="0 0 700 138" preserveAspectRatio="xMidYMax slice">${decors[id]}</svg></div>`;

  // ---- Paramètres › Spécial
  const describe = (title, note) =>
    `<span class="st-desc"><strong>${esc(t(title))}</strong>${note ? `<small>${esc(t(note))}</small>` : ''}</span>`;
  const toggle = (key, title, note) =>
    `<label class="st-row">${describe(title, note)}<input type="checkbox" role="switch" data-ks="${key}" ${set[key] ? 'checked' : ''}></label>`;
  const slider = (key, title, min, max) =>
    `<label class="st-row ks-glisse">${describe(title)}<input type="range" data-ks="${key}" min="${min}" max="${max}" step="5" value="${set[key]}"><output>${set[key]} %</output></label>`;
  const choice = (key, id, label, art, off = 0) =>
    `<label class="ks-carte${off ? ' ks-ferme' : ''}"><input type="radio" name="ks-${key}" data-ks="${key}" value="${id}" ${set[key] === id && !off ? 'checked' : ''} ${off ? 'disabled' : ''}><span class="ks-vignette">${art}</span><span class="ks-libelle">${esc(t(label))}${off ? `<small>${icon('LockKeyhole', 12)}${esc(fill('Niveau {n}', { n: off }))}</small>` : ''}</span></label>`;
  const row = (title, body, cls = '') =>
    `<fieldset class="ks-choix ${cls}"><legend>${esc(t(title))}</legend><div>${body}</div></fieldset>`;
  const wardrobe = (key, art) =>
    row(
      'Accessoire',
      [{ id: '', nom: 'Aucun', niveau: 0 }, ...gifts].map((g) => choice(key, g.id, g.nom, art(g.id), g.niveau > level() ? g.niveau : 0)).join(''),
      'ks-garde-robe',
    );
  const section = (title, body) =>
    `<section class="st-section"><h3>${esc(t(title))}</h3><div class="st-set">${body}</div></section>`;
  const still = (coat, wear) => {
    // Vignette fixe : même dessin, posture assise.
    const holder = document.createElement('div');
    holder.innerHTML = catArt(coat, wear);
    catPose(holder.firstChild, 'assis');
    return holder.innerHTML;
  };
  function page() {
    const touch = !mice();
    const demo = (id) =>
      id ? `<span class="ks-demo" data-style="${id}"><span class="ks-pointe"><span class="s-fleche">${sprite(id, 'fleche')}</span></span></span>` : icon('MousePointer2', 24);
    return `<div class="ks-page" translate="no">
      <p class="st-intro">${esc(t('Des petits plus pour s’amuser. Tout est facultatif et reste sur cet appareil.'))}</p>
      <button type="button" class="secondary compact ks-stop" data-ks-stop ${set.cat || set.cursor || set.cloud ? '' : 'disabled'}>${icon('X', 16)}${esc(t('Tout désactiver'))}</button>
      ${section(
        'Chat compagnon',
        `${stage('cat')}
        ${toggle('cat', 'Un chat suit ton curseur', touch ? 'Il rejoint ton doigt, puis se pose au bord de l’écran.' : 'Il court, s’assoit, fait sa toilette et s’endort. Clique dessus pour une caresse.')}
        <label class="st-row ks-saisie">${describe('Son nom', 'Il s’affiche quand tu le caresses.')}<input type="text" data-ks="name" maxlength="16" autocomplete="off" placeholder="${esc(t('Sans nom'))}" value="${esc(set.name)}"></label>
        ${row('Pelage', Object.entries(coats).map(([id, c]) => choice('coat', id, c.name, still(id, ''))).join(''))}
        ${slider('size', 'Taille', 70, 150)}${slider('speed', 'Vitesse', 50, 160)}
        ${wardrobe('catWear', (id) => still(set.coat, id))}`,
      )}
      ${section(
        'Curseur',
        `${touch ? `<p class="st-intro">${esc(t('Sans objet ici : cet appareil n’a pas de souris. Ton choix servira sur un ordinateur.'))}</p>` : ''}
        ${row('Style du curseur', cursors.map(([id, name]) => choice('cursor', id, name, demo(id))).join(''))}
        ${slider('force', 'Intensité de l’effet', 10, 100)}
        ${toggle('calm', 'Version calme', 'Garde le dédoublement des couleurs, sans aucun saut d’image.')}`,
      )}
      ${section(
        'Petit nuage',
        `${stage('cloud')}
        ${toggle('cloud', 'Le nuage Kumo se promène', 'Il passe la tête au bord de l’écran, marche sur la saisie, dort la nuit et fête tes niveaux. Tu peux l’attraper.')}
        ${row('Présence', Object.entries(paces).map(([id, name]) => choice('pace', id, name, '')).join(''), 'ks-segments')}
        ${toggle('talk', 'Petites phrases', 'Une bulle courte de temps en temps, jamais en Ne pas déranger.')}
        ${wardrobe('cloudWear', (id) => cloudArt({ wear: id }))}`,
      )}
      <p class="st-intro">${esc(t('Les accessoires se débloquent avec ton niveau Kumo.'))}</p></div>`;
  }
  function bind(pane) {
    const root = pane.querySelector('.ks-page');
    for (const host of root.querySelectorAll('[data-ks-scene]')) stages[host.dataset.ksScene].mount(host);
    front();
    pane.addEventListener('close', () => setTimeout(front), { once: true });
    wake();
  }
  function change(input) {
    const key = input.dataset.ks;
    const value = input.type === 'checkbox' ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
    set = clean({ ...set, [key]: key === 'name' ? value.trim() : value });
    save();
    if (input.type === 'range') input.parentElement.querySelector('output').textContent = value + ' %';
    const root = input.closest('.ks-page');
    root.querySelector('[data-ks-stop]').disabled = !(set.cat || set.cursor || set.cloud);
    if (key === 'coat' || key === 'catWear') stages.cat.body.dress();
    if (key === 'cloudWear') stages.cloud.mount(root.querySelector('[data-ks-scene=cloud]'));
    if (key === 'coat') {
      for (const label of root.querySelectorAll('input[data-ks=catWear]')) label.nextElementSibling.innerHTML = still(set.coat, label.value);
      root.querySelector('[data-style=patte] .s-fleche').innerHTML = sprite('patte', 'fleche');
    }
    refresh();
  }
  document.addEventListener('input', (e) => {
    if (e.target.dataset?.ks && ['range', 'text'].includes(e.target.type)) change(e.target);
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset?.ks && ['checkbox', 'radio'].includes(e.target.type)) change(e.target);
  });
  document.addEventListener('click', (e) => {
    const page = e.target.closest?.('[data-page]');
    if (page) return setTimeout(front);
    const stop = e.target.closest?.('[data-ks-stop]');
    if (!stop) return;
    set = { ...set, cat: false, cursor: '', cloud: false };
    save();
    refresh();
    const root = stop.closest('.ks-page');
    for (const input of root.querySelectorAll('[data-ks=cat],[data-ks=cloud]')) input.checked = false;
    root.querySelector('[data-ks=cursor][value=""]').checked = true;
    stop.disabled = true;
    root.querySelector('[data-ks=cat]').focus({ preventScroll: true });
    notify(t('Tout est désactivé.'));
  });
  refresh();
  return {
    gifts,
    page,
    bind,
    react,
    nuage: cloudArt,
    // Pour les essais : images calculées et boucle en cours.
    get busy() {
      return { frames, loop: !!(raf || alarm), actors: actors.size, ears: !!ears };
    },
    get actors() {
      return { cat, cloud, mouse };
    },
  };
})();
