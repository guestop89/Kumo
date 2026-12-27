'use strict';
// Cadres de profil : Nébuleuse et Éclipse sont peints à partir de photos libres de droits
// (sources : assets/cadres/credits.txt), Chat de nuage est entièrement dessiné ici.
// Chaque cadre a deux plans : l'un derrière la carte, l'autre devant. Le bord supérieur de la
// carte passe à y = 110 (repère 404 × 250).
const KumoFrames = (() => {
  let serial = 0;
  // Étoile à quatre branches, reprise du logo de Kumo.
  const star = (x, y, s, cls = '') =>
    `<path class="${cls}" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z"/>`;

  // Chat de nuage : dessin au trait et à l'aplat, sans photo. Encre violette, deux tons d'ombre.
  const ink = '#4d3c7e';
  const line = (d, w = 2, color = ink, more = '') =>
    `<path fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}" ${more}/>`;
  // Un nuage est une grappe de bulles : contour, ombre, puis lumière décalée vers le haut.
  function puffs(id, list, [edge, shade, mid, light], more = '') {
    const all = (dx, dy, k) => list.map(([x, y, r]) => `<circle cx="${(x + r * dx).toFixed(1)}" cy="${(y + r * dy).toFixed(1)}" r="${(r * k).toFixed(1)}"/>`).join('');
    return `<clipPath id="${id}">${all(0, 0, 1)}</clipPath><g ${more}><g fill="${edge}" stroke="${edge}" stroke-width="3.2">${all(0, 0, 1)}</g>
      <g clip-path="url(#${id})"><g fill="${shade}">${all(0, 0, 1)}</g><g fill="${mid}">${all(-0.04, -0.24, 1.02)}</g><g fill="${light}">${all(-0.08, -0.52, 1)}</g></g></g>`;
  }
  const rosy = ['#b58fd0', '#d9a3d6', '#f7bfdc', '#ffdcea'];
  const milky = ['#a594d8', '#c9bdf0', '#ece4ff', '#ffffff'];
  const headShape =
    'M97 84C93 72 95 60 101 51C96 37 94 21 97 13C98 9 102 8 106 10C116 16 126 26 132 37C139 35 145 35 152 37C158 26 168 16 178 10C182 8 186 9 187 13C190 21 188 37 183 51C189 60 191 72 187 84L193 88L186 91L189 97L181 97C172 107 158 112 142 112C126 112 112 107 103 97L95 97L98 91L91 88Z';
  const paw = (x, y, s = 1) =>
    `<g transform="translate(${x} ${y}) scale(${s} 1)"><path fill="#fffaf7" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" d="M-13 -6C-14 -14 13 -14 13 -6C15 4 14 15 0 15C-14 15 -15 4 -13 -6Z"/>
      <path fill="#dccff5" d="M-12 5C-9 10 9 10 12 5C12 11 9 13.6 0 13.6C-9 13.6 -12 11 -12 5Z"/>${line('M-4.5 14V8M4.5 14V8', 1.8)}</g>`;
  const eye = (x) => `<g transform="translate(${x} 77)"><ellipse rx="9.4" ry="11" fill="#fff"/><g class="kf-look"><ellipse cy=".6" rx="8.4" ry="10.4" fill="#2d58c9"/><path fill="#5cb8ff" d="M-7.6 3C-5 9.6 5 9.6 7.6 3C7 8 4 11 0 11C-4 11 -7 8 -7.6 3Z"/><ellipse cy="-.4" rx="4.3" ry="6.4" fill="#1d1650"/><circle cx="-3.2" cy="-4.6" r="3.2" fill="#fff"/><circle cx="3.4" cy="4.4" r="1.7" fill="#fff"/></g>
      ${line('M-10.6 -3C-8 -12.6 8 -12.6 10.6 -3', 3)}${line('M-6 10.6C-3 12 3 12 6 10.6', 1.4)}</g>`;
  const neko = {
    back: (u) => `<defs><radialGradient id="${u}g"><stop stop-color="#ffb3dc" stop-opacity=".75"/><stop offset="1" stop-color="#b58cff" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="202" cy="90" rx="190" ry="78" fill="url(#${u}g)"/>
      <g class="kf-drift"><path fill="#ffe9a8" stroke="#d99a4e" stroke-width="1.8" stroke-linejoin="round" d="M57 13A19 19 0 1 0 74 40A15.500 15.500 0 0 1 57 13Z"/></g>
      ${puffs(u + 'a', [[34, 98, 22], [58, 82, 21], [84, 92, 22], [106, 104, 16]], rosy, 'class="kf-drift"')}
      ${puffs(u + 'b', [[318, 104, 17], [342, 88, 22], [368, 96, 21], [388, 108, 12]], rosy, 'class="kf-drift"')}
      <g class="kf-tail">${line('M288 104C330 106 350 82 340 58C334 42 315 42 313 56', 23)}${line('M288 104C330 106 350 82 340 58C334 42 315 42 313 56', 18.6, '#fffaf7')}
        ${line('M296 110C334 112 354 86 346 60', 5, '#dccff5')}${line('M340 58C334 42 315 42 313 56', 18.6, '#a99adf')}${line('M334 50C328 45 319 47 317 54', 4, '#c8bcf2')}${line('M349.500 62L332 67', 2.200, '#a99adf')}</g>
      <clipPath id="${u}c"><path d="M168 122C164 84 192 58 232 56C276 54 306 80 308 122Z"/></clipPath>
      <g class="kf-breathe"><path fill="#fffaf7" d="M168 122C164 84 192 58 232 56C276 54 306 80 308 122Z"/>
        <g clip-path="url(#${u}c)"><path fill="#a99adf" d="M206 50C214 74 246 82 262 70C274 62 272 50 262 44Z"/><path fill="#c8bcf2" d="M216 58C226 68 246 70 256 62C246 58 228 56 216 58Z"/><path fill="#dccff5" d="M160 126C176 112 186 100 184 78C194 98 230 106 262 100C284 96 300 92 312 98V126Z"/></g>
        ${line('M168 122C164 84 192 58 232 56C276 54 306 80 308 122', 2.4)}${line('M266 106C258 88 274 76 290 82', 2)}</g>`,
    front: (u) => `<defs><linearGradient id="${u}f" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
        <mask id="${u}m" maskUnits="userSpaceOnUse" x="-10" y="60" width="424" height="150"><rect x="-10" y="60" width="424" height="84" fill="#fff"/><rect x="-10" y="144" width="424" height="58" fill="url(#${u}f)"/></mask><clipPath id="${u}h"><path d="${headShape}"/></clipPath></defs>
      <g mask="url(#${u}m)"><g class="kf-float">
        ${puffs(u + 'i', [[22, 176, 12], [16, 158, 15], [27, 140, 17], [382, 178, 12], [389, 160, 15], [377, 141, 17]], milky)}
        ${puffs(u + 'j', [[20, 124, 16], [42, 111, 21], [68, 119, 14], [90, 118, 17], [116, 126, 13], [142, 126, 15], [170, 126, 12], [192, 121, 15], [218, 113, 20], [246, 121, 13], [270, 118, 18], [298, 122, 13], [322, 112, 20], [348, 117, 15], [368, 113, 19], [387, 125, 14]], milky)}</g></g>
      <g class="kf-nod"><path fill="#fffaf7" d="${headShape}"/>
        <g clip-path="url(#${u}h)"><path fill="#a99adf" d="M88 4H122L136 40C128 44 130 56 127 62C118 60 104 62 90 78Z"/><path fill="#c8bcf2" d="M108 40C116 34 126 36 130 42C124 44 114 44 108 40Z"/>
          <path fill="#dccff5" d="M88 88C102 104 122 108 146 107C168 106 182 98 194 82V116H88Z"/><path fill="#ffa9c8" d="M102 43C100 33 99 23 101 17C109 22 117 30 122 37C114 37 107 39 102 43ZM182 43C184 33 185 23 183 17C175 22 167 30 162 37C170 37 177 39 182 43Z"/><path fill="#f07fae" d="M102 43C100.500 36 99.800 28 100 22C104 29 107 34 110 39C107 40 104 41 102 43ZM182 43C183.500 36 184.200 28 184 22C180 29 177 34 174 39C177 40 180 41 182 43Z"/></g>
        ${line('M109 42L112 31M114 39.500L118 32M175 42L172 31M170 39.500L166 32', 2, '#fffaf7')}
        <path fill="none" stroke="${ink}" stroke-width="2.500" stroke-linejoin="round" d="${headShape}"/>
        ${line('M137 38C138 43 138 47 136 51M143 37V53M149 38C148 43 148 47 150 51', 2.200, '#8f80cf')}
        <g fill="#ffb0cb"><ellipse cx="106" cy="92" rx="8" ry="4.200"/><ellipse cx="178" cy="92" rx="8" ry="4.200"/></g>${line('M102 93.500L104 90.500M106 93.500L108 90.500M174 93.500L176 90.500M178 93.500L180 90.500', 1.300, '#ec7fa9')}
        <g class="kf-open">${eye(120)}${eye(164)}</g><g class="kf-shut">${line('M110 78C114 85 126 85 130 78M154 78C158 85 170 85 174 78', 3)}</g>
        <path fill="#f283ab" stroke="${ink}" stroke-width="1.300" stroke-linejoin="round" d="M138.500 88C140 86.600 144 86.600 145.500 88C145 90.600 143 91.800 142 91.800C141 91.800 139 90.600 138.500 88Z"/>${line('M142 92V94.500M133 93.500C134 99 141 99.500 142 94.500C143 99.500 150 99 151 93.500', 2)}
        ${line('M95 84L79 80M95 90L80 91M189 84L205 80M189 90L204 91', 1.500, '#7d6cb8')}
        <g stroke="#a83f73" stroke-width="1.700" stroke-linejoin="round"><path fill="#ff86b3" d="M142 114C134 105 126 105 126 111C125 119 134 122 142 114C150 105 158 105 158 111C159 119 150 122 142 114Z"/></g><circle cx="142" cy="116" r="6" fill="#ffd36b" stroke="#a8662b" stroke-width="1.700"/>${line('M137 115H147M142 118V121', 1.500, '#a8662b')}<circle cx="140" cy="112.800" r="1.200" fill="#fff"/>
      </g>${paw(110, 117)}${paw(174, 117)}${paw(278, 117, 1.15)}
      ${star(222, 90, 0.9, 'kf-twinkle')}${star(366, 86, 0.7, 'kf-twinkle kf-late')}`,
    avatar: (u) => `<clipPath id="${u}o"><path clip-rule="evenodd" d="M-20 -20H140V140H-20ZM14 60A46 46 0 0 0 106 60A46 46 0 0 0 14 60Z"/></clipPath><g clip-path="url(#${u}o)"><g stroke="${ink}" stroke-width="2.200" stroke-linejoin="round"><path fill="#a99adf" d="M18 42C10 26 10 11 16 5C28 7 40 15 47 24C35 27 25 33 18 42Z"/><path fill="#fffaf7" d="M102 42C110 26 110 11 104 5C92 7 80 15 73 24C85 27 95 33 102 42Z"/></g>
      <path fill="#ffa9c8" d="M20 32C16 23 16 15 18 11C26 13 33 18 38 23C31 25 25 28 20 32ZM100 32C104 23 104 15 102 11C94 13 87 18 82 23C89 25 95 28 100 32Z"/></g>
      <circle cx="60" cy="60" r="47" fill="none" stroke="${ink}" stroke-width="6.400"/><circle cx="60" cy="60" r="47" fill="none" stroke="#fff3fa" stroke-width="3.200"/>
      ${puffs(u + 'p', [[13, 90, 8], [24, 98, 10], [38, 103, 9], [50, 107, 6]], milky)}`,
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
      text: 'Un chat curieux installé sur les nuages.',
      edge: 'linear-gradient(170deg,#ffffff,#ffc4dd 40%,#a99adf)',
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
