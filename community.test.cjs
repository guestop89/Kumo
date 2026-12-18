'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const { randomUUID, generateKeyPairSync } = require('node:crypto');
const { apply, addUser, initialState, snapshot } = require('./dist/model.js');
const { createService } = require('./service.cjs');
const { guard, pack } = require('./update.cjs');
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const provider = { enabled: () => false };
const account = (name) => ({ name, email: name + '@example.test', password: randomUUID(), langue: 'fr' });
function init() {
  const s = initialState();
  for (const name of ['Sora', 'Yuki', 'Nami']) addUser(s, name);
  return s;
}
test('Inscription avec langue et e-mail. Aucun accès au chat avant régularisation des anciens comptes', async (t) => {
  const file = path.join(temp(t), 'db'),
    user = account('Mina');
  const service = createService(file, provider);
  await assert.rejects(service.request('x', 'register', { ...user, email: '' }), /e-mail/);
  await assert.rejects(service.request('x', 'register', { ...user, langue: undefined }), /langue/);
  await assert.rejects(service.request('x', 'register', { ...user, langue: 'ADMIN' }), /langue/);
  await service.request('x', 'register', user);
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete old.credentials[0].email;
  delete old.state.people[0].createdAt;
  fs.writeFileSync(file, JSON.stringify(old));
  const revived = createService(file, provider);
  const { data } = await revived.request('x', 'login', user);
  assert(data.needsEmail);
  assert(!data.people && !data.servers && !data.messages && !data.moderation);
  assert.equal(revived.user('x'), undefined);
  await assert.rejects(
    revived.request('x', 'state', { op: { type: 'post', text: 'bonjour', channel: 'home-0-main' } }),
  );
  await revived.request('x', 'email-change', user);
  const next = await revived.request('x', 'state');
  assert.equal(next.data.people[0].createdAt, null);
  assert(next.data.people[0].trackedAt && next.data.moderation);
});
test('ID et date immuables, rôle protégé, notes et préférences privées, visibilité de présence', () => {
  const s = init();
  const date = s.people[1].createdAt;
  apply(s, 0, { type: 'request', name: 'Yuki' });
  apply(s, 1, { type: 'accept', member: 0 });
  apply(s, 1, {
    type: 'profile',
    id: 77,
    name: 'Nuit',
    status: 'online',
    langue: 'en',
    bio: 'Salut',
    activity: 'Au café',
    avatar: 2,
    admin: true,
    createdAt: 1234,
  });
  apply(s, 1, { type: 'note', member: 0, text: 'Secret du carnet' });
  apply(s, 1, { type: 'preferences', values: { shareActivity: false, showOnline: false } });
  const own = snapshot(s, 1),
    owner = snapshot(s, 0),
    profile = owner.people.find((p) => p.id === 1);
  assert.equal(profile.name, 'Nuit');
  assert.equal(profile.langue, 'en');
  assert.equal(profile.createdAt, date);
  assert.equal(profile.status, 'offline');
  assert.equal(profile.activity, '');
  assert(!profile.admin && !own.moderation);
  assert.equal(own.settings.notes[0], 'Secret du carnet');
  assert(!JSON.stringify(owner).includes('Secret du carnet'));
  assert.throws(() => apply(s, 1, { type: 'preferences', values: { admin: true } }));
  assert.throws(() =>
    apply(s, 1, {
      type: 'profile',
      name: 'Nuit',
      avatar: 1,
      status: 'online',
      photo: 'data:image/svg+xml;base64,dGVzdA==',
    }),
  );
});
test('Les favoris suivent les amitiés et le blocage coupe les demandes dans les deux sens', () => {
  const s = init();
  apply(s, 0, { type: 'request', name: 'Yuki' });
  apply(s, 1, { type: 'accept', member: 0 });
  apply(s, 0, { type: 'favorite', member: 1, favorite: true });
  assert.deepEqual(snapshot(s, 0).settings.favorites, [1]);
  apply(s, 1, { type: 'block', member: 0, blocked: true });
  assert.equal(s.relationships.length, 0);
  assert.deepEqual(snapshot(s, 0).settings.favorites, []);
  assert.throws(() => apply(s, 0, { type: 'request', name: 'Yuki' }));
  assert.throws(() => apply(s, 1, { type: 'request', name: 'Sora' }));
  apply(s, 1, { type: 'block', member: 0, blocked: false });
  apply(s, 1, { type: 'preferences', values: { friendRequests: false } });
  assert.throws(() => apply(s, 0, { type: 'request', name: 'Yuki' }));
});
test('Délégation contrôlée des rôles et badges décoratifs, révocation, journal et interdiction de bannir le fondateur', () => {
  const s = init();
  const moderate = (who, action, values) => apply(s, who, { type: 'moderate', action, ...values });
  assert.throws(() => moderate(1, 'role', { member: 1, value: true }));
  moderate(0, 'role', { member: 1, value: true });
  assert(snapshot(s, 1).moderation);
  assert.throws(() => moderate(1, 'role', { member: 2, value: true }));
  assert.throws(() => moderate(1, 'ban', { member: 0 }));
  assert.throws(() => moderate(1, 'badge-create', { name: 'ADMIN', color: '#ffffff' }));
  moderate(1, 'badge-create', { name: 'Testeur', color: '#5577ee' });
  moderate(1, 'assign', { member: 2, value: true, badge: s.badges[0].id });
  assert.equal(s.people[2].badges.length, 1);
  assert(!snapshot(s, 2).moderation);
  moderate(1, 'badge-delete', { badge: s.badges[0].id });
  assert.equal(s.people[2].badges.length, 0);
  moderate(0, 'role', { member: 1, value: false });
  assert.throws(() => moderate(1, 'kick', { member: 2 }));
  assert(!snapshot(s, 1).moderation);
  assert.equal(snapshot(s, 0).moderation.history.length, 5);
});
test('Bannissement durable et déconnexion immédiate. Le changement de mot de passe coupe les autres sessions', async (t) => {
  const file = path.join(temp(t), 'db'),
    a = account('Aube'),
    b = account('Lune');
  const svc = createService(file, provider);
  await svc.request('a', 'register', a);
  await svc.request('b', 'register', b);
  await svc.request('c', 'login', b);
  const password = randomUUID();
  await svc.request('b', 'password-change', { current: b.password, password });
  assert(!svc.has('c') && svc.has('b'));
  b.password = password;
  await svc.request('c', 'login', b);
  await svc.request('a', 'state', { op: { type: 'moderate', action: 'ban', member: 1 } });
  assert(!svc.has('b') && !svc.has('c'));
  const next = createService(file, provider);
  await assert.rejects(next.request('b', 'login', b), /banni/);
  await assert.rejects(next.request('d', 'register', { ...b, name: 'Autre' }));
  await next.request('a', 'login', a);
  await next.request('a', 'state', { op: { type: 'moderate', action: 'unban', member: 1 } });
  assert.equal((await next.request('b', 'login', b)).data.who, 1);
});
test('Mise à jour obligatoire après détection vérifiée, même hors ligne, et refus d’une fausse signature', async (t) => {
  const root = temp(t),
    dir = path.join(root, 'app'),
    source = path.join(root, 'feed'),
    cache = path.join(root, 'required');
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  fs.mkdirSync(path.join(dir, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'dist/version.json'), '{"version":"0.3.0"}');
  fs.writeFileSync(path.join(dir, 'release.pub'), publicKey.export({ format: 'pem', type: 'spki' }));
  const packet = pack(__dirname, privateKey);
  let count = 0;
  const gate = guard(dir, source, cache, () => count++);
  fs.writeFileSync(source, JSON.stringify({ ...packet, payload: packet.payload + ' ' }));
  await assert.rejects(gate.inspect(), /signature/);
  assert(!gate.required() && !fs.existsSync(cache));
  fs.writeFileSync(source, JSON.stringify(packet));
  await Promise.all([gate.inspect(), gate.inspect()]);
  assert(gate.required());
  assert.equal(count, 1);
  fs.rmSync(source);
  const offline = guard(dir, source, cache);
  assert((await offline.inspect()).available);
  assert((await offline.apply()).available);
  assert(!(await guard(dir, source, cache).inspect()).available);
});

