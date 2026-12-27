'use strict';
// Dessine les décors vectoriels des thèmes. Chaque scène est composée ici, forme par
// forme : aucun modèle génératif, aucune photo. Usage : node tools/decors.cjs
const fs = require('node:fs'),
  path = require('node:path');
const out = path.join(__dirname, '../dist/assets/themes');
const W = 1600,
  H = 1000;
// Tirage reproductible, pour que le fichier ne change que si le dessin change.
function dice(seed) {
  let s = seed;
  return (min = 0, max = 1) => {
    s = (s * 48271) % 2147483647;
    return min + (s / 2147483647) * (max - min);
  };
}
const n = (v) => +v.toFixed(1);
const stops = (list) =>
  list
    .map(([at, color, alpha]) => `<stop offset="${at}" stop-color="${color}"${alpha == null ? '' : ` stop-opacity="${alpha}"`}/>`)
    .join('');
const vertical = (id, list) => `<linearGradient id="${id}" x2="0" y2="1">${stops(list)}</linearGradient>`;
const radial = (id, list, more = '') => `<radialGradient id="${id}" ${more}>${stops(list)}</radialGradient>`;
const blur = (id, size) =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${size}"/></filter>`;
// Courbe douce passant par tous les points.
function curve(points, start = 'M') {
  let d = start + n(points[0][0]) + ' ' + n(points[0][1]);
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i],
      b = points[i],
      c = points[i + 1],
      e = points[i + 2] || c;
    d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
  }
  return d;
}
// Nuage à base plate : une suite de bosses posées sur une ligne.
function cloud(x, y, width, height, rnd, puffs = 7) {
  let d = `M${n(x)} ${n(y)}`,
    px = x;
  const step = width / puffs;
  for (let i = 0; i < puffs; i++) {
    const t = (i + 1) / puffs,
      top = y - Math.sin(t * Math.PI) * height * rnd(0.72, 1),
      nx = x + step * (i + 1),
      r = step * rnd(0.56, 0.78);
    d += `A${n(r)} ${n(r)} 0 0 1 ${n(nx)} ${n(i === puffs - 1 ? y : top)}`;
    px = nx;
  }
  return d + `Q${n(px + 8)} ${n(y + 14)} ${n(px - 20)} ${n(y + 14)}H${n(x + 20)}Q${n(x - 8)} ${n(y + 14)} ${n(x)} ${n(y)}Z`;
}
const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>\n`;

function liquid() {
  const r = dice(41);
  const defs =
    vertical('sky', [[0, '#0a63c9'], [0.32, '#2199ec'], [0.7, '#8be2fb'], [1, '#f3fffa']]) +
    vertical('sea', [[0, '#8ff0ee'], [0.12, '#38cfe4'], [0.5, '#0b9ed6'], [1, '#04599f']]) +
    vertical('grass', [[0, '#d4f86a'], [0.35, '#7fd83f'], [1, '#1c8a3c']]) +
    vertical('gloss', [[0, '#fff', 0.75], [1, '#fff', 0]]) +
    vertical('cloud', [[0, '#fff'], [0.7, '#eefcff'], [1, '#b9ecfb', 0.75]]) +
    `<linearGradient id="silk" x2="1" y2=".25">${stops([[0, '#fff', 0], [0.35, '#fff', 0.55], [0.6, '#d9ffef', 0.2], [1, '#fff', 0]])}</linearGradient>` +
    radial('sun', [[0, '#fff', 1], [0.12, '#fffde0', 0.9], [0.4, '#dff8ff', 0.35], [1, '#bdf0ff', 0]]) +
    radial('glass', [[0, '#fff', 0.02], [0.62, '#d9fbff', 0.08], [0.86, '#b6f3ff', 0.34], [0.97, '#fff', 0.85], [1, '#fff', 0.3]]) +
    radial('shine', [[0, '#fff', 0.95], [1, '#fff', 0]]) +
    vertical('inside', [[0, '#7ee8ff', 0.1], [0.5, '#fff', 0.35], [0.52, '#25b7dd', 0.35], [1, '#0a6fc0', 0.5]]) +
    blur('soft', 14) +
    blur('mist', 5);
  let b = `<path fill="url(#sky)" d="M0 0h1600v640H0z"/><circle cx="1180" cy="170" r="430" fill="url(#sun)"/>`;
  // Voiles de lumière.
  b += `<path fill="url(#silk)" d="M-60 470C300 180 700 330 1010 210S1500 -40 1700 60V170C1480 90 1310 210 1020 330S420 330 -60 610Z"/>`;
  b += `<path fill="url(#silk)" opacity=".7" d="M-60 250C250 70 560 190 820 90S1300 -120 1700 -60V-10C1330 -50 1080 60 830 160S300 170 -60 370Z"/>`;
  for (const [x, y, w, h, p] of [[-70, 610, 420, 130, 7], [250, 622, 300, 70, 6], [940, 618, 380, 120, 7], [1260, 606, 420, 170, 8]])
    b += `<path fill="url(#cloud)" d="${cloud(x, y, w, h, r, p)}"/>`;
  b += `<path fill="url(#sea)" d="M0 612h1600v388H0z"/><path fill="#fff" opacity=".55" filter="url(#mist)" d="M0 606h1600v9H0z"/>`;
  // Reflets du lagon : de plus en plus larges vers le bas.
  for (let i = 0; i < 62; i++) {
    const depth = r() ** 1.5,
      y = 622 + depth * 370,
      w = 40 + depth * 260 * r(0.5, 1),
      x = r(-80, 1600),
      h = 2 + depth * 13;
    b += `<path fill="none" stroke="#e6ffff" stroke-linecap="round" stroke-width="${n(1 + depth * 3)}" opacity="${n(0.5 - depth * 0.3)}" d="M${n(x)} ${n(y)}q${n(w / 4)} ${n(-h)} ${n(w / 2)} 0t${n(w / 2)} 0"/>`;
  }
  // Collines vernies de part et d'autre.
  b += `<path fill="url(#grass)" d="M1600 560C1450 540 1290 590 1160 660C1230 690 1420 700 1600 690Z"/><path fill="url(#gloss)" opacity=".7" d="M1600 566C1470 548 1330 588 1225 640C1360 606 1480 600 1600 610Z"/>`;
  b += `<path fill="url(#grass)" d="M-20 1010V800C160 770 360 830 520 1010Z"/><path fill="url(#gloss)" opacity=".62" d="M-20 806C140 782 310 834 440 950C290 862 130 834 -20 858Z"/>`;
  // Îlot et ses deux palmiers.
  b += `<g transform="translate(1010 622)"><path fill="#fff4cf" d="M-120 14Q-70 -8 0 -10T120 14Q0 34 -120 14Z"/><path fill="#5cc54a" d="M-78 -1Q-44 -26 0 -24T82 0Q0 12 -78 -1Z"/>`;
  for (const [x, lean, s] of [[-12, -16, 1], [22, 26, 0.78]]) {
    b += `<g transform="translate(${x} -18) scale(${s})"><path fill="none" stroke="#8b6b43" stroke-width="6" stroke-linecap="round" d="M0 0Q${lean / 4} -50 ${lean} -96"/><g transform="translate(${lean} -98)" fill="#2f9d45">`;
    for (const a of [-172, -148, -108, -70, -30, -6, 14, 166])
      b += `<path transform="rotate(${a})" d="M0 0Q26 -17 62 4Q28 -4 0 0Z"/>`;
    b += '</g></g>';
  }
  b += '</g>';
  // Bulles de verre.
  const bubble = (x, y, s) =>
    `<g transform="translate(${x} ${y}) scale(${n(s / 100)})"><circle r="98" fill="url(#inside)"/><circle r="100" fill="url(#glass)"/><path fill="#fff" opacity=".78" d="M-70 -40C-58 -74 -26 -90 8 -88C-20 -76 -44 -58 -58 -26C-64 -20 -74 -26 -70 -40Z"/><ellipse cx="46" cy="58" rx="26" ry="10" transform="rotate(-38 46 58)" fill="#fff" opacity=".42"/><circle cx="-40" cy="-52" r="9" fill="url(#shine)"/></g>`;
  for (const [x, y, s] of [[405, 470, 168], [660, 330, 62], [205, 300, 46], [600, 690, 84], [745, 545, 30], [120, 600, 74], [300, 760, 38], [520, 180, 24], [1390, 770, 110], [1240, 460, 44], [1500, 330, 66], [860, 820, 52], [980, 420, 20], [1130, 880, 30]])
    b += bubble(x, y, s);
  return svg(defs, b);
}

function darkMatter() {
  const r = dice(907);
  const cx = 560,
    cy = 486,
    R = 148;
  const tint = (t) => ['#ffffff', '#f3e4ff', '#d9b4ff', '#b483ff', '#8a50f0', '#5c2fc0', '#38207e'][Math.min(6, Math.floor(t * 7))];
  const defs =
    radial('deep', [[0, '#2a1250'], [0.45, '#130826'], [1, '#040208']], `gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="1050"`) +
    radial('halo', [[0, '#a666ff', 0.5], [0.45, '#6a2fd0', 0.2], [1, '#3a1680', 0]]) +
    radial('dust', [[0, '#7a3fd8', 0.34], [1, '#1a0838', 0]]) +
    blur('glow', 13) +
    blur('fine', 2.2);
  let b = `<path fill="url(#deep)" d="M0 0h1600v1000H0z"/>`;
  for (const [x, y, rx, ry, a] of [[1240, 250, 520, 190, -18], [1330, 760, 470, 170, 22], [180, 860, 460, 160, -10]])
    b += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${a} ${x} ${y})" fill="url(#dust)"/>`;
  // Toile de matière noire : filaments et nœuds, à peine visibles.
  const nodes = [[930, 140], [1130, 260], [1350, 170], [1520, 330], [1290, 440], [1470, 580], [1210, 690], [1400, 830], [1050, 880], [1560, 910], [980, 560]];
  let web = '';
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [1, 4], [3, 4], [4, 5], [4, 6], [5, 7], [6, 7], [6, 8], [7, 9], [5, 9], [10, 6], [10, 1], [8, 7]]) {
    const [a, c] = [nodes[i], nodes[j]];
    for (let k = 0; k < 3; k++)
      web += `<path d="M${a.join(' ')}Q${n((a[0] + c[0]) / 2 + r(-105, 105))} ${n((a[1] + c[1]) / 2 + r(-105, 105))} ${c.join(' ')}" opacity="${n(r(0.12, 0.4))}"/>`;
  }
  b += `<g fill="none" stroke="#9a6df0" stroke-width="1" opacity=".42">${web}</g><g fill="#d9bfff">${nodes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${n(r(1.6, 3.4))}" opacity=".5"/>`).join('')}</g>`;
  // Étoiles, étirées en arcs près de l'horizon.
  let stars = '';
  for (let i = 0; i < 300; i++) {
    const x = r(0, W),
      y = r(0, H),
      dx = x - cx,
      dy = y - cy,
      d = Math.hypot(dx, dy);
    if (d < R * 1.5) continue;
    const o = n(r(0.25, 0.95));
    if (d < R * 3.1) {
      const span = (0.17 * R) / d,
        a = Math.atan2(dy, dx);
      const p = (t) => n(cx + Math.cos(t) * d) + ' ' + n(cy + Math.sin(t) * d);
      stars += `<path d="M${p(a - span)}A${n(d)} ${n(d)} 0 0 1 ${p(a + span)}" fill="none" stroke="#e4d2ff" stroke-width="${n(r(0.8, 1.7))}" stroke-linecap="round" opacity="${o}"/>`;
    } else stars += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r(0.6, 1.7))}" opacity="${o}"/>`;
  }
  b += `<g fill="#f2e8ff">${stars}</g>`;
  b += `<circle cx="${cx}" cy="${cy}" r="520" fill="url(#halo)"/><g transform="rotate(-13 ${cx} ${cy})">`;
  // Lumière du disque déviée au-dessus et au-dessous de l'ombre.
  const arcs = [];
  for (let i = 0; i < 58; i++) {
    const t = i / 57,
      rad = R * (1.09 + t * 0.92),
      ry = rad * (1 - t * 0.12),
      dash = `${n(r(60, 380))} ${n(r(2, 34))} ${n(r(30, 240))} ${n(r(4, 60))}`;
    arcs.push(
      `<path d="M${n(cx - rad)} ${cy}A${n(rad)} ${n(ry)} 0 0 1 ${n(cx + rad)} ${cy}" stroke="${tint(t * 0.95)}" stroke-width="${n(3.4 - t * 1.6)}" opacity="${n(0.95 - t * 0.72)}" stroke-dasharray="${dash}" stroke-dashoffset="${n(r(0, 300))}"/>`,
    );
    if (i < 26)
      arcs.push(
        `<path d="M${n(cx - rad)} ${cy}A${n(rad)} ${n(rad * 0.94)} 0 0 0 ${n(cx + rad)} ${cy}" stroke="${tint(0.12 + t * 1.5)}" stroke-width="${n(2.6 - t * 2)}" opacity="${n(0.72 - t * 1.2)}" stroke-dasharray="${dash}"/>`,
      );
  }
  const lens = `<g fill="none">${arcs.join('')}</g>`;
  b += `<g filter="url(#glow)" opacity=".85">${lens}</g>${lens}`;
  // Disque : moitié arrière, ombre, puis moitié avant.
  const half = (sweep) => {
    let s = '';
    for (let i = 0; i < 74; i++) {
      const t = i / 73,
        a = R * (1.2 + t * 3.15),
        h = a * 0.105 + 3;
      s += `<path d="M${n(cx - a)} ${cy}A${n(a)} ${n(h)} 0 0 ${sweep} ${n(cx + a)} ${cy}" stroke="${tint(0.04 + t * 0.92)}" stroke-width="${n(3 - t * 1.4)}" opacity="${n(Math.max(0.1, 0.98 - t * 0.86))}" stroke-dasharray="${n(r(90, 640))} ${n(r(2, 40))} ${n(r(40, 320))} ${n(r(5, 90))}" stroke-dashoffset="${n(r(0, 500))}"/>`;
    }
    return `<g fill="none">${s}</g>`;
  };
  b += half(1);
  b += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#020104"/><circle cx="${cx}" cy="${cy}" r="${R + 2}" fill="none" stroke="#fff" stroke-width="2.6" opacity=".95"/><circle cx="${cx}" cy="${cy}" r="${R + 3}" fill="none" stroke="#c79bff" stroke-width="9" opacity=".6" filter="url(#fine)"/>`;
  const front = half(0);
  b += `<g filter="url(#glow)" opacity=".7">${front}</g>${front}</g>`;
  return svg(defs, b);
}

