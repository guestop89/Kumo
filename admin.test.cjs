'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { randomUUID } = require('node:crypto');
const model = require('./dist/model.js');
const { createService } = require('./service.cjs');
const { makeServer } = require('./server.cjs');
const { apply, addUser, initialState, snapshot, admin } = model;

// 0 fondateur, 1 et 2 modérateurs, 3 et 4 membres. Tous dans « club », créé par 3.
const club = '11111111-1111-4111-8111-111111111111';
const main = club + '-main';
function init() {
  const s = initialState();
  s.founderVerified = true;
  for (const name of ['Sora', 'Yuki', 'Nami', 'Rin', 'Kai']) addUser(s, name);
  apply(s, 3, { type: 'space-create', id: club, name: 'Club' });
  s.servers.find((x) => x.id === club).members.push(0, 1, 2, 4);
  for (const member of [1, 2]) mod(s, 0, 'moderator', { member, value: true });
  return s;
}
const mod = (s, who, action, fields = {}) => apply(s, who, { type: 'moderate', action, ...fields });
const space = (s, id = club) => s.servers.find((x) => x.id === id);
const say = (s, who, text = 'bonjour', channel = main) => {
  apply(s, who, { type: 'post', channel, text });
  return s.messages.at(-1).id;
};
const role = (s, name, permissions) => {
  apply(s, 3, { type: 'space-role', server: club, name, color: '#112233', permissions });
  return space(s).roles.at(-1).id;
};

test('Matrice : chaque action selon le fondateur, un modérateur, un membre et un banni', () => {
  const cases = {
    ban: [() => ({ member: 4 }), true],
    unban: [(s) => (mod(s, 1, 'ban', { member: 4 }), { member: 4 }), true],
    timeout: [() => ({ member: 4, minutes: 10 }), true],
    remove: [() => ({ member: 4, server: club }), true],
    'delete-message': [(s) => ({ id: say(s, 4) }), true],
    'role-assign': [(s) => ({ server: club, member: 4, roles: [role(s, 'Aide', ['invite'])] }), true],
    'role-save': [() => ({ server: club, name: 'Neuf', color: '#aabbcc', permissions: ['write'] }), true],
    'role-delete': [(s) => ({ server: club, id: role(s, 'Aide', ['invite']) }), true],
    kick: [() => ({ member: 4 }), false],
    moderator: [() => ({ member: 4, value: true }), false],
    grant: [() => ({ member: 4, badge: 'og', value: true }), false],
    hearts: [() => ({ member: 4, hearts: 2 }), false],
    rename: [() => ({ member: 4, name: 'Nuage' }), false],
    permission: [() => ({ member: 4, key: 'images', value: false }), false],
    'clear-profile': [() => ({ member: 4 }), false],
    'clear-field': [() => ({ member: 4, key: 'bio' }), false],
    language: [() => ({ member: 4, langue: 'en' }), false],
    policy: [() => ({ key: 'images', value: false }), false],
    donations: [() => ({ url: 'https://dons.exemple.fr/kumo', text: 'Merci' }), false],
    'read-only': [() => ({ server: club, value: true }), false],
    'space-slow': [() => ({ server: club, value: 5 }), false],
    'space-identity': [() => ({ server: club, owner: 3, name: 'Autre', color: '#112233' }), false],
    'space-transfer': [() => ({ server: club, owner: 3, member: 4 }), false],
    'space-delete': [() => ({ server: club, owner: 3, name: 'Club' }), false],
  };
  for (const [action, [fields, staff]] of Object.entries(cases)) {
    assert.equal(admin.may('moderator', action), staff, action);
    let s = init();
    assert.doesNotThrow(() => mod(s, 0, action, fields(s)), action + ' fondateur');
    assert(s.moderationLog[0].action === action && s.moderationLog[0].by === 0);
    s = init();
    const values = fields(s);
    const before = JSON.stringify(s);
    for (const who of [4, 3]) assert.throws(() => mod(s, who, action, values), /administration|Connexion|impossible/, action);
    assert.equal(JSON.stringify(s), before, 'aucun effet après un refus');
    if (staff) assert.doesNotThrow(() => mod(s, 1, action, values), action + ' modérateur');
    else assert.throws(() => mod(s, 1, action, values), /fondateur/, action);
    s = init();
    mod(s, 0, 'ban', { member: 1 });
    assert.throws(() => mod(s, 1, action, fields(s)));
  }
});

