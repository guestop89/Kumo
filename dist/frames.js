'use strict';
// Cadres de profil peints à partir de photos libres de droits (sources : assets/cadres/credits.txt).
// Chaque cadre a deux plans : l'un derrière la carte, l'autre devant. Le bord supérieur de la
// carte passe à y = 110 (repère 404 × 250).
const KumoFrames = (() => {
  // Étoile à quatre branches, reprise du logo de Kumo.
  const star = (x, y, s, cls = '') =>
    `<path class="${cls}" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z"/>`;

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
      text: 'Un chat curieux caché derrière les nuages.',
      edge: 'linear-gradient(170deg,#fff,#ffd3e6 40%,#b9b4f2)',
      glints: star(96, 22, 0.9, 'kf-twinkle') + star(48, 40, 0.7, 'kf-twinkle kf-late') + star(330, 28, 0.9, 'kf-twinkle kf-late'),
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
  const portrait = (id) => (has(id) ? sheet('0 0 120 120', picture(id, 'avatar', 120, 120), 'kf-ring') : '');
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
