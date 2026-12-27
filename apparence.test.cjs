'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const model = require('./dist/model.js');
const extras = require('./dist/profile-model.js');
const colors = require('./dist/colors.js');
const frames = require('./dist/frames.js');
const { createService } = require('./service.cjs');
const { createJournal, draft } = require('./journal.cjs');

function world(...names) {
  const s = model.initialState();
  for (const n of names) model.addUser(s, n);
  return s;
}
function befriend(s, a, b) {
  model.apply(s, a, { type: 'request', name: s.people[b].name });
  model.apply(s, b, { type: 'accept', member: a });
}
const seen = (s, who, id) => model.snapshot(s, who).people.find((p) => p.id === id);

test('Bulle : échéance fixée par le serveur, texte borné, un seul émoji', (t) => {
  const s = world('Ana', 'Bob');
  befriend(s, 0, 1);
  t.mock.timers.enable({ apis: ['Date'], now: 1_800_000_000_000 });
  model.apply(s, 0, { type: 'bubble', text: '  au  café\u202e ', emoji: '☕', until: 9e15 });
  assert.deepEqual(seen(s, 1, 0).bubble, { text: 'au café', emoji: '☕', until: 1_800_000_000_000 + extras.day });
  for (const op of [
    { text: 'x'.repeat(61) },
    { text: '', emoji: '' },
    { text: 'a', emoji: '🎧🎮' },
    { text: 'a', emoji: '<b>' },
    { text: 4 },
  ])
    assert.throws(() => model.apply(s, 0, { type: 'bubble', ...op }));
  t.mock.timers.tick(extras.day - 1);
  assert.ok(seen(s, 1, 0).bubble);
  t.mock.timers.tick(1);
  assert.equal(seen(s, 1, 0).bubble, null);
  assert.equal(seen(s, 0, 0).bubble, null);
  model.apply(s, 1, { type: 'preferences', values: { sounds: true } });
  assert.equal(s.people[0].bubble, undefined);
});

test('Bulle : blocage, présence masquée, réservée aux amis, sanctions', () => {
  const s = world('Ana', 'Bob', 'Cleo');
  befriend(s, 0, 1);
  befriend(s, 1, 2);
  model.apply(s, 1, { type: 'member', server: 'home-1', members: [0, 2] });
  model.apply(s, 0, { type: 'bubble', text: 'coucou' });
  assert.ok(seen(s, 2, 0).bubble);
  model.apply(s, 0, { type: 'preferences', values: { bubbleFriends: true } });
  assert.equal(seen(s, 2, 0).bubble, null);
  assert.ok(seen(s, 1, 0).bubble);
  model.apply(s, 0, { type: 'preferences', values: { showOnline: false } });
  assert.equal(seen(s, 1, 0).bubble, null);
  assert.ok(seen(s, 0, 0).bubble);
  model.apply(s, 0, { type: 'preferences', values: { showOnline: true } });
  model.apply(s, 1, { type: 'block', member: 0, blocked: true });
  assert.equal(seen(s, 1, 0).bubble, null);
  assert.equal(seen(s, 0, 1).bubble, null);
  s.timeouts = { 2: Date.now() + 60000 };
  assert.throws(() => model.apply(s, 2, { type: 'bubble', text: 'non' }), /suspendu/);
  s.denied = { 0: ['profiles'] };
  assert.throws(() => model.apply(s, 0, { type: 'bubble', text: 'non' }), /administration/);
  assert.throws(() => model.apply(s, 0, { type: 'frame', action: 'get', id: 'nebula' }), /administration/);
  model.apply(s, 0, { type: 'bubble', clear: true });
  assert.equal(s.people[0].bubble, undefined);
});