test('Aucun modérateur n’atteint le fondateur, un autre modérateur ou lui-même', () => {
  for (const member of [0, 1, 2]) {
    const s = init();
    for (const [action, fields] of [
      ['ban', {}],
      ['unban', {}],
      ['timeout', { minutes: 10 }],
      ['remove', { server: club }],
      ['role-assign', { server: club, roles: [] }],
    ])
      assert.throws(() => mod(s, 1, action, { member, ...fields }), /protégé/, action + ' ' + member);
  }
  const s = init();
  for (const author of [0, 2]) {
    const id = say(s, author);
    assert.throws(() => mod(s, 1, 'delete-message', { id }), /protégé/);
    assert.throws(() => apply(s, 1, { type: 'delete', id }));
  }
  const id = say(s, 4);
  apply(s, 1, { type: 'delete', id });
  assert(!s.messages.some((m) => m.id === id));
  // Le fondateur garde la main sur tous.
  mod(s, 0, 'ban', { member: 1 });
  mod(s, 0, 'unban', { member: 1 });
  assert(!s.people[1].moderator && !snapshot(s, 1).staff, 'un bannissement retire le rôle pour de bon');
  assert.throws(() => mod(s, 0, 'ban', { member: 0 }));
  assert.throws(() => mod(s, 0, 'moderator', { member: 0, value: true }));
});

test('Escalade : ni rôle administrateur, ni rôle porté, ni champ glissé dans une requête', () => {
  const s = init();
  const boss = role(s, 'Chef', ['admin']),
    own = role(s, 'Équipe', ['invite']);
  apply(s, 3, { type: 'space-assign', server: club, member: 1, roles: [own] });
  assert.throws(() => mod(s, 1, 'role-assign', { server: club, member: 4, roles: [boss] }), /propriétaire/);
  assert.throws(() => mod(s, 1, 'role-save', { server: club, name: 'X', color: '#112233', permissions: ['admin'] }), /propriétaire/);
  assert.throws(() => mod(s, 1, 'role-save', { server: club, id: own, name: 'Équipe', color: '#112233', permissions: ['remove'] }), /porté/);
  assert.throws(() => mod(s, 1, 'role-delete', { server: club, id: own }), /porté/);
  assert.throws(() => mod(s, 1, 'role-delete', { server: club, id: boss }));
  assert.throws(() => mod(s, 1, 'remove', { server: club, member: 3 }), /propriétaire/i);
  // Un profil ou une préférence ne transporte aucun droit.
  apply(s, 4, {
    type: 'profile', name: 'Kai', status: 'online', avatar: 1,
    moderator: true, admin: true, hearts: 3, grants: ['og'],
  });
  assert(!s.people[4].moderator && !s.people[4].admin && !s.people[4].hearts && !s.people[4].grants);
  for (const op of [
    { type: 'moderate', action: 'constructor' },
    { type: 'moderate', action: '__proto__' },
    { type: 'moderate', action: ['ban'], member: 4 },
    { type: 'moderate', action: 'role', member: 1, value: true },
  ])
    for (const who of [0, 1, 4]) assert.throws(() => apply(s, who, op));
  // Un modérateur n'est pas exempté des politiques.
  mod(s, 0, 'policy', { key: 'posting', value: false });
  assert.throws(() => say(s, 1));
  mod(s, 0, 'moderator', { member: 1, value: false });
  assert.throws(() => mod(s, 1, 'ban', { member: 4 }), /administration/);
});

