'use strict';
// Cadres de profil peints à partir de photos libres (auteurs et licences : assets/cadres/credits.txt).
// Chaque cadre a deux plans : l'un derrière la carte, l'autre devant. Le bord supérieur de la
// carte passe à y = 110 (repère 404 × 250).
const KumoFrames = (() => {
  // Étoile à quatre branches, reprise du logo de Kumo.
  const star = (x, y, s, cls = '') =>
    `<path class="${cls}" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z"/>`;

  const picture = (id, plane, w, h, x = 0, y = 0) =>
    `<image href="assets/cadres/${id}-${plane}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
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
      edge: 'linear-gradient(180deg,#ffc45e,#c23a12 22%,#4a1410 58%,#8a2c14)',
      // L'anneau déborde du cercle de l'avatar : son image est plus grande que son repère.
      wide: true,
      glints: [[92, 104], [150, 98], [226, 96], [318, 100], [352, 108]]
        .map(([x, y], i) => `<circle class="kf-ember ${i % 2 ? 'kf-late' : ''}" cx="${x}" cy="${y}" r="${1.2 + (i % 3) * 0.3}" fill="#ffc46b"/>`)
        .join(''),
    },
    cloudcat: {
      name: 'Floppa',
      text: 'Le caracal d’Internet et ses pastèques.',
      edge: 'linear-gradient(170deg,#a9cf5f,#ee3f4a 38%,#1c5a2b)',
      // Quelques pépins sautent autour de lui.
      glints: [[118, 26, 20], [276, 22, -35], [96, 14, 70], [306, 34, 15]]
        .map(([x, y, r], i) => `<g class="kf-float ${i % 2 ? 'kf-late' : ''}"><path fill="#5b3322" stroke="#ffd9c4" stroke-width=".9" transform="translate(${x} ${y}) rotate(${r})" d="M0 -4.500C3 -1.500 3.200 3.600 0 3.800C-3.200 3.600 -3 -1.500 0 -4.500Z"/></g>`)
        .join(''),
      wide: true,
    },
  };
  const has = (id) => typeof id === 'string' && Object.hasOwn(art, id);
  const sheet = (box, body, cls) =>
    `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
  function layer(id, plane) {
    if (!has(id)) return '';
    const image = picture(id, plane, 404, 250);
    return sheet('0 0 404 250', plane === 'back' ? image + art[id].glints : `<g class="kf-float">${image}</g>`, 'kf-art kf-' + plane);
  }
  const portrait = (id) => (has(id) ? sheet('0 0 120 120', art[id].wide ? picture(id, 'avatar', 160, 160, -20, -32) : picture(id, 'avatar', 120, 120), 'kf-ring') : '');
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