function light() {
  const r = dice(77);
  // Une crête est une somme d'ondes : large au loin, plus nerveuse au premier plan.
  const ridge = (base, amp, rough, phase) => {
    const pts = [];
    for (let x = -40; x <= 1640; x += 40)
      pts.push([
        x,
        base -
          amp * (0.55 + 0.45 * Math.sin(x / 310 + phase)) * (0.6 + 0.4 * Math.cos(x / 690 + phase * 2.3)) -
          rough * Math.abs(Math.sin(x / 74 + phase * 5)) -
          r(0, rough * 0.55),
      ]);
    return pts;
  };
  const sharp = (pts) => 'M' + pts.map(([x, y]) => n(x) + ' ' + n(y)).join('L') + 'V1000H-40Z';
  const layers = [
    [600, 230, 44, 0.9, '#cbd8e8', '#e6edf5'],
    [672, 190, 34, 2.6, '#b2c3d8', '#dde7f1'],
    [742, 150, 24, 4.4, '#93a9c4', '#cfdbe9'],
    [826, 120, 14, 1.7, '#7088a7', '#b5c5d9'],
  ];
  const defs =
    vertical('sky', [[0, '#cfdff1'], [0.42, '#e8f0f8'], [0.72, '#fdf5ec'], [1, '#fff']]) +
    radial('sun', [[0, '#fff', 1], [0.28, '#fff6e6', 0.95], [0.32, '#ffeed6', 0.55], [1, '#ffeed6', 0]]) +
    vertical('fog', [[0, '#fff', 0], [0.5, '#fff', 0.86], [1, '#fff', 0]]) +
    layers.map((l, i) => vertical('m' + i, [[0, l[4]], [0.55, l[5]]])).join('') +
    vertical('wood', [[0, '#46607f'], [1, '#8ba1ba']]) +
    blur('haze', 20);
  let b = `<path fill="url(#sky)" d="M0 0h1600v1000H0z"/><circle cx="430" cy="318" r="270" fill="url(#sun)"/>`;
  // Longs nuages effilés.
  for (const [x, y, w, o] of [[120, 210, 520, 0.8], [900, 150, 620, 0.7], [560, 300, 380, 0.55], [1150, 330, 420, 0.6], [250, 392, 330, 0.75]])
    b += `<path fill="#fff" opacity="${o}" d="M${x} ${y}q${w * 0.18} -17 ${w * 0.36} -9q${w * 0.1} -17 ${w * 0.26} -5q${w * 0.2} -4 ${w * 0.38} 14q${-w * 0.5} 13 ${-w} 0Z"/>`;
  layers.forEach(([base, amp, rough, phase], i) => {
    b += `<path fill="url(#m${i})" d="${sharp(ridge(base, amp, rough, phase))}"/>`;
    b += `<ellipse cx="${[1050, 420, 1180, 640][i]}" cy="${base + 34}" rx="980" ry="58" fill="#fff" opacity="${0.72 - i * 0.07}" filter="url(#haze)"/>`;
  });
  // Forêt du premier plan, sapin par sapin.
  const pine = (x, y, h) => {
    const w = h * 0.36;
    let d = `M${n(x)} ${n(y - h)}`;
    const right = [],
      left = [];
    for (let i = 1; i <= 5; i++) {
      const t = i / 5,
        yy = y - h + h * 0.94 * t,
        ww = (w / 2) * (0.24 + 0.76 * t);
      right.push([x + ww, yy], [x + ww * 0.5, yy - h * 0.012]);
      left.unshift([x - ww * 0.5, yy - h * 0.012], [x - ww, yy]);
    }
    right.pop();
    left.shift();
    for (const [px, py] of right) d += `L${n(px)} ${n(py)}`;
    d += `L${n(x + 3)} ${n(y - h * 0.05)}V${n(y + 30)}H${n(x - 3)}V${n(y - h * 0.05)}`;
    for (const [px, py] of left) d += `L${n(px)} ${n(py)}`;
    return d + 'Z';
  };
  let wood = '';
  for (let x = -20; x < 1630; x += r(15, 34)) {
    const dip = Math.sin(x / 260 + 0.6);
    wood += pine(x, 960 - dip * 34, r(70, 168) * (0.72 + 0.28 * Math.abs(dip)));
  }
  b += `<path fill="url(#wood)" d="${wood}"/><path fill="#8ba1ba" d="M0 935Q400 890 800 945T1600 925V1000H0Z"/><ellipse cx="800" cy="985" rx="1100" ry="62" fill="#fff" opacity=".7" filter="url(#haze)"/>`;
  b += `<g fill="none" stroke="#5d728c" stroke-width="3" stroke-linecap="round">${[[610, 246, 1], [652, 222, 0.76], [690, 252, 0.62]].map(([x, y, s]) => `<path d="M${x} ${y}q${-10 * s} ${-13 * s} ${-23 * s} ${-9 * s}M${x} ${y}q${10 * s} ${-13 * s} ${23 * s} ${-9 * s}"/>`).join('')}</g>`;
  return svg(defs, b);
}