test('Les règles globales ferment les inscriptions, persistent et préservent les comptes existants', async (t) => {
  const file = path.join(temp(t), 'db');
  const founder = account('Gris');
  const guest = account('Vert');
  const host = createService(file, provider);
  await host.request('root', 'register', founder);
  await host.request('root', 'state', {
    op: { type: 'moderate', action: 'policy', key: 'registrations', value: false },
  });
  const next = createService(file, provider);
  await assert.rejects(next.request('guest', 'registration-code', guest), /inscriptions sont fermées/);
  await assert.rejects(next.request('guest', 'register', guest), /inscriptions sont fermées/);
  const own = (await next.request('root', 'login', founder)).data;
  assert.equal(own.moderation.policy.registrations, false);
  await next.request('root', 'state', {
    op: { type: 'moderate', action: 'policy', key: 'registrations', value: true },
  });
  const user = (await next.request('guest', 'register', guest)).data;
  assert(!user.moderation && !user.policy);
  assert.equal(user.settings.shareActivity, false);
});

test('Les restrictions sont appliquées aux opérations réelles, y compris les anciennes créations de serveurs', () => {
  const s = init();
  const policy = (key, value, who = 0) => apply(s, who, { type: 'moderate', action: 'policy', key, value });
  assert.throws(() => policy('posting', false, 1));
  assert.throws(() => policy('__proto__', true));
  assert.throws(() => policy('groups', 0));
  assert.throws(() => policy('slow', 86400));
  const post = { type: 'post', channel: 'home-1-main', text: 'Salut' };
  apply(s, 1, post);
  const id = s.messages[0].id;
  for (const [key, attempts] of [
    ['requests', [{ type: 'request', name: 'Sora' }]],
    [
      'invitations',
      [{ type: 'member' }, { type: 'space-join' }, { type: 'space-invite' }, { type: 'group', members: [0] }],
    ],
    ['servers', [{ type: 'server' }, { type: 'space-create' }]],
    ['groups', [{ type: 'group' }]],
    ['posting', [post, { type: 'edit', id, text: 'Remplacement' }, { type: 'pin', id }]],
    ['polls', [{ type: 'poll', channel: post.channel }]],
    ['reactions', [{ type: 'react', id, emoji: '👍' }]],
    ['images', [{ ...post, image: { url: 'data:image/png;base64,QQ==' } }]],
  ]) {
    policy(key, false);
    for (const op of attempts) assert.throws(() => apply(s, 1, op), /désactivée par l’administration/);
    policy(key, true);
  }
  policy('slow', 60);
  apply(s, 1, post);
  apply(s, 1, { type: 'delete', id: s.messages.at(-1).id });
  assert.throws(() => apply(s, 1, { ...post, channel: 'home-1-music' }), /Mode lent/);
  apply(s, 2, { ...post, channel: 'home-2-main' });
  policy('slow', 0);
  apply(s, 1, post);
  assert(snapshot(s, 0).moderation.history.some((entry) => entry.description.includes('Mode lent')));
});