test('Cadres : identifiant validé, inventaire réservé au propriétaire', () => {
  const s = world('Ana', 'Bob');
  befriend(s, 0, 1);
  const frame = (action, id) => model.apply(s, 0, { type: 'frame', action, id });
  for (const id of ['constructor', '__proto__', '', null, 'faux']) assert.throws(() => frame('get', id));
  assert.throws(() => frame('wear', 'nebula'), /inventaire/);
  frame('get', 'nebula');
  assert.throws(() => frame('get', 'nebula'), /déjà/);
  assert.equal(seen(s, 1, 0).frame, '');
  frame('wear', 'nebula');
  assert.equal(seen(s, 1, 0).frame, 'nebula');
  assert.deepEqual(model.snapshot(s, 0).wardrobe, ['nebula']);
  assert.deepEqual(model.snapshot(s, 1).wardrobe, []);
  assert.equal(seen(s, 1, 0).frames, undefined);
  frame('remove');
  assert.equal(seen(s, 1, 0).frame, '');
  assert.deepEqual(model.snapshot(s, 0).wardrobe, ['nebula']);
  assert.throws(() => frame('vendre', 'nebula'));
  assert.deepEqual(frames.ids, [...extras.frames]);
  for (const id of frames.ids) {
    const drawing = frames.layer(id, 'back') + frames.layer(id, 'front') + frames.portrait(id);
    assert.doesNotMatch(drawing, /undefined|NaN|href="http/);
    const ids = [...drawing.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, ref] of drawing.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), ref);
  }
});

test('Jeux favoris : bornés, dédoublonnés, modérables', () => {
  const s = world('Ana', 'Bob');
  befriend(s, 0, 1);
  model.apply(s, 0, { type: 'games', games: ['Celeste', 'celeste', ' Tetris '] });
  assert.deepEqual(seen(s, 1, 0).games, ['Celeste', 'Tetris']);
  for (const games of [Array(9).fill('a'), ['x'.repeat(41)], [''], [3], 'Celeste']) assert.throws(() => model.apply(s, 0, { type: 'games', games }));
  s.founderVerified = true;
  model.apply(s, 1, { type: 'bubble', text: 'a' });
  model.apply(s, 1, { type: 'games', games: ['Go'] });
  model.apply(s, 0, { type: 'moderate', action: 'clear-field', member: 1, key: 'bubble' });
  assert.equal(seen(s, 0, 1).bubble, null);
  model.apply(s, 0, { type: 'moderate', action: 'clear-profile', member: 1 });
  assert.deepEqual(seen(s, 0, 1).games, []);
});

test('Amis en commun : à la demande, sans dévoiler le reste du cercle', () => {
  const s = world('Ana', 'Bob', 'Cleo', 'Dan', 'Eve');
  befriend(s, 0, 1);
  befriend(s, 0, 2);
  befriend(s, 1, 2);
  befriend(s, 1, 3);
  const ask = (a, b) => extras.mutual(s, a, b, model.community);
  assert.deepEqual(ask(0, 1).friends, [2]);
  assert.ok(Math.abs(ask(0, 1).since - Date.now()) < 5000);
  assert.throws(() => ask(0, 4), /accessible/);
  for (const id of [0, -1, 99, '1', null]) assert.throws(() => ask(0, id));
  model.apply(s, 1, { type: 'block', member: 0, blocked: true });
  assert.deepEqual(ask(0, 1), { friends: [], since: null });
  // Une amitié antérieure à cette version n'a pas de date.
  delete s.relationships.find((r) => r.accepted && [r.from, r.to].includes(3)).since;
  assert.equal(ask(1, 3).since, null);
});

test('Ancienne base et journal : clés absentes acceptées, nouvelles clés relues', () => {
  const s = world('Ana');
  const p = seen(s, 0, 0);
  assert.deepEqual([p.bubble, p.games, p.frame], [null, [], '']);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-app-')), 'db.json');
  const journal = createJournal(file, () => ({}));
  const db = { state: s, credentials: [] };
  journal.save(db);
  const next = draft(db);
  model.apply(next.state, 0, { type: 'bubble', text: 'gardée' });
  model.apply(next.state, 0, { type: 'frame', action: 'get', id: 'eclipse' });
  journal.append(db, next);
  const again = createJournal(file, () => ({})).load();
  assert.equal(again.state.people[0].bubble.text, 'gardée');
  assert.deepEqual(again.state.people[0].frames, ['eclipse']);
});