function neko() {
  const r = dice(2207);
  const moon = [468, 372, 196];
  const defs =
    vertical('sky', [[0, '#1b1430'], [0.38, '#43285a'], [0.68, '#8c4f7c'], [0.88, '#d98a9f'], [1, '#f3b9ab']]) +
    radial('moon', [[0, '#fffaf0'], [0.75, '#ffe9dc'], [1, '#ffd3cf']]) +
    radial('halo', [[0, '#ffe2dc', 0.62], [0.42, '#f3a8bd', 0.25], [1, '#d98ab0', 0]]) +
    vertical('far', [[0, '#6f4170'], [1, '#a8637f']]) +
    vertical('near', [[0, '#341f42'], [1, '#26172f']]) +
    `<linearGradient id="wood" x2="1" y2=".4">${stops([[0, '#20132a'], [1, '#4b2c46']])}</linearGradient>` +
    vertical('fur', [[0, '#2c1b3a'], [1, '#150c1e']]) +
    radial('petal', [[0, '#fff1f4'], [0.6, '#fbc3d5'], [1, '#ef94b6']]) +
    blur('soft', 9) +
    `<symbol id="flower" viewBox="-20 -20 40 40" overflow="visible">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" fill="url(#petal)" d="M0 -1C-10 -6 -9 -17 -2.6 -18.5L0 -15.6L2.6 -18.5C9 -17 10 -6 0 -1Z"/>`).join('')}<circle r="2.8" fill="#d95f8d"/>${[36, 108, 180, 252, 324].map((a) => `<path transform="rotate(${a})" stroke="#e27aa0" stroke-width=".9" d="M0 0V-7"/>`).join('')}</symbol>`;
  let b = `<path fill="url(#sky)" d="M0 0h1600v1000H0z"/>`;
  let stars = '';
  for (let i = 0; i < 110; i++) stars += `<circle cx="${n(r(0, W))}" cy="${n(r(0, 430))}" r="${n(r(0.7, 2))}" opacity="${n(r(0.3, 0.9))}"/>`;
  b += `<g fill="#ffeef2">${stars}</g>`;
  const [mx, my, mr] = moon;
  b += `<circle cx="${mx}" cy="${my}" r="${mr * 2.5}" fill="url(#halo)"/><circle cx="${mx}" cy="${my}" r="${mr}" fill="url(#moon)"/><g fill="#f4c5c6" opacity=".5"><circle cx="${mx - 78}" cy="${my - 66}" r="29"/><circle cx="${mx + 92}" cy="${my - 92}" r="17"/><circle cx="${mx - 120}" cy="${my + 34}" r="15"/><circle cx="${mx + 118}" cy="${my + 22}" r="24"/></g>`;
  // Bandes de nuages devant la lune.
  for (const [x, y, w, o] of [[70, 486, 420, 0.32], [520, 300, 360, 0.24], [980, 420, 560, 0.2], [1180, 250, 380, 0.16]])
    b += `<path fill="#ffd9dc" opacity="${o}" d="M${x} ${y}q${w * 0.16} -20 ${w * 0.34} -9q${w * 0.12} -19 ${w * 0.3} -4q${w * 0.18} -5 ${w * 0.36} 13q${-w * 0.5} 15 ${-w} 0Z"/>`;
  // Collines, puis toits du village et fenêtres allumées.
  b += `<path fill="url(#far)" d="M0 770Q190 650 400 728T820 700T1210 716T1600 660V1000H0Z"/>`;
  let roofs = '',
    lamps = '';
  for (let x = -30; x < 1620; ) {
    const w = r(84, 168),
      y = 838 - r(0, 62),
      h = r(26, 44);
    roofs += `M${n(x - 12)} ${n(y)}Q${n(x + w * 0.2)} ${n(y - h * 0.36)} ${n(x + w * 0.3)} ${n(y - h)}H${n(x + w * 0.7)}Q${n(x + w * 0.8)} ${n(y - h * 0.36)} ${n(x + w + 12)} ${n(y)}L${n(x + w - 3)} ${n(y + 5)}V1000H${n(x + 3)}V${n(y + 5)}Z`;
    for (let k = 0; k < 2; k++)
      if (r() > 0.42) lamps += `<path d="M${n(x + w * (0.24 + k * 0.34))} ${n(y + 22)}h${n(w * 0.17)}v17h${n(-w * 0.17)}z" opacity="${n(r(0.55, 1))}"/>`;
    x += w + r(-8, 18);
  }
  b += `<path fill="#4d2c53" d="M0 872H1600V1000H0Z"/><path fill="url(#near)" d="${roofs}"/><g fill="#ffd08f">${lamps}</g>`;
  // Branche maîtresse, effilée, et ses rameaux.
  const limb = (pts, w0, w1) => {
    const up = [],
      down = [];
    pts.forEach(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)],
        [bx, by] = pts[Math.min(pts.length - 1, i + 1)],
        l = Math.hypot(bx - ax, by - ay) || 1,
        w = w0 + ((w1 - w0) * i) / (pts.length - 1);
      up.push([x - ((by - ay) / l) * w, y + ((bx - ax) / l) * w]);
      down.unshift([x + ((by - ay) / l) * w, y - ((bx - ax) / l) * w]);
    });
    return curve(up) + curve(down, 'L') + 'Z';
  };
  const main = [[-40, 640], [130, 622], [300, 640], [470, 632], [640, 606], [800, 566], [930, 512], [1040, 440]];
  const twigs = [
    [[200, 630], [270, 560], [300, 470], [290, 400]],
    [[90, 626], [70, 520], [110, 420], [90, 330]],
    [[700, 594], [790, 640], [890, 660], [980, 650]],
    [[850, 548], [890, 460], [900, 380], [950, 310]],
    [[560, 618], [640, 690], [660, 750]],
    [[-20, 180], [120, 150], [230, 178], [330, 150]],
    [[120, 150], [180, 90], [270, 60]],
    [[1640, 90], [1500, 130], [1390, 120], [1290, 170]],
    [[1500, 130], [1450, 210], [1400, 260]],
  ];
  b += `<path fill="url(#wood)" d="${limb(main, 21, 4)}"/>` + twigs.map((t) => `<path fill="url(#wood)" d="${limb(t, 7, 1.6)}"/>`).join('');
  b += `<path fill="none" stroke="#a8688a" stroke-width="2" opacity=".5" d="${curve(main.map(([x, y], i) => [x, y - 17 + i * 1.9]))}"/>`;
  // Le chat regarde la lune, de dos, queue enroulée sous la branche.
  b += `<g transform="translate(470 616)"><path fill="none" stroke="url(#fur)" stroke-width="19" stroke-linecap="round" d="M44 -10C96 6 104 66 70 98C46 120 16 104 26 82"/>
    <path fill="url(#fur)" d="M-62 8C-78 -50 -60 -104 -30 -128C-46 -142 -52 -166 -48 -190C-50 -206 -52 -226 -47 -240C-34 -234 -24 -224 -17 -215Q0 -220 17 -215C24 -224 34 -234 47 -240C52 -226 50 -206 48 -190C52 -166 46 -142 30 -128C60 -104 78 -50 62 8Q0 22 -62 8Z"/>
    <path fill="none" stroke="#f7b7c7" stroke-width="3" stroke-linecap="round" opacity=".75" d="M-61 -18C-66 -62 -52 -102 -30 -122M-49 -160C-52 -176 -50 -186 -48 -194C-49 -208 -49 -222 -46 -232"/>
    <path fill="none" stroke="#ef8fae" stroke-width="6" stroke-linecap="round" d="M-31 -130Q0 -116 31 -130"/><circle cx="0" cy="-119" r="6" fill="#ffd98c"/></g>`;
  // Fleurs en bouquets le long des rameaux.
  const along = (pts, t) => {
    const f = t * (pts.length - 1),
      i = Math.min(pts.length - 2, Math.floor(f)),
      u = f - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u];
  };
  let back = '',
    front = '';
  for (const t of [...twigs, main.slice(4), main.slice(0, 3)]) {
    const count = 13;
    for (let i = 0; i < count; i++) {
      const at = r(0.18, 1),
        [x, y] = along(t, at),
        spread = 24 + 14 * at,
        s = r(17, 36);
      const f = `<use href="#flower" width="${n(s)}" height="${n(s)}" x="${n(x + r(-spread, spread) - s / 2)}" y="${n(y + r(-spread, spread) - s / 2)}" `;
      if (i % 3) front += f + `opacity="${n(r(0.86, 1))}"/>`;
      else back += f + 'opacity=".5"/>';
    }
  }
  b += back + front;
  for (let i = 0; i < 40; i++) {
    const x = n(r(0, W)),
      y = n(r(180, 960)),
      s = n(r(0.5, 1.15));
    b += `<path fill="#fbc3d5" opacity="${n(r(0.45, 0.95))}" transform="translate(${x} ${y}) rotate(${n(r(0, 360))}) scale(${s})" d="M0 -9C8 -6 8 6 0 10C-8 6 -8 -6 0 -9Z"/>`;
  }
  return svg(defs, b);
}

for (const [name, draw] of Object.entries({ liquid, 'dark-matter': darkMatter, light, neko }))
  fs.writeFileSync(path.join(out, name + '-decor.svg'), draw());