test('La suspension temporaire bloque uniquement les échanges écrits et protège les comptes administrateurs', () => {
  const s = init();
  const timeout = (member, minutes) => apply(s, 0, { type: 'moderate', action: 'timeout', member, minutes });
  const post = { type: 'post', channel: 'home-1-main', text: 'Salut' };
  assert.throws(() => timeout(0, 10));
  assert.throws(() => timeout(1, -1));
  timeout(1, 60);
  assert.throws(() => apply(s, 1, post), /suspendu/);
  assert.throws(() => apply(s, 1, { ...post, channel: 'dm-0-1' }), /suspendu/);
  assert(snapshot(s, 0).moderation.members[1].until > Date.now());
  apply(s, 1, { type: 'note', member: 1, text: 'privée' });
  timeout(1, 0);
  apply(s, 1, post);
  timeout(1, 10);
  s.timeouts[1] = Date.now() - 10;
  apply(s, 1, post);
  timeout(1, 10);
  apply(s, 0, { type: 'moderate', action: 'role', member: 1, value: true });
  assert.throws(() => timeout(1, 10));
  assert.throws(() => apply(s, 1, { type: 'moderate', action: 'language', member: 0, langue: 'en' }));
  assert(!s.timeouts[1]);
  assert(!JSON.stringify(snapshot(s, 0)).includes('privée'));
});

test('Gestion d’un espace sans accès supplémentaire aux codes, aux salons ou aux messages', () => {
  const s = init();
  const post = { type: 'post', channel: 'home-1-main', text: 'uniquement chez Yuki' };
  const server = 'home-1';
  const moderate = (action, value) => apply(s, 0, { type: 'moderate', action, server, value });
  apply(s, 1, post);
  apply(s, 1, { type: 'space-invite', server });
  const code = s.spaceInvites[0].code;
  const admin = snapshot(s, 0);
  assert(!JSON.stringify(admin).includes(code));
  assert(!JSON.stringify(admin).includes(post.text));
  assert(admin.moderation.spaces.find((room) => room.id === server).invite);
  moderate('revoke-invites');
  assert.throws(() => apply(s, 2, { type: 'space-join', code }));
  assert.throws(() => apply(s, 1, { type: 'moderate', action: 'read-only', server, value: true }));
  moderate('read-only', true);
  assert.throws(() => apply(s, 1, post), /lecture seule/);
  apply(s, 2, { ...post, channel: 'home-2-main' });
  moderate('read-only', false);
  apply(s, 1, post);
});