test('Service : le profil commun passe par la session', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-app-')), 'db.json');
  const service = createService(file, { enabled: () => false });
  const join = (id, name) =>
    service.request(id, 'register', { name, email: name + '@example.com', password: 'mot-de-passe', langue: 'fr' });
  await join('a', 'ana');
  await join('b', 'bob');
  const op = (id, value) => service.request(id, 'state', { op: value });
  await op('a', { type: 'request', name: 'bob' });
  await op('b', { type: 'accept', member: 0 });
  const { data } = await service.request('a', 'signal', { type: 'mutual', member: 1 });
  assert.deepEqual(data.friends, []);
  assert.ok(data.since);
  await assert.rejects(service.request('x', 'signal', { type: 'mutual', member: 1 }), /Connexion/);
  service.close();
});

test('Profil : texte lisible sur tout le dégradé, clair ou sombre', () => {
  const samples = ['#ffffff', '#000000', '#ffff00', '#00ffff', '#ff00ff', '#ff0000', '#00ff00', '#0000ff', '#808080', '#ff8a5c'];
  for (const light of [false, true])
    for (const a of samples)
      for (const b of samples) {
        const v = colors.tone(a, b, light);
        for (const at of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]) {
          const ground = colors.mix(v.a, v.b, at);
          for (const ink of [v.ink, v.soft, v.sub]) assert.ok(colors.contrast(ink, ground) >= 4.5, [a, b, light, at, ink].join(' '));
        }
        assert.ok(colors.contrast(v.accent, v.a) >= 4.5 && colors.contrast(v.accent, v.b) >= 4.5);
      }
});

test('Suggestion de couleurs : teintes dominantes, photo grise ou vide', () => {
  const pixels = [];
  for (let i = 0; i < 300; i++) pixels.push(...(i < 200 ? [220, 60, 40, 255] : [30, 90, 210, 255]));
  const [first, second] = colors.suggest(pixels)[0];
  assert.equal(first, '#dc3c28');
  assert.equal(second, '#1e5ad2');
  assert.equal(colors.suggest([120, 120, 120, 255]).length, 1);
  assert.deepEqual(colors.suggest([0, 0, 0, 0]), []);
});

test('Thèmes : contraste AA des textes, Galaxy hors des nouvelles règles', () => {
  const css = fs.readFileSync(path.join(__dirname, 'dist/themes.css'), 'utf8') + fs.readFileSync(path.join(__dirname, 'dist/murs.css'), 'utf8');
  for (const id of ['galaxy', 'liquid', 'dark-matter', 'light', 'nuit', 'save', 'neko','alpes','amandier','aurore','crepuscule','etoilee','nympheas','slate','vague']) {
    const at = css.indexOf(`[data-palette='${id}'] {`);
    const vars = Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([a-z-]+): (#[0-9a-f]{3,6});/g)].map((m) => [m[1], m[2].length === 4 ? '#' + [...m[2].slice(1)].map((c) => c + c).join('') : m[2]]));
    for (const ground of ['side', 'main', 'raised'])
      for (const ink of ['white', 'text', 'soft', 'sub', 'accent', 'error']) {
        if (!vars[ink]) continue;
        assert.ok(colors.contrast(vars[ink], vars[ground]) >= 4.5, `${id} ${ink}/${ground}`);
      }
    assert.ok(colors.contrast(vars.accent, vars.selected) >= 4.5, id + ' sélection');
    assert.ok(colors.contrast(vars['theme-ink'] || '#ffffff', vars.action) >= 4.5, id + ' bouton');
  }
  const mood = fs.readFileSync(path.join(__dirname, 'dist/ambiances.css'), 'utf8');
  assert.doesNotMatch(mood.replaceAll(":not([data-theme='galaxy'])", ''), /data-theme='galaxy'/);
});

test('Traductions : six langues, texte complet dans les nouveaux écrans', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, 'dist', f), 'utf8');
  const rows = read('lang/apparence.js').split('\n').slice(3, -2);
  for (const row of rows) {
    const cells = row.split('|');
    assert.equal(cells.length, 6, row);
    assert.ok(cells.every((c) => c.trim()), row);
  }
  const known = new Set([...rows, ...read('i18n.js').split('\n')].map((r) => r.split('|')[0]));
  for (const f of ['profile.js', 'themes.js'])
    for (const [, text] of read(f).matchAll(/\bt\('([^']+)'\)/g)) assert.ok(known.has(text), text);
});