test('Une sanction du fondateur ne peut pas être levée par un modérateur', () => {
  const s = init();
  mod(s, 0, 'timeout', { member: 4, minutes: 60 });
  assert.throws(() => mod(s, 1, 'timeout', { member: 4, minutes: 0 }), /fondateur/);
  assert.throws(() => mod(s, 1, 'timeout', { member: 4, minutes: 10 }), /fondateur/);
  mod(s, 0, 'timeout', { member: 4, minutes: 0 });
  mod(s, 1, 'timeout', { member: 4, minutes: 10 });
  mod(s, 2, 'timeout', { member: 4, minutes: 0 });
  mod(s, 0, 'ban', { member: 4 });
  assert.throws(() => mod(s, 1, 'unban', { member: 4 }), /fondateur/);
  mod(s, 0, 'unban', { member: 4 });
  mod(s, 1, 'ban', { member: 4 });
  mod(s, 2, 'unban', { member: 4 });
  assert(!s.sanctions[4]);
  // Bannissement enregistré avant cette version : il vient forcément du fondateur.
  s.banned = { 4: 1 };
  assert.throws(() => mod(s, 1, 'unban', { member: 4 }), /fondateur/);
});

test('Vue limitée du modérateur, et lecture des salons sans messages privés ni groupes', () => {
  const s = init();
  apply(s, 3, { type: 'request', name: 'Kai' });
  apply(s, 4, { type: 'accept', member: 3 });
  const group = randomUUID();
  apply(s, 3, { type: 'group', id: group, name: 'Secret', members: [4] });
  say(s, 3, 'texte du groupe', group + '-main');
  const secret = randomUUID();
  apply(s, 3, { type: 'channel', server: club, id: secret, name: 'bureau', group: 1, access: [] });
  say(s, 3, 'texte réservé', secret);
  say(s, 4, 'Coucou les nuages');
  mod(s, 0, 'donations', { url: 'https://dons.exemple.fr/kumo', text: 'Merci' });
  const staff = snapshot(s, 1).staff;
  assert(!snapshot(s, 1).moderation && !snapshot(s, 4).staff && !snapshot(s, 0).staff);
  assert(!staff.spaces.some((x) => x.id === group));
  assert(!staff.history.some((e) => /dons|modérateur/i.test(e.description)));
  assert(!JSON.stringify(staff).includes('bureau') && !JSON.stringify(staff).includes('denied'));
  const read = (who, channel, more = {}) => admin.read(s, who, { kind: 'messages', channel, ...more });
  assert.equal(read(1, main).messages[0].text, 'Coucou les nuages');
  assert.equal(read(0, main, { query: 'NUAGES' }).messages.length, 1);
  assert.equal(read(0, secret).messages.length, 1);
  assert.throws(() => read(1, secret), /réservé/);
  for (const who of [0, 1])
    for (const channel of [group + '-main', model.dm(3, 4), 'inconnu', null]) assert.throws(() => read(who, channel));
  for (const who of [3, 4]) assert.throws(() => read(who, main), /administration/);
  assert.throws(() => mod(s, 0, 'delete-message', { id: s.messages.find((m) => m.channel === group + '-main').id }));
  assert(!JSON.stringify(snapshot(s, 0).moderation).includes('texte du groupe'));
});

test('Journal d’audit borné, consultable en entier par le fondateur', () => {
  const s = init();
  for (let i = 0; i < 450; i++) mod(s, 0, 'hearts', { member: 4, hearts: i % 4 });
  assert.equal(s.moderationLog.length, 400);
  assert.equal(snapshot(s, 0).moderation.history.length, 100);
  assert.equal(admin.read(s, 0, { kind: 'log' }).history.length, 400);
  assert.equal(admin.read(s, 1, { kind: 'log' }).history.length, 0);
});

