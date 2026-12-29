'use strict';
// Dessins originaux de Kumo, tracés à la main : drapeaux, badges, succès, emblèmes, flamme.
// Aucun identifiant interne : un même dessin peut apparaître plusieurs fois dans la page.
const KumoArt = (() => {
  const svg = (box, body, size, cls) =>
    `<svg class="${cls}" viewBox="0 0 ${box} ${box}" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
  const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const line = (d, color, width, more = '') =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const dot = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  function star(cx, cy, r, turn = 0, inner = 0.39, points = 5) {
    let d = '';
    for (let i = 0; i < points * 2; i++) {
      const a = ((i * 180) / points - 90 + turn) * (Math.PI / 180),
        k = i % 2 ? r * inner : r;
      d += (i ? 'L' : 'M') + (cx + k * Math.cos(a)).toFixed(2) + ' ' + (cy + k * Math.sin(a)).toFixed(2);
    }
    return d + 'Z';
  }
  const bandsV = (a, b, c) => rect(0, 0, 14, 40, a) + rect(13.3, 0, 13.4, 40, b) + rect(26.7, 0, 13.3, 40, c);
  const bandsH = (a, b, c) => rect(0, 0, 40, 14, a) + rect(0, 13.3, 40, 13.4, b) + rect(0, 26.7, 40, 13.3, c);

  // Drapeaux recadrés pour rester lisibles dans un disque.
  const flags = {
    fr: bandsV('#23408e', '#fff', '#e1373f'),
    it: bandsV('#1f8f4e', '#fff', '#d3353f'),
    de: bandsH('#1c1c1e', '#d8232a', '#f7c933'),
    nl: bandsH('#b5273a', '#fff', '#27468e'),
    ru: bandsH('#fff', '#2650a8', '#d62f35'),
    pl: rect(0, 0, 40, 20, '#fff') + rect(0, 20, 40, 20, '#d9294a'),
    uk: rect(0, 0, 40, 20, '#2b6fd0') + rect(0, 20, 40, 20, '#ffd93b'),
    ja: rect(0, 0, 40, 40, '#fff') + dot(20, 20, 9.5, '#c9213b'),
    es:
      rect(0, 0, 40, 40, '#c8202f') +
      rect(0, 10, 40, 20, '#fcc62e') +
      path('M11 16h7v6a3.5 3.5 0 0 1-7 0Z', '#b0202c') +
      path('M11.4 15.2v-3l1.7 1.3 1.4-1.9 1.4 1.9 1.7-1.3v3Z', '#a4701a') +
      rect(14.1, 16.6, 0.9, 8.2, '#fcc62e'),
    pt:
      rect(0, 0, 16, 40, '#1b7345') +
      rect(16, 0, 24, 40, '#d6262e') +
      dot(16, 20, 7.4, '#f8d243') +
      path('M12 15.5h8v5.4a4 4 0 0 1-8 0Z', '#fff') +
      dot(16, 18, 1, '#27468e') +
      dot(14.1, 20, 1, '#27468e') +
      dot(17.9, 20, 1, '#27468e') +
      dot(16, 22, 1, '#27468e'),
    tr:
      rect(0, 0, 40, 40, '#d81f2c') +
      dot(17, 20, 9, '#fff') +
      dot(19.4, 20, 7.2, '#d81f2c') +
      path(star(27.6, 20, 4.4, -18), '#fff'),
    en:
      rect(0, 0, 40, 40, '#24407f') +
      line('M0 0 40 40M40 0 0 40', '#fff', 8) +
      line('M0 0 40 40M40 0 0 40', '#cf2436', 3) +
      line('M20-2v44M-2 20h44', '#fff', 12) +
      line('M20-2v44M-2 20h44', '#cf2436', 7),
    // L'arabe n'appartient pas à un seul pays : palmes et croissant sur fond vert.
    ar:
      rect(0, 0, 40, 40, '#1a7a4a') +
      dot(20, 18.5, 8, '#fff') +
      dot(20, 16, 7, '#1a7a4a') +
      line('M10.5 14c-3 7 .4 14 9.5 17.6C29.1 28 32.5 21 29.5 14', '#fff', 1.6) +
      path('M8.8 17.5l-4-1.6 1 3.8 3.4 1Zm1 5.2-4.2-.6 2 3.4 3.5.2Zm3.2 4.6-4 .8 3 2.4 3.2-.9ZM31.2 17.5l4-1.6-1 3.8-3.4 1Zm-1 5.2 4.2-.6-2 3.4-3.5.2Zm-3.2 4.6 4 .8-3 2.4-3.2-.9Z', '#fff'),
    ko:
      rect(0, 0, 40, 40, '#fff') +
      '<g transform="rotate(-33 20 20)">' +
      path('M11 20a9 9 0 0 1 18 0Z', '#cc2c3f') +
      path('M29 20a9 9 0 0 1-18 0Z', '#1f4b99') +
      dot(15.5, 20, 4.5, '#cc2c3f') +
      dot(24.5, 20, 4.5, '#1f4b99') +
      '</g>' +
      line('M7.2 13.2l4-5.2M8.9 14.5l4-5.2M10.6 15.8l4-5.2', '#22242a', 1.1) +
      line('M25.5 29.2l4-5.2M27.2 30.5l4-5.2M28.9 31.8l4-5.2', '#22242a', 1.1) +
      line('M25.5 10.7l4 5.2M27.2 9.4l4 5.2M28.9 8.1l4 5.2', '#22242a', 1.1) +
      line('M7.2 26.7l4 5.2M8.9 25.4l4 5.2M10.6 24.1l4 5.2', '#22242a', 1.1),
    zh:
      rect(0, 0, 40, 40, '#db2a26') +
      path(star(14.5, 18, 7.2), '#ffdc3c') +
      path(star(25, 9.5, 2.5, 20), '#ffdc3c') +
      path(star(29.6, 14.6, 2.5, -10), '#ffdc3c') +
      path(star(29.6, 21.4, 2.5, 8), '#ffdc3c') +
      path(star(25, 26.6, 2.5, -14), '#ffdc3c'),
    hi:
      bandsH('#fb9a3c', '#fff', '#1c8440') +
      `<circle cx="20" cy="20" r="5.3" fill="none" stroke="#24408e" stroke-width="1.1"/>` +
      Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6;
        return line(`M20 20l${(5 * Math.cos(a)).toFixed(2)} ${(5 * Math.sin(a)).toFixed(2)}`, '#24408e', 0.55);
      }).join('') +
      dot(20, 20, 1.2, '#24408e'),
  };

  // Badges : fond coloré, dessin clair, lisible à 20 px.
  const W = '#fff';
  const soft = 'opacity=".55"';
  const badges = {
    age: [
      '#4c74e8',
      dot(20, 20, 6.5, W) +
        `<ellipse cx="20" cy="20" rx="13" ry="4.6" fill="none" stroke="#fff" stroke-width="2" transform="rotate(-24 20 20)"/>` +
        dot(30, 11.5, 1.8, W),
    ],
    admin: [
      '#0f8f68',
      path('M9.5 26.5 8 14.5l6.6 4.3L20 10.5l5.4 8.3 6.6-4.3-1.5 12Z', W) + rect(10, 28.5, 20, 2.8, W),
    ],
    moderator: [
      '#2478b8',
      path('M20 8.5 30 12v7.5c0 6.2-4.2 10.2-10 12.5-5.8-2.3-10-6.3-10-12.5V12Z', W) +
        path(star(20, 19.6, 5.6), '#2478b8'),
    ],
    beta: [
      '#c44a8e',
      path('M16 9h8v2.2h-1.3v6l6.5 10.6a2.3 2.3 0 0 1-2 3.5H12.8a2.3 2.3 0 0 1-2-3.5l6.5-10.6v-6H16Z', W) +
        dot(17.5, 26.5, 1.7, '#c44a8e') +
        dot(22.3, 24, 1.3, '#c44a8e') +
        dot(21.8, 28.3, 1, '#c44a8e'),
    ],
    og: [
      '#b7791f',
      path('M14 9h4.5l3 6-3.8 2.4ZM26 9h-4.5l-3 6 3.8 2.4Z', W, soft) +
        dot(20, 23.5, 8, W) +
        path(star(20, 23.7, 5.2), '#b7791f'),
    ],
    newyear: [
      '#5b45c9',
      Array.from({ length: 10 }, (_, i) => {
        const a = (i * Math.PI) / 5 - Math.PI / 2,
          far = i % 2 ? 9.5 : 12.5,
          at = (r) => (20 + r * Math.cos(a)).toFixed(2) + ' ' + (18.5 + r * Math.sin(a)).toFixed(2);
        const [x, y] = at(far).split(' ');
        return line('M' + at(4) + 'L' + at(far - 3), i % 2 ? '#ffd76e' : W, 1.9) + dot(x, y, 1.3, i % 2 ? '#ffd76e' : W);
      }).join('') + path(star(20, 18.5, 3.2, 0, 0.45, 4), '#ffd76e'),
    ],
    createur: [
      '#c2502f',
      path('M27.5 8.5a2.7 2.7 0 0 1 4 3.6L21.8 23l-4-4Z', W) +
        path('M16.4 20.4l3.3 3.3c.6 4.7-4.7 8.3-11.2 6.6 3-1.3 2.6-3 3-5.5.4-2.6 2.5-4.3 4.9-4.4Z', W),
    ],
    traducteur: [
      '#11808c',
      path('M9 10.5h13v10.5h-6.5L11.5 24.6V21H9Z', W, soft) +
        path('M18 16h13.5v11.5H29v4l-4.3-4H18Z', W) +
        line('M21 20h7.5M24.7 18.8V20M27 20c-.7 2.3-2.5 3.8-5 4.7M22.7 20c.7 2 2.3 3.5 4.9 4.7', '#11808c', 1.3),
    ],
    chasseur: [
      '#5d8a1c',
      `<ellipse cx="20" cy="22.5" rx="6.2" ry="8" fill="#fff"/>` +
        path('M15.8 14a4.3 4.3 0 0 1 8.4 0Z', W) +
        line('M20 16.5v14M13.5 19.5 9.5 17M13 23.5H8.5M14 27.5l-3.8 3M26.5 19.5l4-2.5M27 23.5h4.5M26 27.5l3.8 3M17.5 10.5 15.6 8M22.5 10.5 24.4 8', W, 1.7) +
        line('M20 16v14', '#5d8a1c', 1.3),
    ],
    entraide: [
      '#c23a55',
      path('M20 30.5C10.5 24.2 9 19.3 10.6 15.6 12.4 11.5 17.6 11.3 20 15c2.4-3.7 7.6-3.5 9.4.6 1.6 3.7.1 8.6-9.4 14.9Z', W) +
        line('M20 18.2v6.6M16.7 21.5h6.6', '#c23a55', 2.2),
    ],
  };

  // Succès : seize dessins distincts en deux tons (teinte pleine et teinte légère).
  const C = 'currentColor';
  const half = 'opacity=".42"';
  const feats = {
    hello:
      path('M5 9.5A4.5 4.5 0 0 1 9.5 5h13A4.5 4.5 0 0 1 27 9.5v7a4.5 4.5 0 0 1-4.5 4.5H15l-6 5.5V21A4.5 4.5 0 0 1 5 16.5Z', C, half) +
      line('M10 11h8.5a2.2 2.2 0 1 0-2-3.2M10 15h11.5a2 2 0 1 1-1.8 2.9', C, 2),
    hour:
      path('M10 8h12c0 5-3.5 6.5-4.5 8 1 1.5 4.5 3 4.5 8H10c0-5 3.5-6.5 4.5-8C13.5 14.5 10 13 10 8Z', C, half) +
      path('M12 24c.6-2.3 2.5-3.3 4-4.5 1.5 1.2 3.4 2.2 4 4.5Zm1.3-12h5.4L16 14.6Z', C) +
      line('M9 5.8h14M9 26.2h14', C, 2.4),
    friend:
      dot(11.5, 12, 4.5, C) +
      dot(21, 12.5, 4, C, half) +
      path('M4 26c0-5 3.2-8 7.5-8s7.5 3 7.5 8Z', C) +
      path('M20.8 26c0-3.2-1-5.6-2.6-7.4A6.8 6.8 0 0 1 28 26Z', C, half) +
      path('M25.5 4.6c.9-1.6 3.5-1 3.5 1 0 1.5-1.7 2.7-3.5 4-1.8-1.3-3.5-2.5-3.5-4 0-2 2.6-2.6 3.5-1Z', C),
    react:
      dot(15, 17, 10, C, half) +
      dot(11.5, 15, 1.6, C) +
      dot(18.5, 15, 1.6, C) +
      line('M10 19.5c2.5 4 7.5 4 10 0', C, 2.2) +
      path(star(26, 7.5, 4.5, 0, 0.35, 4), C),
    flame3:
      line('M7 27 17 17', C, 3, half) +
      path('M18.5 5c4.5 3.2 7 6.3 6 10a5.7 5.7 0 0 1-10.9.4c-.8-2.5.4-4 1.7-5.7.5 1.2 1 1.7 1.8 2 .6-2.3.3-4.3 1.4-6.7Z', C) +
      line('M27 7.5l1.5-1.5M28.5 13h1.7M11.5 7 10 5.5', C, 1.8),
    voice1:
      `<rect x="12" y="4.5" width="8" height="14" rx="4" fill="currentColor"/>` +
      line('M8.5 14.5a7.5 7.5 0 0 0 15 0M16 22v4.5M12 26.8h8', C, 2.2) +
      line('M4.5 11v6M27.5 11v6', C, 2.2, half),
    msg500:
      path('M13 27l1.6-11h2.8L19 27Z', C) +
      '<g transform="rotate(18 16 12.5)">' +
      path('M16.6 11.9V3.5h4v8.4ZM16.6 13.1H25v4h-8.4ZM15.4 13.1v8.4h-4v-8.4ZM15.4 11.9H7v-4h8.4Z', C, half) +
      line('M16 3.5v18M7 12.5h18', C, 1.8) +
      '</g>' +
      dot(16, 12.5, 2, C),
    quests:
      path('M4.5 9 12 6.5v17L4.5 26Zm15.5-2.5L27.5 9v17L20 23.5Z', C, half) +
      path('M12 6.5l8 0v17l-8 0Z', C, 'opacity=".2"') +
      line('M7 21.5c3-1 3-4.5 6-4.5s3 3 5.5 2', C, 2, 'stroke-dasharray="1 3.6"') +
      line('M21.5 19V8', C, 2) +
      path('M21.5 7.5l6.5 2.7-6.5 2.8Z', C),
    stream10:
      `<rect x="4" y="6" width="24" height="16" rx="3" fill="currentColor" opacity=".42"/>` +
      path('M13.5 10v8l7-4Z', C) +
      line('M16 22v4M10.5 26.5h11', C, 2.2) +
      line('M7 9.5v3M25 15.5v3', C, 1.8),
    level20:
      path('M20.5 5.5A10 10 0 1 0 27 20.3 8.7 8.7 0 0 1 20.5 5.5Z', C) +
      path('M11 28a4 4 0 0 1 .3-8 6 6 0 0 1 11.4 1.3A3.4 3.4 0 0 1 22.6 28Z', C, 'opacity=".5"') +
      path(star(24.5, 9.5, 2.8, 0, 0.4, 4), C),
    flame30:
      path('M16.3 4c5 3.8 7.5 7.2 6.2 11.2A6.8 6.8 0 0 1 9.7 15c-.7-2.8.8-4.6 2.3-6.6.5 1.5 1.2 2.2 2.2 2.5.7-2.5.4-4.3 2.1-6.9Z', C) +
      line('M7 27.5 25 22M7 22l18 5.5', C, 3.2, 'opacity=".5"'),
    active250:
      path('M5 15.5 16 5.5l11 10v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2Z', C, half) +
      line('M3.5 16 16 4.7 28.5 16', C, 2.5) +
      path('M16 24.5c-3.6-2.5-5-4.3-5-6.2 0-2.7 3.6-3.5 5-1 1.4-2.5 5-1.7 5 1 0 1.9-1.4 3.7-5 6.2Z', C),
    voice100:
      path('M18.5 9.5A6.5 6.5 0 1 0 22.3 19 5.8 5.8 0 0 1 18.5 9.5Z', C, 'opacity=".5"') +
      line('M5.5 19v-3a10.5 10.5 0 0 1 21 0v3', C, 2.4) +
      `<rect x="3.8" y="17.5" width="5" height="8.5" rx="2.3" fill="currentColor"/><rect x="23.2" y="17.5" width="5" height="8.5" rx="2.3" fill="currentColor"/>`,
    msg10k:
      path('M16 8.5C12.5 6 8.5 5.5 4.5 6v14.5c4-.5 8 0 11.5 2.5Z', C) +
      path('M16 8.5c3.5-2.5 7.5-3 11.5-2.5v14.5c-4-.5-8 0-11.5 2.5Z', C, half) +
      line('M4.5 25.5c2-1.5 3.8-1.5 5.8 0s3.8 1.5 5.7 0 3.8-1.5 5.7 0 3.8 1.5 5.8 0', C, 2.1),
    level50:
      path('M2.5 26.5 12 11l5 7.5 3-4 9.5 12Z', C, half) +
      path('M12 11l3.7 5.6-2 1.7-1.8-1.5-2.4 1.8-1.1-1.1Z', C) +
      line('M12 11V3.5', C, 2) +
      path('M12 3.3l6.5 2.3L12 8Z', C),
    flame365:
      Array.from(
        { length: 8 },
        (_, i) =>
          `<path d="M16 1.8c2.2 2.5 2.2 4.2 0 6.2-2.2-2-1.5-3.5 0-6.2Z" fill="currentColor" opacity=".5" transform="rotate(${i * 45} 16 16)"/>`,
      ).join('') +
      dot(16, 16, 6.5, C) +
      line('M13 15.5v.3M19 15.5v.3M13.5 18.2c1.5 1.5 3.5 1.5 5 0', 'var(--pr-hole)', 1.5),
  };

  // Emblèmes de niveau. Le nuage de Kumo reste au centre, le décor s'enrichit à chaque palier.
  const cloud = (fill, more = '') =>
    path('M15.5 33.5a6.3 6.3 0 0 1-.4-12.6 9.4 9.4 0 0 1 18-1.3 7 7 0 0 1-.6 13.9Z', fill, more);
  const face =
    dot(20.7, 26.5, 1.35, '#1b2748') + dot(27.6, 26.5, 1.35, '#1b2748') + line('M22.7 28.9c.9.8 2 .8 2.9 0', '#1b2748', 1.1);
  const disc = (fill, edge, width = 1.8) =>
    `<circle cx="24" cy="24" r="21" fill="${fill}" stroke="${edge}" stroke-width="${width}"/>`;
  const ring = (n, r, size, fill, turn = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = ((i * 360) / n + turn - 90) * (Math.PI / 180);
      return dot((24 + r * Math.cos(a)).toFixed(2), (24 + r * Math.sin(a)).toFixed(2), size, fill);
    }).join('');
  const petals = (n, d, fill, turn = 0) =>
    Array.from({ length: n }, (_, i) => `<path d="${d}" fill="${fill}" transform="rotate(${(i * 360) / n + turn} 24 24)"/>`).join('');
  const small = (fill, crown = '') =>
    '<g transform="translate(3.8 9.5) scale(.84)">' + cloud(fill) + crown + face + '</g>';
  const emblems = [
    disc('#33415f', '#7f92b8') + line('M10 17h9M31 14h7M9 37h12M29 38h8', '#8ea1c6', 1.7) + cloud('#b9c6de') + face,
    disc('#234a86', '#8fc0ff') + dot(33, 14, 4.5, '#ffe6a3') + line('M11 37.5h11M27 39h8', '#8fc0ff', 1.7) + cloud('#eef5ff') + face,
    petals(4, 'M24 .8 27 6h-6Z', '#ffd98a') +
      disc('#263b78', '#ffd98a') +
      path(star(24, 12.5, 6), '#ffd98a') +
      dot(11.5, 20, 1.2, W) + dot(37, 18, 1.2, W) + dot(13, 38, 1, W) + small('#f4f7ff'),
    petals(8, 'M24 .8 26 5h-4Z', '#cfd6ff', 0) +
      disc('#28306a', '#cfd6ff') +
      path('M27 6.5a7.3 7.3 0 1 0 6.9 10A6.3 6.3 0 0 1 27 6.5Z', '#ffe9b0') +
      path(star(13.5, 15, 2.6, 0, 0.4, 4), W) + dot(12, 36, 1.1, W) + dot(35.5, 37, 1.2, W) + small('#f4f5ff'),
    petals(6, 'M24 .3 27 6.5h-6Z', '#6fe0da', 30) +
      disc('#114a63', '#6fe0da') +
      path('M41 8.5 27.5 14.6a4 4 0 1 0 3.4 5.3Z', '#a8fff6', 'opacity=".55"') +
      dot(28.3, 17, 4.2, '#e4fffc') +
      dot(12, 15, 1.2, W) + dot(17, 10, 1, W) + dot(36, 36, 1.2, W) + small('#effffd'),
    petals(12, 'M24 .3 26 5.5h-4Z', '#ffab7a') +
      disc('#5a2b4f', '#ffab7a', 2.2) +
      dot(24, 14, 7, '#ff9a6b') + path('M17.3 12.2h13.4l.3 2.6H17Z', '#ffd2a8') +
      `<ellipse cx="24" cy="14.5" rx="12.5" ry="3" fill="none" stroke="#ffe3c2" stroke-width="1.7" transform="rotate(-14 24 14.5)"/>` +
      dot(10.5, 27, 1.1, W) + dot(38, 28, 1.1, W) + small('#fff5ee'),
    petals(8, 'M24 0 28 7h-8Z', '#b9a2ff') + ring(8, 21, 1.5, '#f0eaff', 22.5) +
      disc('#372a78', '#b9a2ff', 2.2) +
      line('M10.5 21 16 11.5 24.5 9l7.5 6 5.5-3', '#d9cdff', 1.2) +
      path(star(10.5, 21, 2.2, 0, 0.4, 4) + star(16, 11.5, 2.8, 0, 0.4, 4) + star(24.5, 9, 2.4, 0, 0.4, 4) + star(32, 15, 3, 0, 0.4, 4) + star(37.5, 12, 2, 0, 0.4, 4), W) +
      dot(12, 37, 1.2, W) + dot(36.5, 37, 1.2, W) + small('#f6f2ff'),
    petals(16, 'M24 0 26 6h-4Z', '#7df0b4') + ring(16, 21.5, 1, '#e5fff1', 11.25) +
      disc('#0f3b52', '#7df0b4', 2.4) +
      path('M7 24c3-10 6-14 8-15 1 5 3 6 5 1 2-3 3-3 5 1 2 5 4 3 6-2 3 2 7 7 9 14-8-4-24-4-33 1Z', '#58e0a6', 'opacity=".6"') +
      path('M9 26c5-6 9-9 12-9 4 0 5 3 8 1 3-1 7 3 10 8Z', '#a68cff', 'opacity=".7"') +
      dot(12, 37, 1.1, W) + dot(37, 36, 1.1, W) + small('#f0fff8'),
    petals(12, 'M24-.5 27.5 7h-7Z', '#ffd36b') + petals(12, 'M24 1.5 25.8 6h-3.6Z', '#fff3cf', 15) +
      disc('#2a1a5e', '#ffd36b', 2.6) +
      `<g transform="rotate(-20 24 18)"><ellipse cx="24" cy="18" rx="17" ry="8" fill="#7d5cf0" opacity=".55"/><ellipse cx="24" cy="18" rx="12" ry="5" fill="#ff8fc7" opacity=".6"/><ellipse cx="24" cy="18" rx="6.5" ry="2.6" fill="#fff1c9"/></g>` +
      path(star(12.5, 12, 2.6, 0, 0.4, 4) + star(36, 27, 2.3, 0, 0.4, 4) + star(35, 10.5, 1.9, 0, 0.4, 4), W) +
      small('#fffaf0', path('M18.5 17.5l-.8-5.5 3.5 2.6L24 10.5l2.8 4.1 3.5-2.6-.8 5.5Z', '#ffd36b')),
  ];

  const flameBody =
    '<path class="pr-f1" d="M33 3c17 12 25 24 22 39-2 13-12 21-23 21S9 55 8 42c-1-9 4-15 9-22 2 5 4 8 8 9 3-9 1-17 8-26Z"/>' +
    '<path class="pr-f2" d="M34 22c9 7 13 14 12 23-1 8-7 13-14 13s-13-5-14-12c-1-6 2-10 5-14 1 3 3 5 5 5 3-5 2-10 6-15Z"/>' +
    '<path class="pr-f3" d="M33 39c5 4 7 8 6 12-1 4-3 7-7 7s-7-3-7-7c0-5 4-7 8-12Z"/>';
  function flame(days, size = 72) {
    const stage = days >= 100 ? 4 : days >= 30 ? 3 : days >= 7 ? 2 : 1;
    const sparks = [12, 50, 22, 44].slice(0, stage).map((x, i) => `<circle class="pr-spark" style="--i:${i}" cx="${x}" cy="${20 - i * 3}" r="${2 - i * 0.2}"/>`);
    return `<svg class="pr-flame" data-stage="${stage}" viewBox="0 0 64 66" width="${size}" height="${size}" aria-hidden="true" focusable="false">${sparks.join('')}${flameBody}</svg>`;
  }
  // 1 commun, 2 rare, 3 épique, 4 légendaire, 5 unique
  const rare = { age: 1, language: 1, traducteur: 2, entraide: 2, chasseur: 2, createur: 3, newyear: 3, beta: 3, moderator: 3, og: 4, admin: 5 };
  const rarity = (id) => rare[id] || 1;
  const metals = [
    ['#f0d2b6', '#b87f56', '#7a4c2f'],
    ['#ffffff', '#b9c6d8', '#7485a0'],
    ['#fff3c0', '#e9b640', '#9a6a12'],
    ['#ffd9fb', '#9d7bff', '#3a55c9'],
    ['#c8fff0', '#35d0a0', '#0c6b6a'],
  ];
  let drawn = 0;
  return {
    rarity,
    flag: (code, size = 22) => svg(40, flags[code] || rect(0, 0, 40, 40, '#4c74e8'), size, 'pr-flag'),
    hasFlag: (code) => Object.hasOwn(flags, code),
    badge(b, size = 22) {
      if (b.id === 'language') return this.flag(b.code, size);
      const [color, body] = badges[b.id] || badges.age;
      // Médaille : anneau de métal selon la rareté, émail coloré, puis le dessin. Le reflet reste au fond.
      const [light, mid, dark] = metals[rarity(b.id) - 1],
        id = 'm' + ++drawn;
      const notch = rarity(b.id) > 2 ? Array.from({ length: 12 }, (_, i) => `<circle cx="20" cy="1.700" r="1.500" fill="${light}" transform="rotate(${i * 30} 20 20)"/>`).join('') : '';
      return svg(40, `<g><defs><linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset=".55" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient>
        <radialGradient id="${id}b" cx=".35" cy=".25" r=".9"><stop stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient></defs>
        <circle cx="20" cy="20" r="20" fill="url(#${id}a)"/>${notch}<circle cx="20" cy="20" r="16.600" fill="${dark}"/><circle cx="20" cy="20" r="16" fill="${color}"/><circle cx="20" cy="20" r="16" fill="url(#${id}b)"/><path d="M8.500 14A13 13 0 0 1 24 7.300" fill="none" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".55"/></g>
        <g transform="translate(4.400 4.400) scale(.78)">${body}</g>`, size, 'pr-coin pr-r' + rarity(b.id));
    },
    feat: (id, size = 32) => svg(32, feats[id] || '', size, 'pr-feat-art'),
    emblem: (tier, size = 24) => svg(48, emblems[tier] || emblems[0], size, 'pr-emblem'),
    flame,
    known: { flags: Object.keys(flags), badges: Object.keys(badges), feats: Object.keys(feats), emblems: emblems.length },
  };
})();
if (typeof module !== 'undefined') module.exports = KumoArt;
