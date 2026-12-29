'use strict';
// Chat compagnon et petit nuage, dessinés pixel par pixel pour Kumo. Chaque mouvement tient en deux
// ou trois images ; special.js décide laquelle montrer, special.css alterne les deux du repos.
const KumoPixels = (() => {
  // Une grille creuse : seules les cases peintes existent, les accessoires peuvent en sortir.
  class Grid {
    constructor() {
      this.c = new Map();
    }
    put(x, y, k) {
      this.c.set(x + ',' + y, k);
    }
    get(x, y) {
      return this.c.get(x + ',' + y);
    }
    stamp(rows, x, y) {
      rows.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && this.put(x + i, y + j, k)));
      return this;
    }
    oval(cx, cy, rx, ry, k) {
      for (let y = Math.floor(cy - ry); y <= cy + ry + 1; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx + 1; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 0.96) this.put(x, y, k);
      return this;
    }
    line(points, w, k) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [c, d] = points[i],
          n = Math.max(1, Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b)) * 2));
        for (let s = 0; s <= n; s++) {
          const x = Math.round(a + ((c - a) * s) / n),
            y = Math.round(b + ((d - b) * s) / n);
          for (let v = 0; v < w; v++) for (let u = 0; u < w; u++) this.put(x + u, y + v, k);
        }
      }
      return this;
    }
    each(fn) {
      for (const [at, k] of [...this.c]) {
        const [x, y] = at.split(',').map(Number),
          to = fn(x, y, k);
        if (to) this.put(x, y, to);
      }
      return this;
    }
    outline(k) {
      const old = [...this.c.keys()].map((at) => at.split(',').map(Number));
      for (const [x, y] of old) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.get(x + u, y + v)) this.put(x + u, y + v, k);
      return this;
    }
    over(g) {
      for (const [at, k] of g.c) this.c.set(at, k);
      return this;
    }
    // Un tracé par couleur, une bande par suite de cases.
    svg(colors) {
      const rows = new Map(),
        paths = new Map();
      for (const [at, k] of this.c) {
        const [x, y] = at.split(',').map(Number);
        if (!rows.has(y)) rows.set(y, []);
        rows.get(y).push([x, k]);
      }
      for (const [y, cells] of rows) {
        cells.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < cells.length; ) {
          const [x, k] = cells[i];
          let n = 1;
          while (i + n < cells.length && cells[i + n][0] === x + n && cells[i + n][1] === k) n++;
          const ink = colors[k] || '#f0f';
          paths.set(ink, (paths.get(ink) || '') + `M${x} ${y}h${n}v1h-${n}z`);
          i += n;
        }
      }
      return [...paths].map(([ink, d]) => `<path fill="${ink}" d="${d}"/>`).join('');
    }
  }

  // ---- Accessoires, communs au chat et au nuage. Majuscules et chiffres : couleurs fixes.
  const extras = {
    R: '#e85d75', Q: '#b23b56', W: '#ffffff', Y: '#ffd55e', P: '#ff9ec4', V: '#b79dff', G: '#4e9d63',
    A: '#ff7a59', B: '#c74c30', C: '#ffd7a8', U: '#5f8dff', T: '#355bb8', D: '#352f5c', F: '#7d6bff', H: '#a99cff',
    N: '#4c47b5', M: '#2a2570', S: '#fff3b8', 1: '#6fe3c8', 2: '#8fb0ff', 3: '#e08bff', 4: '#5a3a9a', L: '#ffe9a3', J: '#d3a243',
    K: '#1c1a2b', 5: '#ffc53d', 6: '#96600a', 7: '#cbd6ea', 8: '#6b7694', 9: '#8a5a2b', I: '#bfe6ff', O: '#f07f96', E: '#8c2f48',
  };
  const hats = {
    bonnet: ['....W....', '..RRRRR..', '.RRRRRRR.', '.WWWWWWW.'],
    fleurs: ['.P..V..P.', 'PYPVYVPYP', '.G.GVG.G.'],
    couronne: ['1..2..3', '11.2.33', '1122233', '4444444'],
    lune: ['..LL..', '.LL..W', '.LL...', '..LLL.'],
    sorcier: ['.....N...', '....NN...', '...NSNN..', '..NNNNN..', '..FFFFF..', 'NNNNNNNNN'],
    toque: ['.WW.WW.', 'WWWWWWW', 'WWWWWWW', '.WW7WW.', '.77777.'],
    canard: ['...YY..', '..YKYAA', 'Y.YYY..', 'YYYY5..', '.555...'],
    champi: ['..RRRR..', '.RWRRWR.', 'RRRWRRRR', 'RWRRRRWR', '..CCCC..'],
    chantier: ['..555..', '.55Y55.', '.55Y55.', '6666666'],
  };
  function topped(g, wear, cx, base, f) {
    const hat = hats[wear];
    if (hat) g.stamp(hat, cx - (hat[0].length >> 1), base - hat.length + 1 - (wear === 'lune' ? 2 + f : 0));
  }

  // ---- Le chat. 28 × 24, le sol passe sous la ligne 23. Trois vues : côté (vers la droite), face et dos.
  // On ne dessine que le pelage ; un contour d'une case fait le tour de l'ensemble.
  const heads = {
    cote: ['b....b...', 'bb..bpb..', 'bbbbbbb..', 'bbbbbbbb.', 'bbbbbebb.', 'bbbbbkbbl', 'bbbbbblln', '.bbbbbll.'],
    face: ['b.......b', 'pb.....bp', 'bbbbbbbbb', 'bbbbbbbbb', 'bekbbbkeb', 'bekbbbkeb', 'bbblnlbbb', '.bblllbb.'],
    dos: ['b.......b', 'bb.....bb', 'bbbbbbbbb', 'bbbbbbbbb', 'bbbbbbbbb', 'bbbbbbbbb', 'bbbbbbbbb', '.bbbbbbb.'],
  };
  // Marques de la tête, posées seulement sur le pelage.
  const markings = {
    tigre: { cote: ['', '', '.d.d', '.d.d', '', 'd', ''], face: ['', '', '...d.d', '...d.d', '', '', 'd.......d'], dos: ['', '', '..d.d.d', '..d.d.d', '', '.d.....d'] },
    taches: { cote: ['1', '11', '111', '11...22', '.....2'], face: ['1.......2', '11.....22', '111...222', '11.....22'], dos: ['2.......1', '22.....11', '222..1111', '22....111', '......11'] },
    masque: { cote: ['d....d', 'dd..d.d', '', '....ddd', '....d.dd', '...dd.dd', '....dd'], face: ['d.......d', '.d.....d', '', '..d...d', '...ddd', '...ddd', '..d...d', '..d...d'], dos: ['d.......d', 'dd.....dd'] },
    nuages: { cote: ['', '', '.ww', 'wwww'], face: ['', '', '...www', '..wwwww'], dos: ['', '', '...www', '..wwwww'] },
  };
  function head(c, g, side, x, y, mood) {
    const h = new Grid().stamp(heads[side], x, y);
    (markings[c.mark]?.[side] || []).forEach((row, j) => [...row].forEach((k, i) => k !== '.' && h.get(x + i, y + j) === 'b' && h.put(x + i, y + j, k)));
    if (side === 'face' && mood) {
      // Yeux clos : un trait ; contents : un accent circonflexe.
      const lid = mood === 'joie' ? ['.oo.', 'o..o'] : ['....', '.oo.'];
      const skin = c.mark === 'masque' ? 'b' : h.get(x, y + 5);
      for (const dx of [1, 6]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) h.put(x + dx + i, y + 4 + j, skin);
      if (mood === 'joie') for (const dx of [0, 5]) h.put(x + dx + 1, y + 4, 'o'), h.put(x + dx + 2, y + 4, 'o'), h.put(x + dx + (dx ? 3 : 0), y + 5, 'o');
      else for (const dx of [1, 6]) for (let i = 0; i < 2; i++) h.put(x + dx + i, y + 5, lid[1][1 + i]);
      if (mood === 'baille') h.stamp(['.n.', 'EEE', 'EOE'], x + 3, y + 5);
      if (mood === 'langue') h.stamp(['n', 'O'], x + 4, y + 6);
    }
    g.over(h.outline('o'));
  }
  // Robe du corps, dans son cadre.
  function robe(c, g, x0, y0, x1, y1) {
    const u = (x) => (x - x0) / (x1 - x0),
      v = (y) => (y - y0) / (y1 - y0);
    return g.each((x, y, k) => {
      if (k !== 'b') return '';
      if (c.mark === 'tigre') return (x - x0) % 3 === 1 && v(y) < 0.45 ? 'd' : '';
      if (c.mark === 'taches') return u(x) < 0.42 && v(y) < 0.6 ? '1' : u(x) > 0.6 && v(y) < 0.45 ? '2' : '';
      if (c.mark === 'nuages') return v(y) < 0.4 && u(x) > 0.25 && u(x) < 0.6 ? 'w' : '';
      return '';
    });
  }
  const cape = (g, wear, test = () => true) => {
    if (wear === 'cape') g.each((x, y, k) => (k !== 'o' && test(x, y) ? ((x * 3 + y * 5) % 11 === 0 ? 'S' : 'N') : ''));
    return g;
  };
  function dressed(g, wear, side, x, y, f) {
    const front = side !== 'cote',
      cx = front ? x + 4 : x + 3;
    if (wear === 'echarpe') front ? g.stamp(['.AAAAAAA.', side === 'face' ? '.....AA..' : '.........', side === 'face' ? '.....CC..' : '.........'], x, y + 8) : g.stamp(['.AAAAAA', '.AA....', '.CC....'], x, y + 8);
    if (wear === 'noeud' && side !== 'dos') g.stamp(['UU.UU', 'UUYUU', 'U...U'], front ? x + 2 : x + 3, y + 8);
    if (wear === 'lunettes' && side === 'face') g.stamp(['DDDD.DDDD', 'D..DDD..D', 'D..D.D..D', 'DDDD.DDDD'], x, y + 3);
    if (wear === 'lunettes' && side === 'cote') g.stamp(['DDDDDDD', '....D.D', '....D.D', '....DDD'], x, y + 3);
    if (wear === 'casque') front ? g.stamp(['..DDDDDDD..', '.D.......D.', 'DD.......DD', 'FF.......FF', 'FF.......FF', 'DD.......DD'], x - 1, y + 1) : g.stamp(['..DD...', '..DD...', '.DFFD..', '.DFFD..', '..DD...'], x, y + 1);
    topped(g, wear, cx, y + 2, f);
  }
  function cat(c, wear, view, f) {
    const g = new Grid(),
      dark = c.mark === 'masque',
      far = 'f',
      paw = dark ? 'd' : 'b',
      end = dark ? 'd' : c.mark === 'taches' ? '1' : 'b';
    let side = 'face', hx = 10, hy = 5, mood = '';
    const at = /^(cote|face|dos|course)(\d)$/.exec(view);
    const leg = (x, dx, lift, ink) => g.line([[x, 17], [x + Math.round(dx / 2), 19], [x + dx, 22 - lift]], 2, ink);
    if (at && (at[1] === 'cote' || at[1] === 'course')) {
      // Foulée en trois images : debout, écart, croisement (1 et 3), comme une planche de jeu.
      const i = Number(at[2]),
        run = at[1] === 'course',
        wide = i === 1,
        cross = i === 3,
        dy = run && wide ? -1 : wide || cross ? -1 : 0;
      side = 'cote';
      [hx, hy] = [17, 6 + dy + (run ? 1 : 0)];
      g.line(run ? [[6, 13 + dy], [3, 11 + dy], [0, 11 + dy - (wide ? 1 : -1)]] : [[6, 13 + dy], [4, 11 + dy], [3, 7 + dy], [wide ? 5 : cross ? 2 : 4, 4 + dy]], 1, end);
      const reach = run ? 4 : 2;
      // Les pattes hautes d'une case : le trait en fait déjà deux.
      const step = (x, dx, up, ink) => leg(x, dx, 1 + up, ink);
      if (wide) step(9, -reach + 1, 0, far), step(15, reach, run ? 2 : 0, far);
      else if (cross) step(9, run ? 4 : 2, run ? 0 : 1, far), step(15, run ? -3 : -1, 1, far);
      else step(9, 1, 0, far), step(15, 0, 0, far);
      const b = new Grid().oval(12.5, 14.5 + dy, 7, 3.4, 'b').oval(17.5, 13 + dy, 2.5, 3, 'b');
      robe(c, b, 5, 11 + dy, 20, 18 + dy);
      g.over(cape(b, wear, (x, y) => y < 17 + dy));
      if (wide) step(7, -reach, 0, paw), step(17, reach + 1, run ? 3 : 0, paw);
      else if (cross) step(7, run ? 3 : 1, 0, paw), step(17, run ? -4 : -2, 0, paw);
      else step(7, 0, 0, paw), step(17, 0, 0, paw);
      g.outline('o');
    } else if (at) {
      const i = Number(at[2]),
        back = at[1] === 'dos',
        sway = [0, 1, 0, -1][i],
        dy = i % 2 ? -1 : 0;
      side = back ? 'dos' : 'face';
      [hx, hy] = [10, (back ? 6 : 6) + dy];
      if (!back) g.line([[14, 10], [14 + sway, 5], [15 + sway * 2, 1]], 1, end);
      const legs = (x, up, ink) => g.line([[x, 17], [x, 21 - up]], 2, ink);
      legs(10, 1, far), legs(17, 1, far);
      const b = new Grid().oval(14, 15, 3.6, 4.2, 'b');
      robe(c, b, 10, 11, 18, 20);
      g.over(cape(b, wear, () => back));
      if (!back) for (const [x, y] of [[13, 15], [14, 15], [15, 15], [14, 16]]) g.put(x, y, 'l');
      legs(11, i === 1 ? 2 : 0, paw), legs(15, i === 3 ? 2 : 0, paw);
      g.outline('o');
      for (const y of [19, 20, 21]) g.put(14, y, 'o');
      if (back) {
        head(c, g, side, hx, hy, '');
        dressed(g, wear, side, hx, hy, f);
        g.over(new Grid().line([[14, 18], [14, 15], [14 + sway, 12], [15 + sway * 2, 10]], 1, end).outline('o'));
        return { g, hx, hy, side, mood };
      }
    } else if (view === 'peur') {
      side = 'cote';
      [hx, hy] = [17, 9 - f];
      g.line([[6, 13], [4, 8], [4, 2]], 2, end);
      leg(9, 0, 1, far), leg(15, 1, 1, far);
      const b = new Grid().oval(12.5, 13, 7, 4, 'b').oval(12, 11, 4.5, 3.4, 'b');
      robe(c, b, 5, 8, 20, 17);
      g.over(cape(b, wear, (x, y) => y < 15));
      leg(7, 0, 1, paw), leg(17, 0, 1, paw);
      g.outline('o');
      for (const [x, y] of [[9, 6], [12, 5], [15, 6], [2, 5], [7, 3], [2, 9]]) g.put(x, y, 'o');
    } else if (view === 'dort' || view === 'ronronne') {
      const b = new Grid().oval(11.5, 18.5 - f * 0.3, 9, 4.4 + f * 0.6, 'b');
      for (let x = 0; x < 28; x++) for (const y of [23, 24]) b.c.delete(x + ',' + y);
      robe(c, b, 3, 14, 20, 23);
      g.over(cape(b, wear, (x) => x < 14)).outline('o');
      [hx, hy] = [15, 14 + (view === 'dort' ? 1 - f : 0)];
      if (view === 'ronronne') hx += f;
      mood = view === 'dort' ? 'clos' : 'joie';
    } else {
      // Assis de face, la queue posée sur le côté.
      g.line(f ? [[17, 22], [21, 22], [23, 20], [24, 18]] : [[17, 22], [21, 22], [23, 20], [22, 17]], 1, end);
      const b = new Grid().oval(14, 15, 3.6, 4, 'b').oval(14, 19.5, 4.6, 3.6, 'b');
      for (let x = 8; x < 21; x++) for (const y of [23, 24]) b.c.delete(x + ',' + y);
      robe(c, b, 9, 11, 19, 23);
      cape(b, wear, (x) => x < 12 || x > 16);
      for (const [x, y] of [[13, 14], [14, 14], [15, 14], [13, 15], [14, 15], [15, 15], [14, 16]]) b.put(x, y, 'l');
      if (dark) for (const x of [12, 13, 15, 16]) b.put(x, 22, 'd'), b.put(x, 21, 'd');
      g.over(b).outline('o');
      for (const y of [19, 20, 21, 22]) g.put(14, y, 'o');
      if (view === 'content') hy -= f;
      if (view === 'ronron') hx += f;
      if (view === 'leche') hy += f;
      mood = { leche: 'langue', baille: f ? 'baille' : 'clos', content: 'joie', ronron: 'joie' }[view] || '';
    }
    head(c, g, side, hx, hy, mood);
    // De profil, la nuque se fond dans le dos.
    if (side === 'cote') for (const y of [5, 6, 7]) if (g.get(hx - 2, hy + y) && g.get(hx - 2, hy + y) !== 'o') g.put(hx - 1, hy + y, g.get(hx - 2, hy + y));
    dressed(g, wear, side, hx, hy, f);
    if (view === 'leche') g.over(new Grid().line([[17, 17], [17, 13 + f]], 2, paw).outline('o'));
    if (view === 'joue') g.over(new Grid().line(f ? [[17, 15], [20, 15], [22, 17]] : [[17, 15], [20, 12], [21, 9]], 2, paw).outline('o'));
    return { g, hx, hy, side, mood };
  }
  const zed = ['zzz', '..z', '.z.', 'zzz'];
  const night = (x, y) =>
    `<g class="px-zzz">${[[x, y], [x + 3, y - 6], [x, y - 12]].map(([a, b]) => `<g>${new Grid().stamp(zed, a, b).svg({ z: 'var(--ks-trait)' })}</g>`).join('')}</g>`;

  const cache = new Map();
  // Les deux images d'une posture, plus le clignement et les z. `fixe` : la première seule.
  function kept(key, make) {
    if (!cache.has(key)) {
      if (cache.size > 240) cache.delete(cache.keys().next().value);
      cache.set(key, make());
    }
    return cache.get(key);
  }
  const single = /^(cote|course|face|dos)[1-3]/;
  function catFrames(c, id, wear, view, fixe) {
    return kept(['c', id, wear, view, fixe].join('|'), () => {
      const ink = { ...extras, o: c.line, b: c.base, d: c.dark, f: c.far, l: c.light, e: c.eye, k: '#1c1a2b', w: '#ffffff', p: '#f2a0b0', n: '#e58a98', 1: c.b || c.dark, 2: c.a || c.dark };
      // Les accessoires aurore gardent leurs couleurs même sur le chat à trois couleurs.
      const colors = wear === 'couronne' && !c.a ? { ...ink, 1: extras[1], 2: extras[2] } : ink;
      const a = cat(c, wear, view, 0);
      let out = `<g class="px-a">${a.g.svg(colors)}</g>`;
      if (fixe || single.test(view)) return out;
      out += `<g class="px-b">${cat(c, wear, view, 1).g.svg(colors)}</g>`;
      if (!a.mood && view === 'assis') {
        const lid = new Grid();
        for (const dx of [1, 6]) lid.stamp(['bb', 'oo'], a.hx + dx, a.hy + 4);
        out += `<g class="px-cil">${lid.svg(colors)}</g>`;
      }
      if (view === 'dort') out += night(25, 9);
      return out;
    });
  }

  // ---- Le petit nuage. 22 × 21, il flotte une case au-dessus de la ligne 20.
  const sky = { ...extras, o: '#4a66b8', w: '#ffffff', b: '#cddcfb', k: '#2f3f78', z: '#fff', g: '#7fb4f2' };
  const fluff = ['........wwwww.......', '...www.wwwwwww......', '..wwwwwwwwwwwwwww...', '.wwwwwwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'bwwbbwwwwwwbbwwwwwbb', '.bbbbbbbbbbbbbbbbbb.', '..bbbb..bbbbb..bbb..'];
  const flat = ['.....www.wwwww......', '..wwwwwwwwwwwwwwww..', '.wwwwwwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwww', 'bwwbbwwwwwwbbwwwwwbb', '.bbbbbbbbbbbbbbbbbb.'];
  const looks = {
    normal: ['k......k', 'k......k', '..k..k..', '...kk...'],
    heureux: ['.k....k.', 'k.k..k.k', '..kkkk..', '...kk...'],
    dort: ['........', 'kk....kk', '........', '...kk...'],
    surpris: ['k......k', 'k......k', '...kk...', '...kk...'],
    clin: ['k.......', 'k.....kk', '..k..k..', '...kk...'],
    ko: ['k.k..k.k', '.k....k.', 'k.k..k.k', '..kkkk..'],
    effort: ['k......k', '.k....k.', 'k......k', '...kk...'],
    bouche: ['........', 'kk....kk', '..kkkk..', '..kOOk..'],
    lecture: ['........', 'k......k', 'k......k', '........'],
  };
  // Teintes à débloquer : contour, clair, ombre, visage. `band` : le dégradé descend par rangées.
  const tints = {
    peche: { o: '#b5583f', w: '#fff0e2', b: '#ffc7a3', k: '#6b2a24' },
    lavande: { o: '#6a4bb0', w: '#f6efff', b: '#d5bdfb', k: '#3d2673' },
    menthe: { o: '#2f7d68', w: '#effff7', b: '#a9ecd0', k: '#174c42' },
    orage: { o: '#232b45', w: '#8d99b8', b: '#66718f', k: '#12172b' },
    couchant: { o: '#8a3563', w: '#ffe2a6', b: '#ff9f9f', k: '#5a1c4d', band: ['#ffe9b0', '#ffd79c', '#ffc092', '#ffa892', '#fb929b', '#e781ab'] },
    nuit: { o: '#15173a', w: '#4a4f9e', b: '#343874', k: '#fff3b8', stars: true },
    aurore: { o: '#3a3f86', w: '#c9fff0', b: '#b7a8ff', k: '#262a66', band: ['#b9ffe6', '#a5f3ee', '#a4dcff', '#b4c4ff', '#cdb4ff', '#eeb0f5'] },
  };
  const four = ['tourne', 'eternue', 'gomme', 'mange', 'etire', 'yoyo', 'lit', 'ko', 'jongle', 'guitare', 'peche', 'parapluie', 'bulles', 'ballon', 'muscle', 'fantome', 'robot', 'cache', 'colere', 'arcenciel', 'photo', 'console', 'cafe'];
  function cloud({ wear, pose, face: mood, rain, extra, tint }, f) {
    const g = new Grid(),
      low = pose === 'atterrit' || (pose === 'dort' && !f),
      up = { fete: f ? 4 : 0, saute: 2, pris: f, marche: f, danse: f, debout: f, salut: f * 2, coucou: f * 2, dort: -1, atterrit: -2, assis: f - 1, vol: 0, parachute: 1, ballon: [1, 2, 3, 2][f], robot: [0, 2, 0, 2][f], guitare: f % 2, muscle: [0, 0, 1, 0][f], cache: [-6, -9, -9, -4][f], colere: f % 2, bulles: f % 2, tourne: [0, 1, 2, 1][f], etire: [0, -1, 2, 0][f], eternue: [0, 1, 1, -1][f], yoyo: [0, 1, 0, 1][f], jongle: [0, 1, 0, 1][f] }[pose] ?? 0,
      x = 1 + ({ danse: f ? 1 : -1, salut: f ? 1 : 0, pris: f ? 1 : 0, eternue: [0, 1, 1, -2][f], ko: [0, 1, 0, -1][f], robot: [-2, -2, 2, 2][f], guitare: [-1, 0, 1, 0][f], colere: f % 2 ? 1 : -1 }[pose] || 0),
      body = low || (pose === 'etire' && f === 1) || (pose === 'eternue' && f === 3) ? flat : fluff,
      y = 18 - body.length - up + (pose === 'dort' ? 1 : 0);
    if (wear === 'cape') g.stamp(['.NNNNNNNNNNNNNNNNNN.', 'NNSNNNNNNSNNNNNNSNNN', 'NNNNNNSNNNNNNSNNNNNN', 'NN..NNNN..NNNN..NNNN'], x, y + body.length - 2);
    const shape = new Grid().stamp(body, x, y);
    // Toupie : la silhouette se resserre de profil, puis montre son dos.
    if (pose === 'tourne' && f % 2) {
      const slim = new Grid();
      shape.each((i, j, k) => void slim.put(Math.round(x + 10 + (i - x - 10) * 0.5), j, k));
      shape.c = slim.c;
    }
    if (pose === 'etire' && f === 2) {
      const tall = new Grid();
      shape.each((i, j, k) => void (tall.put(Math.round(x + 10 + (i - x - 10) * 0.72), j, k), tall.put(Math.round(x + 10 + (i - x - 10) * 0.72), j - 3, 'w')));
      shape.c = tall.c;
    }
    const kit = tints[tint];
    if (kit?.band) shape.each((i, j, k) => (k === 'w' ? 'band' + Math.max(0, Math.min(5, Math.floor(((j - y) / body.length) * 6))) : ''));
    if (kit?.stars) shape.each((i, j, k) => (k === 'w' && (i - x < 5 || i - x > 14 || j - y < 3) && ((i - x) * 5 + (j - y) * 11) % 19 === 3 ? 'k' : ''));
    g.over(shape).outline('o');
    if (pose !== 'tourne' || f === 0) g.stamp(looks[mood] || looks.normal, x + 6, y + body.length - 6);
    if (wear === 'echarpe') g.stamp(['.AAAACAAAACAAAACAAA.', '...............AA...', '...............CC...'], x, y + body.length - 2);
    if (wear === 'noeud') g.stamp(['UU.UU', 'UUYUU', 'U...U'], x + 7, y + body.length - 2);
    if (wear === 'lunettes') g.stamp(['DDD....DDD', 'D.DDDDDD.D', 'D.D....D.D', 'DDD....DDD'], x + 5, y + body.length - 7);
    if (wear === 'casque') g.stamp(['.....DDDDDDDDD......', '...DD.........DD....', '..D.............D...', '.D...............DD.', 'DD................DD', 'FF................FF', 'FF................FF', 'DD................DD'], x, y - 1);
    topped(g, wear || extra, x + 10, y, f);
    const base = y + body.length;
    if (pose === 'lit') {
      g.stamp(['9WWWW9WWWW9', '9W77W9W77W9', '9WWWW9WWWW9', '99999999999'], x + 4, base - 3);
      if (f === 1 || f === 2) g.stamp(f === 1 ? ['..W', '.WW', 'WW.'] : ['W..', 'WW.', '.WW'], x + (f === 1 ? 10 : 6), base - 5);
    }
    if (pose === 'mange') {
      const cookie = [['.BBB.', 'BC9CB', 'B9CCB', 'BCC9B', '.BBB.'], ['.BBB.', '.9CCB', '.CCCB', 'BCC9B', '.BBB.'], ['..BB.', '..CCB', '...CB', '..C9B', '.BBB.'], ['....B', '...CB', '....B', '...9B', '....B']][f];
      g.stamp(cookie, x + 14, base - 6);
      if (f) for (const [i, j] of [[13, 0], [15, 1], [12, 2]]) g.put(x + i, base - 1 + ((j + f) % 3), 'C');
    }
    if (pose === 'gomme') {
      const size = [0, 1.6, 2.8, 0][f];
      if (size) g.oval(x + 10, base - 3, size + 0.6, size + 0.6, 'O').put(Math.round(x + 9), Math.round(base - 4 - size / 2), 'W');
      else if (f === 3) for (const [i, j] of [[-4, 0], [4, 0], [0, -4], [-3, -3], [3, -3], [-3, 3], [3, 3]]) g.put(x + 10 + i, base - 3 + j, 'O');
    }
    if (pose === 'eternue' && f === 3) for (const [i, j] of [[-3, 0], [-5, 2], [-6, -1], [-4, -3], [-8, 1], [-7, 3]]) g.put(x + i, base - 4 + j, i % 2 ? 'I' : 'W');
    if (pose === 'yoyo') {
      const drop = [1, 5, 8, 4][f];
      for (let j = 0; j < drop; j++) g.put(x + 17, base - 1 + j, '7');
      g.stamp(['.RR.', 'RWRR', 'RRRQ', '.RQ.'], x + 15, base - 1 + drop - 1);
    }
    if (pose === 'guitare') {
      g.stamp(['.BBB....', 'BCCCB999', 'BCKCB777', 'BCCCB999', '.BBB....'], x + 5, base - 4 + (f % 2));
      g.stamp([['..N', '..N', 'NNN'], ['UU.', '.U.', 'UU.'], ['P..', 'PP.', 'P.P'], ['..V', '.VV', 'V.V']][f], x + 18 + f, y - 3 - f * 2);
    }
    if (pose === 'peche') {
      g.line([[x + 17, base - 3], [x + 24, y - 4 + (f === 2 ? 2 : 0)]], 1, '9');
      const line = [9, 10, 12, 6][f];
      for (let j = 0; j < line; j++) g.put(x + 25, y - 3 + (f === 2 ? 2 : 0) + j, '7');
      if (f === 3) g.stamp(['.UUU.U', 'UWUUUU', '.UUU.U'], x + 23, y + 3);
      else g.stamp(['R', 'W'], x + 25, y - 3 + line);
    }
    if (pose === 'parapluie') {
      g.stamp(['.....V.....', '...VVVVV...', '.VVPVVVPVV.', 'VVPVVVVVPVV', 'V..V.8.V..V'], x + 5, y - 6 + (f % 2));
      for (let j = 0; j < 3; j++) g.put(x + 10, y - 2 + j + (f % 2), '8');
      for (const [i, j] of [[0, 0], [4, 5], [18, 2], [20, 7], [-2, 8], [22, 0]]) g.put(x + i, y - 7 + ((j + f * 3) % 12), 'I');
    }
    if (pose === 'bulles') {
      g.stamp(['.7', '77', '.7'], x + 16, base - 5);
      for (const [k, r] of [[0, 1.3], [1, 2], [2, 1.1]]) {
        const at = (f + k * 1.4) % 4;
        const o = new Grid().oval(Math.round(x + 20 + at * 2.4 + k), Math.round(base - 4 - at * 3.6), r + 0.5, r + 0.5, 'I');
        o.put(Math.round(x + 19.500 + at * 2.4 + k), Math.round(base - 5 - at * 3.6), 'W');
        g.over(o);
      }
    }
    if (pose === 'ballon') {
      for (let j = 0; j < 6; j++) g.put(x + 10 + (j % 3 === f % 3 ? 1 : 0), y - 1 - j, '7');
      g.stamp(['.RRRR.', 'RORRRR', 'RORRRR', 'RRRRRQ', '.RRRQ.', '..QQ..'], x + 7 + (f % 2), y - 12);
    }
    if (pose === 'muscle') {
      const lift = [0, -5, -9, -5][f];
      g.stamp(['88..............88', '88..............88', '887777777777777788', '88..............88', '88..............88'], x + 1, base - 5 + lift);
      if (f === 2) for (const [i, j] of [[-1, 2], [21, 3]]) g.put(x + i, y + j, 'I'), g.put(x + i, y + j + 1, 'I');
    }
    if (pose === 'fantome' && f) {
      const veil = new Grid();
      shape.each((i, j) => void veil.put(i, j, 'W'));
      for (let i = 0; i < 20; i++) for (let j = 0; j < 2 + ((i + f) % 4 < 2 ? 1 : 0); j++) veil.put(x + i, base + j - 1, j ? '7' : 'W');
      g.over(veil.outline('8'));
      for (const i of [6, 7, 12, 13]) for (const j of [6, 5, 4]) g.put(x + i, base - j, 'K');
      if (f > 1) g.stamp(['KK', 'KK'], x + 9, base - 3);
    }
    if (pose === 'robot') g.stamp(f % 2 ? ['1.1', '...', '1.1'] : ['.1.', '1.1', '.1.'], x + (f < 2 ? -4 : 21), y + 1);
    if (pose === 'colere') {
      g.stamp(['R.R', '.R.', 'R.R'], x + 16, y);
      if (f % 2) g.stamp(['..5', '.55', '555', '.5.', '5..'], x + (f === 1 ? 3 : 14), base + 1);
    }
    if (pose === 'arcenciel') {
      const inks = ['R', '5', 'G', 'U', 'V'], reach = [0, 5, 10, 12][f];
      for (let i = 0; i < reach; i++) for (let k = 0; k < 5; k++) g.put(x + 14 + i, Math.round(base - 5 + k + (i * i) / 22), inks[k]);
    }
    if (pose === 'photo') {
      g.stamp(['..88...', 'KKKKKKK', 'KK777KK', 'KK7I7KK', 'KKKKKKK'], x + 13, base - 7);
      if (f === 2) g.stamp(['..S..', '.SWS.', 'SWWWS', '.SWS.', '..S..'], x + 14, base - 10);
    }
    if (pose === 'console') {
      g.stamp(['DDDDDDDDD', 'DR1111I5D', 'D8111118D', 'DDDDDDDDD'], x + 5, base - 3);
      g.put(x + 7 + f, base - 2, 'Y');
      if (f === 3) g.stamp(['Y'], x + 17, y - 2);
    }
    if (pose === 'cafe') {
      g.stamp(['99999.', 'UWUUUT', 'UUUUUT', 'UUUUU.', '.TTT..'], x + 14, base - 5 - (f === 2 ? 2 : 0));
      for (const [i, j] of [[0, 0], [1, 2], [0, 4]]) g.put(x + 15 + ((i + f) % 2) + (j ? 1 : 0), base - 8 - j - (f % 2), '7');
    }
    if (pose === 'jongle')
      [['R', 0], ['5', 1], ['U', 2]].forEach(([ink, k]) => {
        const at = ((f + k * 1.34) / 4) * Math.PI * 2;
        g.stamp([ink + ink, ink + ink], Math.round(x + 9 + Math.cos(at) * 9), Math.round(y - 4 + Math.sin(at) * 4));
      });
    if (pose === 'ko')
      for (let k = 0; k < 3; k++) {
        const at = ((f + k * 1.34) / 4) * Math.PI * 2,
          i = Math.round(x + 10 + Math.cos(at) * 10),
          j = Math.round(y - 2 + Math.sin(at) * 2);
        g.stamp(['.Y.', 'YSY', '.Y.'], i - 1, j - 1);
      }
    if (pose === 'vol') for (const [i, j, n] of [[-7, 2, 5], [-9, 5, 6], [-6, 8, 4]]) for (let k = 0; k < n; k++) g.put(x + i - f + k, y + j, 'I');
    if (pose === 'parachute') {
      g.stamp(['......RRRRRRRR......', '...RRRWWRRRRWWRRR...', '..RRRWWWRRRRWWWRRR..', '.RRRRWWWRRRRWWWRRRR.', 'RR..WW..RRRR..WW..RR'], x, y - 13 + f);
      for (let k = 0; k < 8; k++) g.put(x + 1 + Math.floor(k / 2), y - 8 + f + k, '8'), g.put(x + 18 - Math.floor(k / 2), y - 8 + f + k, '8');
    }
    // Caché : tout ce qui passe sous la ligne du sol disparaît.
    if (pose === 'cache') for (const k of [...g.c.keys()]) if (Number(k.split(',')[1]) > 19) g.c.delete(k);
    // Statut occupé : une petite averse
    if (rain) for (const [i, j] of [[4, 0], [9, 1], [14, 0], [18, 1], [6, 2], [12, 2]]) g.put(x + i, 18 + ((j + f) % 3) - (up > 0 ? 1 : 0), 'g');
    return g;
  }
  function cloudFrames(state) {
    const key = ['n', state.wear, state.pose, state.face, state.rain, state.extra, state.tint].join('|');
    return kept(key, () => {
      const kit = tints[state.tint],
        colors = kit ? { ...sky, ...kit, ...Object.fromEntries((kit.band || []).map((c, i) => ['band' + i, c])) } : sky;
      if (four.includes(state.pose)) return [0, 1, 2, 3].map((i) => `<g class="px-q" style="--i:${i}">${cloud(state, i).svg(colors)}</g>`).join('');
      const out = `<g class="px-a">${cloud(state, 0).svg(colors)}</g><g class="px-b">${cloud(state, 1).svg(colors)}</g>`;
      return state.pose === 'dort' ? out + night(20, 4) : out;
    });
  }

  // ---- Petits décors de l'onglet Spécial
  const puff = ['......wwwww.........', '....wwwwwwwww.www...', '.wwwwwwwwwwwwwwwww..', 'wwwwwwwwwwwwwwwwwwww', 'wssswwwwwsssswwwwsww', '.ssssssssssssssssss.'];
  const sprite = (rows, colors, x, y, size) =>
    `<g shape-rendering="crispEdges" transform="translate(${x} ${y}) scale(${size})">${new Grid().stamp(rows, 0, 0).svg(colors)}</g>`;
  const heart = new Grid().stamp(['.oo.oo.', 'oROoRRo', 'oORRRRo', 'oRRRRRo', '.oRRRo.', '..oRo..', '...o...'], 0, 0).svg({ o: '#a02c50', R: '#ff7f9f', O: '#ffd0dc' });

  // Lettres de l'effet KO et petites particules des traînées
  const letters = { K: ['X..XX', 'X.XX.', 'XXX..', 'XX...', 'XXX..', 'X.XX.', 'X..XX'], O: ['.XXX.', 'XX.XX', 'X...X', 'X...X', 'X...X', 'XX.XX', '.XXX.'], '!': ['XX', 'XX', 'XX', 'XX', '..', 'XX', 'XX'] };
  const dust = {
    etoiles: { rows: ['..Y..', '..Y..', 'YYSYY', '.YYY.', '.Y.Y.'], ink: { Y: '#ffd55e', S: '#fff3b8' } },
    coeurs: { rows: ['.R.R.', 'RORRR', 'RRRRR', '.RRR.', '..R..'], ink: { R: '#ff7f9f', O: '#ffd0dc' } },
    notes: { rows: ['..NNN', '..N.N', '..N.N', 'NNN.N', 'NN.NN'], ink: { N: '#8fb0ff' } },
    feuilles: { rows: ['...GG', '..GgG', '.GgG.', 'GgG..', 'G....'], ink: { G: '#6cc46e', g: '#a6e79a' } },
    flocons: { rows: ['W.W.W', '.WWW.', 'WWIWW', '.WWW.', 'W.W.W'], ink: { W: '#ffffff', I: '#bfe6ff' } },
  };
  const speck = (id) => new Grid().stamp(dust[id].rows, 0, 0).svg(dust[id].ink);

  // Jouets et petites choses qui tombent
  const toys = {
    balle: { rows: ['..RRRR..', '.RRRWWR.', 'RRRWWWRR', 'WWWWWWWW', 'WWWWWWWW', 'UUUWWUUU', '.UUUUUU.', '..UUUU..'] },
    papillon: { rows: ['VV...VV', 'VPV.VPV', 'VVVKVVV', '.VVKVV.', 'VP.K.PV', 'VV...VV'] },
    bonbon: { rows: ['P....P', 'PPRRPP', '.RWWR.', 'PPRRPP', 'P....P'] },
    goutte: { rows: ['..U..', '.UUU.', 'UIUUU', 'UIUUU', '.UUU.'] },
    etoile: { rows: ['..Y..', '..Y..', 'YYSYY', '.YYY.', '.Y.Y.'] },
  };
  const swaps = [{}, { P: extras.V, R: extras.U }, { P: extras.G, R: extras[5] }];
  const toy = (id, n = 0) => {
    const rows = toys[id].rows;
    return `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">${new Grid().stamp(rows, 0, 0).svg({ ...extras, ...(id === 'bonbon' ? swaps[n % 3] : {}) })}</svg>`;
  };
  return { catFrames, cloudFrames, sprite, puff, heart, letters, speck, toy };
})();
if (typeof module !== 'undefined') module.exports = KumoPixels;
