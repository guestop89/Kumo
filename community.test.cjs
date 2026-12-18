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
