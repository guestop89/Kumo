'use strict';
// Onglet Cinéma : une façade fermée pour travaux. Les barrières et les rubans répondent au toucher.
const KumoCinema = (() => {
  const t = (s) => KumoI18n.t(s);
  const moving = () => KumoThemes.motion();
  let host = null,
    calm = 0;
  const bulbs = (x0, x1, y, n) =>
    Array.from({ length: n }, (_, i) => `<circle cx="${(x0 + ((x1 - x0) * i) / (n - 1)).toFixed(1)}" cy="${y}" r="3.4" class="ci-a${i % 3}"/>`).join('');
  // Affiches vierges : un cadre éclairé et un motif abstrait, aucune œuvre.
  function poster(x, art, tint) {
    return `<g transform="translate(${x} 268)"><rect x="-5" y="-5" width="86" height="118" rx="4" fill="#2a2145" stroke="#d9a94e" stroke-width="2.5"/><rect width="76" height="108" rx="2" fill="${tint}"/>${art}<path d="M0 0h76L0 62Z" fill="#fff" opacity=".07"/><path d="M12-5v-8M64-5v-8" stroke="#d9a94e" stroke-width="3" stroke-linecap="round"/></g>`;
  }
  const posters = [
    poster(52, '<circle cx="38" cy="42" r="19" fill="#ffd99a"/><path d="M0 84Q20 60 40 80T76 72V108H0Z" fill="#5a4aa5"/><path d="M0 96Q26 80 46 94T76 90V108H0Z" fill="#3b2f7c"/>', '#8f6fd0'),
    poster(150, '<path d="M38 26a9 9 0 1 1 9 13c-6 2-9 5-9 11" fill="none" stroke="#e8f7ff" stroke-width="7" stroke-linecap="round"/><circle cx="38" cy="66" r="4.6" fill="#e8f7ff"/><path d="M16 86h44M24 95h28" stroke="#e8f7ff" stroke-width="3" opacity=".45" stroke-linecap="round"/>', '#3f86a8'),
    poster(574, '<path d="M10 84 38 24 66 84Z" fill="#ffc7a1"/><path d="M38 24 66 84H44Z" fill="#e8785f"/><path d="M14 96h48" stroke="#ffe9d6" stroke-width="3" opacity=".55" stroke-linecap="round"/>', '#a8445f'),
    poster(672, '<g fill="none" stroke="#dff7de" stroke-width="4"><circle cx="38" cy="46" r="24"/><circle cx="38" cy="46" r="14" opacity=".7"/></g><circle cx="38" cy="46" r="5" fill="#dff7de"/><path d="M18 88h40M26 97h24" stroke="#dff7de" stroke-width="3" opacity=".5" stroke-linecap="round"/>', '#3f8568'),
  ].join('');
  // Un ruban : le texte se répète, le tout pivote autour de son milieu.
  function tape(id, x, y, turn, width, label, pitch) {
    const n = Math.ceil(width / pitch),
      half = width / 2;
    const words = Array.from({ length: n + 1 }, (_, i) => {
      const cx = -half + 26 + i * pitch;
      return `<text x="${cx}" y="7.5">${label}</text><path d="M${cx + pitch - 17} -10l-10 20h9l10-20Z" fill="#1d1a2b"/>`;
    }).join('');
    return `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="ci-ruban" data-ci="ruban" role="button" tabindex="0" aria-label="${esc(t('Faire vibrer le ruban'))}"><rect class="ci-prise" x="${-half}" y="-24" width="${width}" height="48" fill="transparent"/><rect x="${-half}" y="-15" width="${width}" height="30" fill="#ffd23e"/><path d="M${-half}-12.5H${half}M${-half} 12.5H${half}" stroke="#1d1a2b" stroke-width="2"/><g clip-path="url(#ci-r-${id})">${words}</g><path d="M${-half}-15H${half}" stroke="#fff" stroke-width="2" opacity=".4"/></g><clipPath id="ci-r-${id}"><rect x="${-half}" y="-15" width="${width}" height="30"/></clipPath></g>`;
  }
  function barrier(id, x, y, width) {
    const stripes = Array.from({ length: Math.ceil(width / 34) + 1 }, (_, i) => `<path d="M${-width / 2 + i * 34 - 18} 15 ${-width / 2 + i * 34} -15h17l-18 30Z"/>`).join('');
    const plank = (dy) => `<g transform="translate(0 ${dy})"><g clip-path="url(#ci-b-${id})"><rect x="${-width / 2}" y="-15" width="${width}" height="30" rx="5" fill="#fff6e8"/><g fill="#ff6b3d">${stripes}</g><path d="M${-width / 2} 12h${width}" stroke="#000" stroke-width="7" opacity=".12"/></g><rect x="${-width / 2}" y="-15" width="${width}" height="30" rx="5" fill="none" stroke="#3a2233" stroke-width="2.6"/></g>`;
    const w = width / 2 - 24;
    return `<g transform="translate(${x} ${y})"><clipPath id="ci-b-${id}"><rect x="${-width / 2}" y="-15" width="${width}" height="30" rx="5"/></clipPath><ellipse cy="3" rx="${width / 2}" ry="7" fill="#05040d" opacity=".35"/>
      <g class="ci-barriere" data-ci="barriere" role="button" tabindex="0" aria-label="${esc(t('Bousculer la barrière'))}">
      <path d="M${-w}-72-${w + 13} 0M${-w}-72-${w - 13} 0M${w}-72 ${w - 13} 0M${w}-72 ${w + 13} 0" stroke="#3a2233" stroke-width="9" stroke-linecap="round"/><path d="M${-w}-72-${w + 13} 0M${-w}-72-${w - 13} 0M${w}-72 ${w - 13} 0M${w}-72 ${w + 13} 0" stroke="#aeb6cf" stroke-width="4.5" stroke-linecap="round"/>
      ${plank(-62)}${plank(-25)}
      <g transform="translate(${w} -86) scale(1.35)"><circle class="ci-halo" r="24" fill="#ffb13d"/><path d="M-9 7a9 11 0 0 1 18 0Z" fill="#ffb13d" stroke="#3a2233" stroke-width="2.4"/><path class="ci-lampe" d="M-6 5a6 8 0 0 1 12 0Z" fill="#fff2c4"/><rect x="-11" y="6" width="22" height="6" rx="2" fill="#3a2233"/></g></g></g>`;
  }
  const cone = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="2" rx="24" ry="5" fill="#05040d" opacity=".35"/><g class="ci-cone" data-ci="cone"><path d="M-5-46Q0-50 5-46L15-4H-15Z" fill="#ff6b3d" stroke="#3a2233" stroke-width="2.6" stroke-linejoin="round"/><path d="M-8.5-31h17l2.7 11h-22.4Z" fill="#fff6e8"/><path d="M-22-5h44q3 0 3 5h-50q0-5 3-5Z" fill="#ff8a5c" stroke="#3a2233" stroke-width="2.6" stroke-linejoin="round"/></g></g>`;
  const folds = Array.from({ length: 12 }, (_, i) => `<path d="M${304 + i * 16} 258q-5 60 0 126h9q-5-66 0-126Z" fill="#5d0f2c" opacity=".55"/>`).join('');
  function scene() {
    return `<svg class="ci-scene" viewBox="0 0 800 500" preserveAspectRatio="xMidYMax slice" role="group" aria-label="${esc(t('Façade d’un cinéma fermé pour travaux'))}">
      <defs><linearGradient id="ci-ciel" x2="0" y2="1"><stop stop-color="#0c0f2b"/><stop offset=".6" stop-color="#2a2060"/><stop offset="1" stop-color="#5b3278"/></linearGradient>
      <linearGradient id="ci-mur" x2="0" y2="1"><stop stop-color="#3a2d6b"/><stop offset="1" stop-color="#2a1f50"/></linearGradient>
      <linearGradient id="ci-rideau" x2="0" y2="1"><stop stop-color="#7e1537"/><stop offset=".5" stop-color="#c22b52"/><stop offset="1" stop-color="#8b1a3f"/></linearGradient>
      <linearGradient id="ci-cone-lumiere" x2="0" y2="1"><stop stop-color="#ffdc9a" stop-opacity=".34"/><stop offset="1" stop-color="#ffdc9a" stop-opacity="0"/></linearGradient></defs>
      <rect x="-400" width="1600" height="500" fill="url(#ci-ciel)"/>
      <g fill="#fff">${[[34, 40, 1.4], [92, 96, 1], [150, 32, 1.7], [212, 74, 1.1], [612, 38, 1.5], [676, 92, 1], [738, 46, 1.8], [772, 128, 1], [20, 150, 1.2]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" class="ci-e${i % 3}"/>`).join('')}</g>
      <path d="M-400 210h420v-46h44v26h38v-60h30v300H-400ZM1200 196H784v-52h-40v30h-36v-44h-30v300h522Z" fill="#17143a"/>
      <g fill="#ffcf7a" opacity=".55"><path d="M34 178h8v10h-8ZM112 146h7v9h-7ZM690 148h7v9h-7ZM756 160h8v10h-8ZM756 182h8v10h-8Z"/></g>
      <path d="M20 412V222h118v-44h72v-46h62V92h256v40h62v46h72v44h118v190Z" fill="url(#ci-mur)" stroke="#1a1338" stroke-width="3"/>
      <g fill="none" stroke="#6b56ae" stroke-width="3" opacity=".75"><path d="M28 230h118v-44h72v-46h62v-40h240v40h62v46h72v44h118"/></g>
      <path d="M400 62l9 17 19 3-14 13 4 19-18-9-18 9 4-19-14-13 19-3Z" fill="#d9a94e" stroke="#1a1338" stroke-width="2.5" stroke-linejoin="round"/>
      <g stroke="#4c3b8a" stroke-width="5" opacity=".8"><path d="M232 150v84M250 150v84M550 150v84M568 150v84"/></g>
      <g class="ci-neon${t('Cinéma').length > 7 ? ' ci-long' : ''}"><rect x="276" y="118" width="248" height="74" rx="37" fill="#1a1338"/><rect class="ci-tube" x="276" y="118" width="248" height="74" rx="37" fill="none"/><text x="400" y="173">${esc(t('Cinéma'))}</text><text class="ci-coeur" x="400" y="173">${esc(t('Cinéma'))}</text></g>
      <path d="M212 252 236 206H564l24 46Z" fill="#211844" stroke="#1a1338" stroke-width="3" stroke-linejoin="round"/>
      <rect x="248" y="211" width="304" height="33" rx="4" fill="#fff4da"/><path d="M248 222h304M248 233h304" stroke="#d8c49a" stroke-width="1"/><text class="ci-lettres" x="400" y="234">${esc(t('En travaux'))}</text>
      <rect x="206" y="250" width="388" height="14" rx="4" fill="#d9a94e" stroke="#1a1338" stroke-width="2.5"/>
      <g class="ci-ampoules">${bulbs(218, 582, 257, 23)}</g>
      ${posters}
      <path d="M284 264h232v148H284Z" fill="#140d2c"/><path d="M294 264h212v148H294Z" fill="url(#ci-rideau)"/><g class="ci-rideau">${folds}</g>
      <path d="M294 264h212v18q-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0-13 14-26.5 0Z" fill="#8b1a3f" stroke="#e6b45a" stroke-width="2.2"/>
      <path d="M396 284q-3 60 2 128h5q-4-68 0-128Z" fill="#ffd98e" opacity=".55"/>
      <path d="M284 264h10v148h-10ZM506 264h10v148h-10Z" fill="#d9a94e"/>
      <path d="M240 264h320l70 150H170Z" fill="url(#ci-cone-lumiere)"/>
      <path d="M-400 410h1600v90H-400Z" fill="#241c45"/><path d="M-400 410h1600v7H-400Z" fill="#4b3c80"/><path d="M-400 462h1600M120 417 60 462M260 417l-30 45M400 417v45M540 417l30 45M680 417l60 45" stroke="#382c66" stroke-width="2.5"/>
      <ellipse cx="400" cy="440" rx="230" ry="20" fill="#ffcf85" opacity=".1"/>
      ${tape('a', 400, 318, 13, 430, 'BEWARE!', 146)}${tape('b', 400, 322, -12, 430, 'NOT OUT YET', 196)}
      ${cone(184, 446, 1)}${cone(642, 440, 0.9)}
      <g class="ci-nuage" data-ci="nuage" role="button" tabindex="0" aria-label="${esc(t('Saluer le petit nuage'))}"><rect class="ci-prise" x="392" y="334" width="112" height="112" fill="transparent"/><g class="ci-bonhomme"><svg x="394" y="334" width="112" height="108" overflow="visible">${KumoSpecial.nuage({ extra: 'chantier' })}</svg></g></g>
      ${barrier('a', 300, 470, 188)}${barrier('b', 524, 482, 160)}
    </svg>`;
  }
  const swing = (node, frames, duration) => node.animate(frames, { duration, easing: 'ease-out' });
  // Un coup, puis des oscillations qui s'éteignent : tout s'arrête seul.
  const wobble = (turn, more = '') =>
    [0, 1, -0.7, 0.45, -0.26, 0.12, 0].map((k) => ({ transform: `rotate(${turn * k}deg) ${more}` }));
  let last = 1;
  function mood(face, pose, ms) {
    const cloud = host.querySelector('.ci-nuage .ks-nuage');
    cloud.dataset.face = face;
    if (moving()) cloud.dataset.pose = pose;
    clearTimeout(calm);
    calm = setTimeout(() => {
      cloud.dataset.face = 'normal';
      cloud.dataset.pose = 'debout';
    }, ms);
  }
  function touch(node) {
    const kind = node.dataset.ci;
    last = -last;
    if (kind === 'nuage') return mood(last > 0 ? 'clin' : 'heureux', last > 0 ? 'salut' : 'fete', 1900);
    mood('surpris', 'salut', 1500);
    if (!moving()) return;
    if (kind === 'barriere') swing(node, wobble(5 * last), 1100);
    if (kind === 'cone') swing(node, wobble(17 * last), 1000);
    if (kind === 'ruban')
      swing(node, [0, 1, -0.8, 0.6, -0.4, 0.25, -0.12, 0].map((k) => ({ transform: `translateY(${k * 11}px) scaleY(${1 + Math.abs(k) * 0.12}) rotate(${k * 1.4 * last}deg)` })), 850);
  }
  function paint(node) {
    if (node.dataset.langue === KumoI18n.code && node.firstChild) return;
    host = node;
    node.dataset.langue = KumoI18n.code;
    node.setAttribute('translate', 'no');
    node.innerHTML = `<div class="ci-cadre">${scene()}</div><p class="ci-note">${esc(t('Films, séries et animés arriveront ici plus tard.'))}</p>`;
    node.onclick = (e) => {
      const target = e.target.closest('[data-ci]');
      if (target) touch(target);
    };
    node.onkeydown = (e) => {
      const target = e.target.closest('[data-ci]');
      if (!target || !['Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      touch(target);
    };
  }
  return { paint };
})();