test('Badges, cœurs, pseudo et lien de dons', () => {
  const s = init();
  const seen = () => snapshot(s, 3).people.find((p) => p.id === 4);
  mod(s, 0, 'grant', { member: 4, badge: 'og', value: true });
  assert(seen().ogAt && seen().grants.includes('og'));
  mod(s, 0, 'grant', { member: 4, badge: 'og', value: false });
  assert(!seen().ogAt && !seen().grants.length);
  assert.throws(() => mod(s, 0, 'grant', { member: 4, badge: 'admin', value: true }));
  mod(s, 0, 'hearts', { member: 4, hearts: 3 });
  assert.equal(seen().hearts, 3);
  assert.throws(() => mod(s, 0, 'hearts', { member: 4, hearts: 4 }));
  mod(s, 0, 'rename', { member: 4, name: 'Brume' });
  assert.equal(space(s, 'home-4').name, 'Chez Brume');
  assert.throws(() => mod(s, 0, 'rename', { member: 4, name: 'SORA' }), /déjà/);
  assert.throws(() => mod(s, 0, 'rename', { member: 4, name: '<b>' }));
  assert.deepEqual(snapshot(s, 4).donation, { url: '', text: '' });
  for (const url of ['http://dons.fr', 'javascript:alert(1)', 'https://a:b@dons.fr', 'https://localhost', 'dons.fr', 'https://' + 'a'.repeat(300) + '.fr'])
    assert.throws(() => mod(s, 0, 'donations', { url, text: '' }), url);
  assert.throws(() => mod(s, 0, 'donations', { url: '', text: 'x'.repeat(401) }));
  mod(s, 0, 'donations', { url: 'https://dons.exemple.fr/kumo', text: ' Merci ' });
  assert.deepEqual(snapshot(s, 4).donation, { url: 'https://dons.exemple.fr/kumo', text: 'Merci' });
});

test('Zone de danger : transfert et suppression par le seul propriétaire, sans reste', () => {
  const s = init();
  say(s, 4);
  apply(s, 3, { type: 'space-invite', server: club });
  for (const who of [0, 1, 4]) assert.throws(() => apply(s, who, { type: 'space-delete', server: club, name: 'Club' }), /propriétaire/);
  assert.throws(() => apply(s, 3, { type: 'space-delete', server: club, name: 'club' }), /exactement/);
  assert.throws(() => apply(s, 3, { type: 'space-delete', server: 'home-3', name: 'Chez Rin' }), /personnel/);
  assert.throws(() => apply(s, 3, { type: 'space-transfer', server: club, member: 3 }));
  apply(s, 3, { type: 'space-transfer', server: club, member: 4 });
  assert.equal(space(s).owner, 4);
  assert(!s.spaceInvites.length && s.spaceHistory[club][0].action === 'Propriété transférée');
  assert.throws(() => apply(s, 3, { type: 'space-delete', server: club, name: 'Club' }));
  apply(s, 4, { type: 'space-delete', server: club, name: 'Club' });
  assert(!space(s) && !s.spaceHistory[club] && !s.messages.some((m) => m.channel === main));
});

const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-admin-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'db.json');
};
const account = (name) => ({ name, email: name + '@example.test', password: 'mot-de-passe-' + name, langue: 'fr' });

test('Limite vocale tenue par le serveur, une place par personne', async (t) => {
  const service = createService(temp(t), { enabled: () => false }, () => true);
  const events = {};
  for (const [i, name] of ['Sora', 'Yuki', 'Nami'].entries()) {
    await service.request('s' + i, 'register', account(name));
    service.subscribe('s' + i, (e) => (events[i] ||= []).push(e));
  }
  const op = (i, value) => service.request('s' + i, 'state', { op: value });
  for (const i of [1, 2]) {
    await op(0, { type: 'request', name: ['Sora', 'Yuki', 'Nami'][i] });
    await op(i, { type: 'accept', member: 0 });
  }
  await op(0, { type: 'member', server: 'home-0', members: [1, 2] });
  const room = 'home-0-lounge';
  const edit = (limit) => ({ type: 'edit-channel', server: 'home-0', id: room, name: 'Lounge', limit });
  for (const bad of [-1, 100, 1.5, '2', null]) await assert.rejects(op(0, edit(bad)), /limite/);
  await assert.rejects(op(1, edit(1)), /Administration/);
  await op(0, edit(2));
  const voice = (id, kind = 'ping') => service.request(id, 'signal', { type: 'voice', kind, room });
  await voice('s0');
  await service.request('s0b', 'login', { name: 'Sora', password: account('Sora').password });
  await voice('s0b');
  await voice('s1');
  assert.deepEqual((await service.request('s2', 'signal', { type: 'voice-room', room })).data, { count: 2, limit: 2 });
  await assert.rejects(voice('s2'), /complet/);
  await assert.rejects(service.request('s2', 'signal', { type: 'voice', kind: 'sdp', room, to: 'x' }), /Rejoins/);
  assert(events[2].some((e) => e.type === 'voice-full' && e.room === room));
  await voice('s1');
  await voice('s1', 'leave');
  await voice('s2');
  // Sans la clé « limit », une ancienne interface ne touche pas au réglage.
  await op(0, { type: 'edit-channel', server: 'home-0', id: room, name: 'Salon' });
  assert.equal((await service.request('s0', 'state')).data.servers[0].channels.at(-1).limit, 2);
});

