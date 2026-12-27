'use strict';
// Cadres de profil : Nébuleuse et Éclipse sont peints à partir de photos libres de droits
// (sources : assets/cadres/credits.txt), Chat de nuage part d'une estampe.
// Chaque cadre a deux plans : l'un derrière la carte, l'autre devant. Le bord supérieur de la
// carte passe à y = 110 (repère 404 × 250).
const KumoFrames = (() => {
  let serial = 0;
  // Étoile à quatre branches, reprise du logo de Kumo.
  const star = (x, y, s, cls = '') =>
    `<path class="${cls}" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z"/>`;

  // Chat de nuage : estampe « Shironeko » de Takahashi Hiroaki, posée sur des nuages dessinés
  // dans les teintes du papier. Un nuage est une grappe de bulles : contour, ombre, lumière.
  function puffs(id, list, [edge, shade, mid, light], more = '') {
    const all = (dx, dy, k) => list.map(([x, y, r]) => `<circle cx="${(x + r * dx).toFixed(1)}" cy="${(y + r * dy).toFixed(1)}" r="${(r * k).toFixed(1)}"/>`).join('');
    return `<clipPath id="${id}">${all(0, 0, 1)}</clipPath><g ${more}><g fill="${edge}" stroke="${edge}" stroke-width="2.4">${all(0, 0, 1)}</g>
      <g clip-path="url(#${id})"><g fill="${shade}">${all(0, 0, 1)}</g><g fill="${mid}">${all(-0.04, -0.24, 1.02)}</g><g fill="${light}">${all(-0.08, -0.52, 1)}</g></g></g>`;
  }
  const dusk = ['#8a5560', '#c97f80', '#e5a59b', '#f3c4b3'];
  const paper = ['#7b5f63', '#dcae9f', '#f1d6c0', '#fdf3e1'];
  const blossom = (x, y, k, turn) =>
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${[0, 72, 144, 216, 288]
      .map((r) => `<path transform="rotate(${r})" fill="#fbd3d6" stroke="#b5616c" stroke-width=".9" stroke-linejoin="round" d="M0 -1C-5 -4 -5 -10 -1.600 -11.500L0 -9.800L1.600 -11.500C5 -10 5 -4 0 -1Z"/>`)
      .join('')}<circle r="2" fill="#c5303a"/><path stroke="#c5303a" stroke-width=".7" stroke-linecap="round" d="M0 0V-5.500M0 0L5.200 -1.700M0 0L3.200 4.400M0 0L-3.200 4.400M0 0L-5.200 -1.700"/></g>`;
  const petal = (x, y, turn, late) =>
    `<g transform="translate(${x} ${y}) rotate(${turn})"><path class="kf-float ${late}" fill="#fbd3d6" stroke="#b5616c" stroke-width=".8" d="M0 -4C3.600 -3 4 2 0 4.500C-4 2 -3.600 -3 0 -4Z"/></g>`;
  const neko = {
    back: (u) => `<defs><radialGradient id="${u}s" cx=".5" cy=".36" r=".72"><stop stop-color="#e8483f"/><stop offset=".7" stop-color="#c92c33"/><stop offset="1" stop-color="#a51f2d"/></radialGradient>
        <radialGradient id="${u}g"><stop stop-color="#ff8d74" stop-opacity=".55"/><stop offset="1" stop-color="#ff8d74" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="202" cy="80" rx="180" ry="80" fill="url(#${u}g)"/><circle cx="204" cy="68" r="67" fill="url(#${u}s)"/>
      ${puffs(u + 'a', [[30, 98, 20], [52, 84, 20], [78, 94, 20], [102, 105, 15]], dusk, 'class="kf-drift"')}
      ${puffs(u + 'b', [[318, 106, 16], [342, 90, 21], [368, 98, 20], [387, 110, 11]], dusk, 'class="kf-drift"')}
      <image href="assets/cadres/cloudcat-chat.webp" x="112" y="19" width="182" height="104.300"/>`,
    front: (u) => `<defs><linearGradient id="${u}f" x2="0" y2="1"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="${u}m" maskUnits="userSpaceOnUse" x="-10" y="60" width="424" height="150"><rect x="-10" y="60" width="424" height="142" fill="url(#${u}f)"/></mask></defs>
      <g mask="url(#${u}m)"><g class="kf-float">
        ${puffs(u + 'i', [[22, 176, 12], [16, 158, 15], [27, 140, 17], [382, 178, 12], [389, 160, 15], [377, 141, 17]], paper)}
        ${puffs(u + 'j', [[20, 124, 16], [42, 111, 21], [68, 119, 14], [90, 116, 18], [116, 124, 14], [138, 119, 17], [162, 126, 12], [184, 120, 16], [208, 125, 13], [234, 118, 18], [260, 125, 12], [284, 117, 18], [308, 122, 13], [330, 112, 20], [354, 119, 14], [371, 112, 19], [388, 125, 14]], paper)}</g>
        ${blossom(44, 116, 1.15, 12)}${blossom(63, 124, 0.8, 50)}${blossom(352, 118, 1.15, -18)}${blossom(371, 108, 0.75, 30)}${blossom(334, 128, 0.7, 8)}</g>
      ${petal(88, 34, 40, '')}${petal(326, 46, -30, 'kf-late')}${petal(360, 66, 20, '')}${petal(58, 60, -60, 'kf-late')}`,
    // Le collier rouge à pois de l'estampe devient l'anneau de l'avatar.
    avatar: () => `<path fill="none" stroke="#4a1218" stroke-width="13.500" stroke-linecap="round" stroke-dasharray="0 10.158" d="M60 11.500A48.500 48.500 0 1 1 59.900 11.500"/><path fill="none" stroke="#c4262f" stroke-width="11.200" stroke-linecap="round" stroke-dasharray="0 10.158" d="M60 11.500A48.500 48.500 0 1 1 59.900 11.500"/>
      <circle cx="60" cy="60" r="47" fill="none" stroke="#c4262f" stroke-width="7"/><circle cx="60" cy="60" r="43.600" fill="none" stroke="#7d161f" stroke-width="1.400"/>
      <path fill="none" stroke="#fdf0dc" stroke-width="4.200" stroke-linecap="round" stroke-dasharray="0 10.158" d="M60 11.500A48.500 48.500 0 1 1 59.900 11.500"/><path fill="none" stroke="#c4262f" stroke-width="1.700" stroke-linecap="round" stroke-dasharray="0 10.158" d="M60 11.500A48.500 48.500 0 1 1 59.900 11.500"/>
      ${blossom(20, 96, 1.25, 10)}${blossom(37, 106, 0.8, 40)}`,
  };
  const picture = (id, plane, w, h) =>
    `<image href="assets/cadres/${id}-${plane}.webp" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  const art = {
    nebula: {
      name: 'Nébuleuse',
      text: 'Une planète et ses nuages d’étoiles.',
      edge: 'linear-gradient(160deg,#dba6ff,#8f7bff 38%,#5a3fc0)',
      glints: star(150, 16, 0.9, 'kf-twinkle') + star(258, 58, 0.8, 'kf-twinkle kf-late') + star(372, 26, 0.8, 'kf-twinkle'),
    },
    eclipse: {
      name: 'Éclipse',
      text: 'Un anneau de feu dans des nuées sombres.',
      edge: 'linear-gradient(180deg,#ffb257,#c2401d 24%,#3a2430 62%,#6b2a26)',
      glints: [[92, 104], [150, 98], [226, 96], [318, 100], [352, 108]]
        .map(([x, y], i) => `<circle class="kf-ember ${i % 2 ? 'kf-late' : ''}" cx="${x}" cy="${y}" r="${1.2 + (i % 3) * 0.3}" fill="#ffc46b"/>`)
        .join(''),
    },
    cloudcat: {
      name: 'Chat de nuage',
      text: 'Un chat blanc d’estampe japonaise, allongé sur les nuages.',
      edge: 'linear-gradient(170deg,#fdf0dc,#d8574f 40%,#8e1f2b)',
      drawn: neko,
    },
  };
  const has = (id) => typeof id === 'string' && Object.hasOwn(art, id);
  const sheet = (box, body, cls) =>
    `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
  function layer(id, plane) {
    if (!has(id)) return '';
    if (art[id].drawn) return sheet('0 0 404 250', art[id].drawn[plane]('kf' + ++serial), 'kf-art kf-' + plane);
    const image = picture(id, plane, 404, 250);
    return sheet('0 0 404 250', plane === 'back' ? image + art[id].glints : `<g class="kf-float">${image}</g>`, 'kf-art kf-' + plane);
  }
  const portrait = (id) => (has(id) ? sheet('0 0 120 120', art[id].drawn ? art[id].drawn.avatar('kf' + ++serial) : picture(id, 'avatar', 120, 120), 'kf-ring') : '');
  return {
    ids: Object.keys(art),
    has,
    layer,
    portrait,
    name: (id) => art[id]?.name || '',
    text: (id) => art[id]?.text || '',
    edge: (id) => art[id]?.edge || 'none',
  };
})();
if (typeof module !== 'undefined') module.exports = KumoFrames;
