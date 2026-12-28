'use strict';
// Règles du jeu Blockrun : pose, lignes, score, tirage et sauvegarde. Aucun affichage ici.
// Une partie est un objet simple. Chaque coup en rend une nouvelle, l'ancienne ne change pas.
const KumoJeuxModel = (() => {
  const SIZE = 8,
    COLORS = 6,
    TRIOS = 12, // tirages du défi du jour
    PATIENCE = 2; // coups sans ligne avant que le combo retombe
  const modes = Object.freeze(['classique', 'zen', 'jour']);

  // ---- Pièces : une forme de base, ses rotations et ses reflets. Le poids vaut pour la famille.
  const families = [
    ['point', 3, '#'],
    ['duo', 7, '##'],
    ['trio', 10, '###'],
    ['barre', 9, '####'],
    ['poutre', 4, '#####'],
    ['coin', 12, '##/#.'],
    ['carre', 10, '##/##'],
    ['pave', 9, '###/###'],
    ['crochet', 14, '###/#..'],
    ['pont', 10, '###/.#.'],
    ['marche', 8, '##./.##'],
    ['equerre', 7, '###/#../#..'],
    ['croix', 2, '.#./###/.#.'],
    ['dalle', 3, '###/###/###'],
  ];
  const turn = (rows) => [...rows[0]].map((_, x) => rows.map((r) => r[x]).reverse().join(''));
  const flip = (rows) => rows.map((r) => [...r].reverse().join(''));
  const shapes = {};
  const kinds = families.map(([name, weight, text]) => {
    const seen = new Set();
    let rows = text.split('/');
    for (let i = 0; i < 8; i++) {
      seen.add(rows.join('/'));
      rows = i === 3 ? flip(rows) : turn(rows);
    }
    const ids = [...seen].map((form, i) => {
      const lines = form.split('/'),
        id = name + i;
      const cells = lines.flatMap((r, y) => [...r].flatMap((c, x) => (c === '#' ? [[x, y]] : [])));
      shapes[id] = Object.freeze({ id, w: lines[0].length, h: lines.length, cells, n: cells.length });
      return id;
    });
    return { weight, ids, n: shapes[ids[0]].n };
  });

  // ---- Hasard reproductible (mulberry32). L'état est un entier gardé dans la partie.
  function random(box) {
    let t = (box.rng = (box.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function hash(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
    return h | 0;
  }
  // Journée de l'appareil : AAAA-MM-JJ.
  const dayOf = (d) =>
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

  // ---- Plateau : 64 cases, 0 si libre, sinon numéro de pièce × 8 + couleur (1 à 6).
  const colorOf = (cell) => cell & 7;
  function fits(board, shape, x, y) {
    if (x < 0 || y < 0 || x + shape.w > SIZE || y + shape.h > SIZE) return false;
    return shape.cells.every(([cx, cy]) => !board[(y + cy) * SIZE + x + cx]);
  }
  function spots(board, shape) {
    const list = [];
    for (let y = 0; y + shape.h <= SIZE; y++)
      for (let x = 0; x + shape.w <= SIZE; x++) if (fits(board, shape, x, y)) list.push([x, y]);
    return list;
  }
  const canPlace = (board, shape) => {
    for (let y = 0; y + shape.h <= SIZE; y++)
      for (let x = 0; x + shape.w <= SIZE; x++) if (fits(board, shape, x, y)) return true;
    return false;
  };
  function full(board) {
    const rows = [],
      cols = [];
    for (let a = 0; a < SIZE; a++) {
      let row = true,
        col = true;
      for (let b = 0; b < SIZE; b++) {
        if (!board[a * SIZE + b]) row = false;
        if (!board[b * SIZE + a]) col = false;
      }
      if (row) rows.push(a);
      if (col) cols.push(a);
    }
    return { rows, cols };
  }
  // Pose puis vide en même temps les lignes et les colonnes complètes.
  function drop(board, shape, x, y, value = 1) {
    const after = board.slice();
    for (const [cx, cy] of shape.cells) after[(y + cy) * SIZE + x + cx] = value;
    const { rows, cols } = full(after);
    const cleared = [];
    if (rows.length || cols.length)
      after.forEach((cell, i) => {
        if (rows.includes((i / SIZE) | 0) || cols.includes(i % SIZE)) cleared.push([i, cell]);
      });
    for (const [i] of cleared) after[i] = 0;
    return { board: after, rows, cols, cleared };
  }

  // ---- Tirage
  // Existe-t-il un ordre et des places qui posent les trois pièces ? Recherche bornée.
  function solvable(board, trio, budget = { left: 1500 }) {
    if (!trio.length) return true;
    for (let i = 0; i < trio.length; i++) {
      if (trio.indexOf(trio[i]) !== i) continue;
      const rest = trio.filter((_, j) => j !== i);
      for (const [x, y] of spots(board, shapes[trio[i]])) {
        if (budget.left-- <= 0) return false;
        if (solvable(drop(board, shapes[trio[i]], x, y).board, rest, budget)) return true;
      }
    }
    return false;
  }
  function pick(box, ease, allowed = () => true) {
    const list = kinds.filter((k) => k.ids.some(allowed));
    const weight = (k) => k.weight * (k.n <= 3 ? 1 - 0.45 * ease : k.n >= 5 ? 1 + 0.6 * ease : 1);
    let at = random(box) * list.reduce((sum, k) => sum + weight(k), 0);
    const kind = list.find((k) => (at -= weight(k)) < 0) || list.at(-1);
    const ids = kind.ids.filter(allowed);
    return ids[Math.floor(random(box) * ids.length)];
  }
  function shuffle(box, list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random(box) * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  // Tirage équitable : les trois pièces peuvent toujours être posées, dans au moins un ordre.
  function fairTrio(board, box, ease) {
    for (let i = 0; i < 14; i++) {
      const trio = [pick(box, ease), pick(box, ease), pick(box, ease)];
      if (trio[0] === trio[1] && trio[1] === trio[2]) continue;
      if (solvable(board, trio)) return trio;
    }
    // Plateau serré : chaque pièce est choisie parmi celles qui entrent encore, après la précédente.
    // Une case seule entre toujours, donc ce tirage aboutit à coup sûr.
    const trio = [];
    let now = board;
    for (let i = 0; i < 3; i++) {
      const id = pick(box, 0, (s) => canPlace(now, shapes[s]));
      let best = null;
      for (const [x, y] of spots(now, shapes[id])) {
        const next = drop(now, shapes[id], x, y);
        if (!best || next.cleared.length > best.cleared.length) best = next;
      }
      now = best.board;
      trio.push(id);
    }
    return shuffle(box, trio);
  }
  // Défi du jour : le tirage ne dépend que de la date et du rang, jamais du plateau.
  function dailyTrio(day, round) {
    const box = { rng: hash('eclaircie ' + day + ' ' + round) };
    for (;;) {
      const trio = [pick(box, 0), pick(box, 0), pick(box, 0)];
      if (new Set(trio).size > 1 && trio.reduce((n, id) => n + shapes[id].n, 0) <= 13) return { trio, box };
    }
  }
  function deal(game) {
    let trio,
      box = game;
    if (game.mode === 'jour') ({ trio, box } = dailyTrio(game.day, game.round));
    else trio = fairTrio(game.board, game, game.mode === 'zen' ? 0 : Math.min(1, game.moves / 120));
    const colors = shuffle(box, Array.from({ length: COLORS }, (_, i) => i + 1));
    game.tray = trio.map((s, i) => ({ s, c: colors[i] }));
    game.round++;
  }

  // ---- Partie
  function create(mode = 'classique', { seed = 1, day = '' } = {}) {
    if (!modes.includes(mode)) mode = 'classique';
    const game = {
      v: 1,
      mode,
      day: mode === 'jour' ? day : '',
      rng: seed | 0,
      board: Array(SIZE * SIZE).fill(0),
      tray: [],
      round: 0,
      score: 0,
      chain: 0,
      miss: 0,
      top: 0,
      lines: 0,
      moves: 0,
      skies: 0,
      over: '',
      undone: false,
      counted: false,
      prev: null,
    };
    deal(game);
    return game;
  }
  // Une ligne 20, deux 60, trois 120, quatre 200. Le combo multiplie, jusqu'à 8.
  const linePoints = (n) => 10 * n * (n + 1);
  const SKY = 150;
  const playable = (game) => game.tray.some((p) => p && canPlace(game.board, shapes[p.s]));
  function clone(game, prev = null) {
    return { ...game, board: game.board.slice(), tray: game.tray.slice(), prev };
  }
  function place(game, slot, x, y) {
    const piece = game.tray[slot];
    if (game.over || !piece || !fits(game.board, shapes[piece.s], x, y)) return null;
    const shape = shapes[piece.s],
      next = clone(game, game.undone ? null : clone(game));
    next.moves++;
    const done = drop(game.board, shape, x, y, next.moves * 8 + piece.c);
    const count = done.rows.length + done.cols.length;
    next.board = done.board;
    next.tray[slot] = null;
    if (count) {
      next.chain++;
      next.miss = 0;
    } else if (++next.miss > PATIENCE) next.chain = next.miss = 0;
    next.top = Math.max(next.top, next.chain);
    next.lines += count;
    const empty = count > 0 && next.board.every((c) => !c);
    if (empty) next.skies++;
    const gained = shape.n + linePoints(count) * Math.min(8, Math.max(1, next.chain)) + (empty ? SKY : 0);
    next.score += gained;
    const dealt = next.tray.every((p) => !p);
    let blown = [];
    if (dealt && next.mode === 'jour' && next.round >= TRIOS) next.over = 'fini';
    else {
      if (dealt) deal(next);
      if (!playable(next)) {
        if (next.mode === 'zen') blown = breeze(next);
        else next.over = 'plein';
      }
    }
    return { game: next, gained, count, empty, dealt, blown, ...done, board: next.board };
  }
  // Zen : quand plus rien n'entre, une brise emporte les rangées les plus chargées.
  function breeze(game) {
    const blown = [];
    while (!playable(game)) {
      let row = 0,
        most = -1;
      for (let y = 0; y < SIZE; y++) {
        const n = game.board.slice(y * SIZE, (y + 1) * SIZE).filter(Boolean).length;
        if (n > most) [row, most] = [y, n];
      }
      for (let i = row * SIZE; i < (row + 1) * SIZE; i++)
        if (game.board[i]) {
          blown.push([i, game.board[i]]);
          game.board[i] = 0;
        }
    }
    return blown;
  }
  const canUndo = (game) => !game.undone && !!game.prev;
  function undo(game) {
    if (!canUndo(game)) return null;
    return { ...clone(game.prev), undone: true, counted: game.counted };
  }

  // ---- Sauvegarde : tout est vérifié, une valeur douteuse rend null.
  const whole = (n, max = 1e9) => Number.isInteger(n) && n >= 0 && n <= max;
  function check(raw, today, nested) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !modes.includes(raw.mode)) return null;
    if (raw.mode === 'jour' ? raw.day !== today || !/^\d{4}-\d\d-\d\d$/.test(raw.day) : raw.day !== '') return null;
    if (!Number.isInteger(raw.rng) || raw.rng !== (raw.rng | 0)) return null;
    for (const key of ['round', 'score', 'chain', 'miss', 'top', 'lines', 'moves', 'skies'])
      if (!whole(raw[key])) return null;
    if (!raw.round || raw.miss > PATIENCE || (raw.mode === 'jour' && raw.round > TRIOS)) return null;
    const { board, tray } = raw;
    if (!Array.isArray(board) || board.length !== SIZE * SIZE) return null;
    if (!board.every((c) => c === 0 || (whole(c, 1e10) && colorOf(c) >= 1 && colorOf(c) <= COLORS))) return null;
    const { rows, cols } = full(board);
    if (rows.length || cols.length) return null;
    if (!Array.isArray(tray) || tray.length !== 3) return null;
    if (!tray.every((p) => p === null || (Object.hasOwn(shapes, p?.s) && whole(p.c, COLORS) && p.c > 0))) return null;
    const game = {};
    for (const key of ['v', 'mode', 'day', 'rng', 'round', 'score', 'chain', 'miss', 'top', 'lines', 'moves', 'skies'])
      game[key] = raw[key];
    game.board = board.slice();
    game.tray = tray.map((p) => p && { s: p.s, c: p.c });
    game.undone = raw.undone === true;
    game.counted = raw.counted === true;
    // La fin se déduit du plateau : elle ne peut pas être fausse.
    game.over = '';
    if (tray.every((p) => !p)) {
      if (raw.mode !== 'jour' || raw.round < TRIOS) return null;
      game.over = 'fini';
    } else if (!playable(game)) {
      if (raw.mode === 'zen') return null;
      game.over = 'plein';
    }
    game.prev = nested || game.undone ? null : check(raw.prev, today, true);
    return game;
  }
  const restore = (raw, today = '') => {
    try {
      return check(typeof raw === 'string' ? JSON.parse(raw) : raw, today, false);
    } catch {
      return null;
    }
  };

  // ---- Statistiques
  const blank = () => ({ games: 0, lines: 0, pieces: 0, skies: 0, top: 0, best: 0, day: '', dayBest: 0 });
  function stats(raw) {
    const out = blank();
    for (const key of ['games', 'lines', 'pieces', 'skies', 'top', 'best', 'dayBest'])
      if (whole(raw?.[key])) out[key] = raw[key];
    if (/^\d{4}-\d\d-\d\d$/.test(raw?.day)) out.day = raw.day;
    else out.dayBest = 0;
    return out;
  }
  // Compte une partie finie ou abandonnée. Une partie reprise après « annuler » ne compte qu'une fois.
  function count(old, game) {
    const s = { ...old };
    s.top = Math.max(s.top, game.top);
    if (game.mode === 'classique') s.best = Math.max(s.best, game.score);
    if (game.mode === 'jour') {
      s.dayBest = s.day === game.day ? Math.max(s.dayBest, game.score) : game.score;
      s.day = game.day;
    }
    if (!game.counted && game.moves) {
      s.games++;
      s.lines += game.lines;
      s.pieces += game.moves;
      s.skies += game.skies;
    }
    return s;
  }

  // ---- Habillages : un par palier de niveau.
  const skins = Object.freeze(
    [
      ['ouate', 'Ouate', 1],
      ['terrazzo', 'Terrazzo', 5],
      ['papier', 'Papier plié', 10],
      ['lune', 'Poussière de lune', 20],
      ['comete', 'Queue de comète', 30],
      ['planete', 'Anneaux', 45],
      ['constellation', 'Étoiles reliées', 60],
      ['aurore', 'Rideau d’aurore', 80],
      ['lactee', 'Nuit profonde', 100],
    ].map(([id, nom, niveau]) => Object.freeze({ id, nom, niveau })),
  );
  const unlocked = (id, level) => (skins.find((s) => s.id === id)?.niveau ?? Infinity) <= (Number(level) || 1);

  return {
    SIZE, TRIOS, SKY, modes, shapes, skins, unlocked, colorOf, fits, spots, canPlace, full, drop, solvable, fairTrio, dailyTrio,
    create, place, playable, canUndo, undo, restore, linePoints, stats, count, dayOf, hash, random,
  };
})();
if (typeof module !== 'undefined') module.exports = KumoJeuxModel;