test('HTTP : rôle appliqué après redémarrage, sessions fermées, fichiers de langue servis', async (t) => {
  const file = temp(t);
  let service = createService(file, { enabled: () => false }, () => true);
  for (const [i, name] of ['Sora', 'Yuki', 'Nami'].entries()) await service.request('s' + i, 'register', account(name));
  await service.request('s0', 'state', { op: { type: 'moderate', action: 'moderator', member: 1, value: true } });
  service.close();
  service = createService(file, { enabled: () => false }, () => true);
  await service.request('y', 'login', { name: 'Yuki', password: account('Yuki').password });
  await service.request('n', 'login', { name: 'Nami', password: account('Nami').password });
  const mine = await service.request('y', 'state');
  assert(mine.data.staff && !mine.data.moderation);
  assert(!JSON.stringify(mine.data.staff).includes('@example.test'), 'aucune adresse e-mail');
  await assert.rejects(service.request('n', 'staff-read', { kind: 'log' }), /administration/);
  await service.request('y', 'state', { op: { type: 'moderate', action: 'ban', member: 2 } });
  assert(!service.has('n'));
  await assert.rejects(service.request('n2', 'login', { name: 'Nami', password: account('Nami').password }), /banni/);
  const server = makeServer(service, '127.0.0.1');
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  assert.equal((await fetch(base + '/lang/admin.js')).status, 200);
  assert.equal((await fetch(base + '/lang/..%2f..%2fservice.cjs')).status, 404);
  assert.equal((await fetch(base + '/api/staff-read', { method: 'POST', headers: { origin: base, 'content-type': 'application/json', 'x-kumo-version': require('./dist/version.json').version }, body: '{}' })).status, 401);
});

