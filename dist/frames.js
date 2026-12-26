'use strict';
// Cadres de profil dessinés à la main. Chaque dessin a deux plans : l'un derrière la
// carte, l'autre devant. Le bord supérieur de la carte passe à y = 110 (repère 404 × 250).
const KumoFrames = (() => {
  let serial = 0;
  const stops = (list) =>
    list
      .map(([at, color, alpha = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${alpha}"/>`)
      .join('');
  const down = (id, list, more = 'x2="0" y2="1"') => `<linearGradient id="${id}" ${more}>${stops(list)}</linearGradient>`;
  const round = (id, list, more = '') => `<radialGradient id="${id}" ${more}>${stops(list)}</radialGradient>`;
  const soft = (id, size) =>
    `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${size}"/></filter>`;
  // Étoile à quatre branches, reprise du logo de Kumo.
  const star = (x, y, s, cls = '') =>
    `<path class="${cls}" fill="#fff" transform="translate(${x} ${y}) scale(${s})" d="M0 -7Q1 -1 6 0Q1 1 0 7Q-1 1 -6 0Q-1 -1 0 -7Z"/>`;

  const art = {
    nebula: {
      name: 'Nébuleuse',
      text: 'Une planète et ses nuages d’étoiles.',
      edge: 'linear-gradient(160deg,#ff9fe0,#8f7bff 38%,#46c9f2)',
      back: (u) => `<defs>
        ${round(u + 'p', [[0, '#ffe3bd'], [0.35, '#ff9fb6'], [0.72, '#a255dc'], [1, '#3d1f8f']], 'cx=".34" cy=".28" r=".85"')}
        ${down(u + 'r', [[0, '#7ff0ff', 0.1], [0.3, '#c9f6ff'], [0.62, '#ffc1ea'], [1, '#b98bff', 0.15]], 'x2="1" y2="0"')}
        ${soft(u + 'b', 15)}${soft(u + 'g', 7)}
        <clipPath id="${u}c"><circle cx="292" cy="66" r="43"/></clipPath></defs>
        <g filter="url(#${u}b)"><ellipse cx="84" cy="104" rx="84" ry="42" fill="#7b4dff" opacity=".85"/><ellipse cx="180" cy="100" rx="84" ry="27" fill="#ff6fc8" opacity=".6"/><ellipse cx="322" cy="102" rx="84" ry="36" fill="#29b7ec" opacity=".68"/></g>
        <circle cx="292" cy="66" r="50" fill="#d79bff" opacity=".5" filter="url(#${u}g)"/>
        <g class="kf-drift"><path fill="none" stroke="url(#${u}r)" stroke-width="7" d="M213 92A84 18 -20 0 1 371 38"/>
        <circle cx="292" cy="66" r="43" fill="url(#${u}p)"/>
        <g clip-path="url(#${u}c)" fill="none" stroke-linecap="round"><path stroke="#fff" stroke-width="6" opacity=".26" d="M243 60Q286 72 338 34"/><path stroke="#ffd7a6" stroke-width="4" opacity=".4" d="M250 78Q296 84 342 52"/><path stroke="#4c1f99" stroke-width="10" opacity=".3" d="M254 98Q302 96 340 70"/><circle cx="273" cy="47" r="6" fill="#fff" opacity=".2" stroke="none"/></g>
        <path fill="none" stroke="url(#${u}r)" stroke-width="7" stroke-linecap="round" d="M213 92A84 18 -20 0 0 371 38"/>
        <path fill="none" stroke="#fff" stroke-width="1.4" opacity=".8" d="M216 95A82 17 -20 0 0 370 42"/></g>
        ${star(150, 40, 1.15, 'kf-twinkle')}${star(94, 58, 0.7, 'kf-twinkle kf-late')}${star(206, 26, 0.62, 'kf-twinkle')}${star(374, 84, 0.7, 'kf-twinkle kf-late')}
        <g fill="#fff"><circle cx="122" cy="30" r="1.3"/><circle cx="178" cy="62" r="1.2"/><circle cx="60" cy="44" r="1.5"/><circle cx="238" cy="20" r="1.2"/><circle cx="350" cy="14" r="1.5"/><circle cx="34" cy="72" r="1.1"/></g>`,
      front: (u) => `<defs>
        ${down(u + 'v', [[0, '#f7d3ff'], [0.32, '#b48bff'], [0.75, '#6a48e0', 0.92], [1, '#4a33b8', 0]])}
        ${down(u + 'k', [[0, '#fff0fb'], [0.4, '#ff9edb'], [1, '#a256e6', 0]])}
        ${down(u + 't', [[0, '#e6fdff'], [0.4, '#6fd8f8'], [1, '#3b6fe0', 0]])}</defs>
        <g class="kf-float">
          <path fill="url(#${u}t)" d="M262 121C262 108 276 101 288 106C292 92 314 88 324 100C334 88 356 91 360 106C374 100 392 108 392 123C396 142 386 158 378 172C374 158 366 146 352 142C330 137 286 140 262 121Z"/>
          <path fill="url(#${u}k)" d="M116 122C114 110 128 103 138 109C144 95 166 94 172 107C184 98 200 104 202 114C216 108 228 116 224 125C196 135 142 138 116 122Z"/>
        </g>
        <g class="kf-float kf-late">
          <path fill="url(#${u}v)" d="M8 158C2 140 10 124 26 122C24 102 44 90 60 98C68 80 96 80 104 96C120 88 140 98 138 114C152 114 158 126 148 131C116 137 74 130 52 146C40 156 42 180 34 204C16 194 6 178 8 158Z"/>
          <path fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75" d="M28 121C28 104 45 93 60 99C68 83 94 82 103 97M112 97C126 93 137 102 137 113"/>
        </g>
        ${star(44, 132, 0.8, 'kf-twinkle')}${star(94, 112, 0.6, 'kf-twinkle kf-late')}${star(346, 122, 0.75, 'kf-twinkle')}${star(168, 118, 0.5)}
        <g fill="#fff"><circle cx="66" cy="116" r="1.4"/><circle cx="24" cy="160" r="1.3"/><circle cx="310" cy="116" r="1.4"/><circle cx="376" cy="142" r="1.2"/><circle cx="198" cy="118" r="1.1"/></g>`,
      avatar: (u) => `<defs>${down(u + 'a', [[0, '#8df3ff'], [0.5, '#ffb4e6'], [1, '#8d6bff']], 'x2="1" y2=".4"')}${round(u + 'q', [[0, '#ffe3bd'], [0.5, '#ff8fb8'], [1, '#6a34c4']], 'cx=".35" cy=".3" r=".8"')}</defs>
        <circle cx="60" cy="60" r="48" fill="none" stroke="url(#${u}a)" stroke-width="3.4"/>
        <g class="kf-orbit"><circle cx="60" cy="12" r="8.5" fill="url(#${u}q)"/><ellipse cx="60" cy="12" rx="14.5" ry="3.4" transform="rotate(-18 60 12)" fill="none" stroke="#fff" stroke-width="1.8"/></g>
        ${star(103, 86, 0.95, 'kf-twinkle')}${star(16, 88, 0.7, 'kf-twinkle kf-late')}`,
    },
    eclipse: {
      name: 'Éclipse',
      text: 'Un anneau de feu dans des nuées sombres.',
      edge: 'linear-gradient(180deg,#ffb257,#c2401d 24%,#3a2430 62%,#6b2a26)',
      back: (u) => {
        // Langues de feu inégales réparties autour du disque.
        const tongues = (count, r0, r1, sway) => {
          let d = '';
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2,
              w = (Math.PI / count) * 1.35,
              l = r1 - ((i * 7) % 5) * (r1 - r0) * 0.13;
            const at = (angle, r) => (Math.cos(angle) * r).toFixed(1) + ' ' + (Math.sin(angle) * r).toFixed(1);
            d += `M${at(a - w, r0)}Q${at(a - w * 0.2, (r0 + l) / 2)} ${at(a + sway, l)}Q${at(a + w * 0.7, (r0 + l) / 2.05)} ${at(a + w, r0)}Z`;
          }
          return d;
        };
        return `<defs>
          ${round(u + 'h', [[0, '#ffcf7a', 0.95], [0.4, '#ff7a2b', 0.55], [1, '#a81b12', 0]])}
          ${round(u + 'f', [[0.45, '#fff2c4'], [0.62, '#ffb03e'], [0.82, '#f2521c'], [1, '#8f1512', 0.1]], 'gradientUnits="userSpaceOnUse" cx="0" cy="0" r="86"')}
          ${soft(u + 'b', 13)}${soft(u + 's', 2.4)}</defs>
          <ellipse cx="202" cy="100" rx="186" ry="30" fill="#c23a16" opacity=".55" filter="url(#${u}b)"/>
          <circle cx="202" cy="76" r="104" fill="url(#${u}h)"/>
          <g transform="translate(202 76)"><g class="kf-turn"><path fill="url(#${u}f)" opacity=".55" filter="url(#${u}s)" d="${tongues(17, 48, 88, 0.2)}"/></g>
          <g class="kf-turn kf-back"><path fill="url(#${u}f)" d="${tongues(25, 48, 73, -0.15)}"/></g>
          <circle r="52" fill="#fff0bd" filter="url(#${u}s)"/><circle r="49" fill="#0d0508"/><circle r="49" fill="none" stroke="#fff6da" stroke-width="2"/>
          <path fill="none" stroke="#7a2415" stroke-width="3" stroke-linecap="round" opacity=".6" d="M-34 -22A41 41 0 0 1 -8 -40"/>
          <g class="kf-twinkle"><circle cx="35" cy="-35" r="11" fill="#fff" opacity=".5" filter="url(#${u}s)"/><path fill="#fff" d="M35 -55Q37 -37 54 -35Q37 -33 35 -15Q33 -33 16 -35Q33 -37 35 -55Z"/></g></g>`;
      },
      front: (u) => `<defs>
        ${down(u + 'n', [[0, '#6b4048'], [0.28, '#35212b'], [0.8, '#170f16', 0.96], [1, '#170f16', 0]])}
        ${down(u + 'm', [[0, '#8d4a3c'], [0.35, '#472832'], [1, '#1d1219', 0]])}</defs>
        <g class="kf-float"><path fill="url(#${u}m)" d="M96 126C96 112 112 106 122 112C130 98 152 101 156 113C168 108 182 114 180 124C160 133 118 136 96 126ZM224 124C222 114 236 108 248 113C252 101 274 98 282 112C292 106 308 112 308 126C286 136 244 133 224 124Z"/></g>
        <g class="kf-float kf-late">
          <path fill="url(#${u}n)" d="M4 170C-4 148 6 130 22 128C18 106 40 92 58 102C66 84 92 86 98 102C114 96 128 108 124 122C108 134 74 128 54 146C40 160 44 186 34 214C14 204 6 188 4 170Z"/>
          <path fill="url(#${u}n)" d="M400 170C408 148 398 130 382 128C386 106 364 92 346 102C338 84 312 86 306 102C290 96 276 108 280 122C296 134 330 128 350 146C364 160 360 186 370 214C390 204 398 188 400 170Z"/>
          <g fill="none" stroke="#ffab57" stroke-width="1.6" stroke-linecap="round" opacity=".85"><path d="M22 128C18 106 40 92 58 102C66 84 92 86 98 102C114 96 128 108 124 121"/><path d="M382 128C386 106 364 92 346 102C338 84 312 86 306 102C290 96 276 108 280 121"/></g>
        </g>
        <g fill="#ffc46b"><circle class="kf-ember" cx="86" cy="108" r="2"/><circle class="kf-ember kf-late" cx="142" cy="112" r="1.5"/><circle class="kf-ember" cx="262" cy="110" r="1.7"/><circle class="kf-ember kf-late" cx="326" cy="106" r="2.1"/><circle class="kf-ember kf-late" cx="40" cy="128" r="1.6"/><circle class="kf-ember" cx="372" cy="130" r="1.6"/></g>`,
      avatar: (u) => {
        let d = '';
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2,
            w = 0.2,
            l = 60 - ((i * 7) % 4) * 2.4;
          const at = (angle, r) => (60 + Math.cos(angle) * r).toFixed(1) + ' ' + (60 + Math.sin(angle) * r).toFixed(1);
          d += `M${at(a - w, 45)}Q${at(a, 51)} ${at(a + 0.17, l)}Q${at(a + w * 0.8, 50)} ${at(a + w, 45)}Z`;
        }
        return `<defs>${round(u + 'a', [[0.72, '#fff2c4'], [0.84, '#ff9a35'], [1, '#b3240f', 0.5]], 'gradientUnits="userSpaceOnUse" cx="60" cy="60" r="60"')}</defs>
          <g class="kf-orbit kf-slow"><path fill="url(#${u}a)" d="${d}"/></g><circle cx="60" cy="60" r="46.5" fill="none" stroke="#fff0c0" stroke-width="2.4"/>`;
      },
    },
    cloudcat: {
      name: 'Chat de nuage',
      text: 'Un chat fait de brume qui dort sur ta carte.',
      edge: 'linear-gradient(170deg,#fff,#b9d4ff 40%,#c9b9ff)',
      back: (u) => `<defs>${soft(u + 'b', 14)}${round(u + 'l', [[0, '#fff8dc'], [1, '#ffd98c']])}
        ${down(u + 'q', [[0, '#fff'], [0.6, '#dfe9ff'], [1, '#a9b8f4']])}</defs>
        <ellipse cx="238" cy="96" rx="140" ry="34" fill="#a9c6ff" opacity=".62" filter="url(#${u}b)"/>
        <g class="kf-swing"><path stroke="#d6e2ff" stroke-width="1.2" d="M78 -8V34"/><path fill="url(#${u}l)" d="M88 34A21 21 0 1 0 97 66A17 17 0 0 1 88 34Z"/></g>
        ${star(122, 34, 0.9, 'kf-twinkle')}${star(48, 78, 0.7, 'kf-twinkle kf-late')}${star(382, 40, 0.8, 'kf-twinkle')}
        <g class="kf-tail"><path fill="none" stroke="url(#${u}q)" stroke-width="21" stroke-linecap="round" d="M330 106C370 100 386 66 362 48C346 37 330 50 340 62"/><path fill="none" stroke="#8fa6ee" stroke-width="2" stroke-linecap="round" opacity=".6" d="M341 112C374 102 392 74 377 50"/></g>`,
      front: (u) => `<defs>
        ${down(u + 'w', [[0, '#fff'], [0.55, '#eef4ff'], [1, '#b4c4f7']])}
        ${down(u + 'x', [[0, '#fff'], [1, '#c3d0fa']])}
        ${down(u + 'y', [[0, '#fff', 0.95], [1, '#c6d6ff', 0]])}</defs>
        <g class="kf-float"><path fill="url(#${u}y)" d="M10 148C4 130 18 116 34 120C38 102 64 100 72 114C84 106 102 112 102 124C84 134 56 130 44 144C36 154 38 170 32 184C18 176 12 162 10 148Z"/></g>
        <g class="kf-breathe">
          <path fill="url(#${u}w)" d="M176 122C172 104 186 90 202 90C204 66 232 54 252 64C266 46 302 50 312 72C334 70 350 86 346 104C356 112 352 126 338 127C300 134 214 134 176 122Z"/>
          <path fill="none" stroke="#a6b8f2" stroke-width="2" stroke-linecap="round" opacity=".7" d="M238 84C244 74 258 72 266 80M290 98C292 86 308 80 318 90M206 108C208 100 216 97 222 100"/>
        </g>
        <path fill="url(#${u}y)" d="M300 124C312 114 330 118 334 124C348 118 366 122 372 134C384 142 382 160 374 172C368 152 352 142 334 140C320 138 304 136 300 124Z"/>
        <g class="kf-nod">
          <path fill="url(#${u}w)" stroke="#a6b8f2" stroke-width="1.6" stroke-linejoin="round" d="M126 80C118 62 118 42 126 36C136 38 148 48 154 57Q168 53 182 57C188 48 200 38 210 36C218 42 218 62 210 80C218 92 214 108 202 114C194 124 178 126 168 122C158 126 142 124 134 114C122 108 118 92 126 80Z"/>
          <path fill="#ffc3d8" d="M130 63C127 54 128 47 130 44C136 47 141 52 145 57ZM206 63C209 54 208 47 206 44C200 47 195 52 191 57Z"/>
          <g class="kf-asleep" fill="none" stroke="#4a5bb5" stroke-width="3" stroke-linecap="round"><path d="M141 88Q148 95 155 88M181 88Q188 95 195 88"/></g>
          <g class="kf-awake" fill="none" stroke="#4a5bb5" stroke-width="5" stroke-linecap="round"><path d="M148 85v5M188 85v5"/></g>
          <path fill="#f58fb0" d="M164 96Q168 94 172 96Q171 100 168 101Q165 100 164 96Z"/><path fill="none" stroke="#4a5bb5" stroke-width="2" stroke-linecap="round" d="M160 104Q164 108 168 103Q172 108 176 104"/>
          <g stroke="#ffb3cb" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M133 99h6M197 99h6"/></g>
          <g fill="none" stroke="#a6b8f2" stroke-width="1.5" stroke-linecap="round"><path d="M126 94L112 91M127 100L113 102M210 94L224 91M209 100L223 102"/></g>
          ${star(168, 70, 0.95)}
        </g>
        <g fill="url(#${u}x)" stroke="#a6b8f2" stroke-width="1.6"><path d="M136 112C136 104 156 104 157 113C158 126 157 138 147 138C136 138 135 126 136 112Z"/><path d="M178 113C178 104 198 104 199 112C200 126 200 134 190 134C179 134 177 124 178 113Z"/></g>
        <g fill="none" stroke="#8fa6ee" stroke-width="1.6" stroke-linecap="round"><path d="M143 131v5M150 131v5M186 127v5M193 127v5"/></g>`,
      avatar: (u) => `<defs>${down(u + 'a', [[0, '#fff'], [1, '#b4c4f7']])}</defs>
        <path fill="url(#${u}a)" stroke="#a6b8f2" stroke-width="1.4" stroke-linejoin="round" d="M17 40C10 24 11 8 18 3C29 5 40 13 46 21C36 25 24 31 17 40ZM103 40C110 24 109 8 102 3C91 5 80 13 74 21C84 25 96 31 103 40Z"/>
        <path fill="#ffc3d8" d="M20 28C17 19 18 13 20 10C26 12 32 16 36 21C30 23 25 25 20 28ZM100 28C103 19 102 13 100 10C94 12 88 16 84 21C90 23 95 25 100 28Z"/>
        <circle cx="60" cy="60" r="47" fill="none" stroke="url(#${u}a)" stroke-width="4"/>
        <path fill="url(#${u}a)" d="M6 92C2 82 12 75 20 79C24 69 40 71 42 81C52 80 57 90 50 95C40 101 12 102 6 92Z"/>`,
    },
  };
  const has = (id) => typeof id === 'string' && Object.hasOwn(art, id);
  const sheet = (box, body, cls) =>
    `<svg class="${cls}" viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
  function layer(id, plane) {
    if (!has(id)) return '';
    return sheet('0 0 404 250', art[id][plane]('kf' + ++serial), 'kf-art kf-' + plane);
  }
  const portrait = (id) => (has(id) ? sheet('0 0 120 120', art[id].avatar('kf' + ++serial), 'kf-ring') : '');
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