test('Six langues : chaque texte des pages de gestion est traduit', () => {
  const read = (name) => fs.readFileSync(path.join(__dirname, 'dist', name), 'utf8');
  const rows = new Map();
  // Un même libellé peut être traduit par n'importe quel fichier de lang/.
  const files = fs.readdirSync(path.join(__dirname, 'dist/lang')).map((name) => 'lang/' + name);
  for (const line of ['i18n.js', ...files].map(read).join('\n').split('\n')) {
    const row = line.split('|');
    if (row.length === 6 && row.every((x) => x.trim())) rows.set(row[0], row);
  }
  const used = new Set([...Object.values(model.community.rules), ...admin.grantable().map((b) => b.name)]);
  // T('…'), TR('…') et les deux branches d'un choix.
  for (const name of ['admin-ui.js', 'founder.js', 'space-settings.js', 'layout.js'])
    for (const m of read(name).matchAll(/\bTR?\(\s*(?:[^'()]*\? )?'([^'\n]+)'(?: : '([^'\n]+)')?/g))
      for (const text of [m[1], m[2]]) if (text) used.add(text);
  for (const [name, start] of [['spaces.js', 'const labels = {'], ['model.js', 'const events = {']]) {
    const source = read(name);
    const from = source.indexOf(start);
    for (const m of source.slice(from, source.indexOf('};', from)).matchAll(/: '([^']+)'/g)) used.add(m[1]);
  }
  assert(used.size > 250);
  assert.deepEqual([...used].filter((text) => !rows.has(text)), []);
  for (const text of used)
    for (const [slot] of text.matchAll(/\{\w+\}/g))
      assert(rows.get(text).every((x) => x.includes(slot)), text + ' perd ' + slot);
});

test('Rangs : cofondateur, admin et modérateur n’agissent que sur plus petit qu’eux', () => {
  const s = init();
  mod(s, 0, 'staff', { member: 1, value: 'cofounder' });
  mod(s, 1, 'staff', { member: 2, value: 'admin' });
  mod(s, 2, 'staff', { member: 3, value: 'moderator' });
  assert.deepEqual([0, 1, 2, 3, 4].map((id) => admin.power(s, id)), ['founder', 'cofounder', 'admin', 'moderator', '']);
  // Personne ne s'élève, ni ne touche à son égal ou à plus grand.
  assert.throws(() => mod(s, 1, 'staff', { member: 4, value: 'cofounder' }), /plus petit que le tien/);
  assert.throws(() => mod(s, 2, 'staff', { member: 4, value: 'admin' }), /plus petit que le tien/);
  assert.throws(() => mod(s, 3, 'staff', { member: 4, value: 'moderator' }), /fondateurs/);
  assert.throws(() => mod(s, 2, 'staff', { member: 2, value: '' }), /protégé/);
  for (const [who, member] of [[1, 0], [2, 1], [2, 0], [3, 2], [3, 1]])
    for (const [action, fields] of [['ban', {}], ['timeout', { minutes: 10 }], ['warn', { text: 'x' }], ['staff', { value: '' }]])
      assert.throws(() => mod(s, who, action, { member, ...fields }), undefined, who + ' ' + action + ' ' + member);
  for (const [action, fields] of [['kick', {}], ['clear-profile', {}], ['rename', { name: 'Zut' }], ['hearts', { hearts: 0 }], ['language', { langue: 'en' }]])
    assert.throws(() => mod(s, 1, action, { member: 0, ...fields }), /protégé/, action);
  // Le cofondateur voit et fait tout le reste ; l'admin non.
  const seen = (id) => snapshot(s, id);
  assert(seen(1).moderation && !seen(1).staff && !seen(2).moderation && seen(2).staff);
  assert.equal(seen(2).staff.powers.level, 'admin');
  assert(!seen(4).staff && !seen(4).moderation);
  mod(s, 1, 'policy', { key: 'slow', value: 5 });
  assert.throws(() => mod(s, 2, 'policy', { key: 'slow', value: 0 }), /fondateurs/);
  for (const action of ['donations', 'space-delete', 'space-transfer', 'space-join', 'permission', 'hearts'])
    assert.throws(() => mod(s, 2, action, { member: 4, server: club }), /fondateurs/, action);
  assert.throws(() => mod(s, 1, 'space-delete', { server: 'home-0', owner: 0, name: space(s, 'home-0').name }), /protégé/);
  // Bannir retire le rang.
  mod(s, 1, 'ban', { member: 2 });
  mod(s, 1, 'unban', { member: 2 });
  assert.equal(admin.power(s, 2), '');
});

test('Avertir, effacer, annoncer, entrer dans un serveur', () => {
  const s = init();
  mod(s, 1, 'warn', { member: 4, text: ' Doucement\nstp ' });
  assert.deepEqual(snapshot(s, 4).warnings.map((w) => w.text), ['Doucement stp']);
  assert.equal(snapshot(s, 3).warnings, undefined);
  assert.throws(() => mod(s, 1, 'warn', { member: 4, text: ' ' }));
  const old = say(s, 4), fresh = say(s, 4), other = say(s, 3);
  s.messages.find((m) => m.id === old).time -= 7200000;
  assert.throws(() => mod(s, 1, 'purge', { member: 4, hours: 1 }), /fondateurs/);
  mod(s, 0, 'purge', { member: 4, hours: 1 });
  const left = s.messages.map((m) => m.id);
  assert(left.includes(old) && left.includes(other) && !left.includes(fresh));
  mod(s, 0, 'broadcast', { text: 'Soirée jeux', tone: 'fete', hours: 24 });
  assert.equal(snapshot(s, 4).broadcast.text, 'Soirée jeux');
  s.broadcast.until = 1;
  assert.equal(snapshot(s, 4).broadcast, undefined);
  assert.throws(() => mod(s, 0, 'broadcast', { text: 'x', tone: 'rouge', hours: 24 }));
  mod(s, 0, 'broadcast', { text: '' });
  apply(s, 4, { type: 'space-create', id: '22222222-2222-4222-8222-222222222222', name: 'Ailleurs' });
  mod(s, 0, 'space-join', { server: '22222222-2222-4222-8222-222222222222' });
  assert(space(s, '22222222-2222-4222-8222-222222222222').members.includes(0));
});
