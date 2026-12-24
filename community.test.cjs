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
  s.founderVerified = true;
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
  assert(next.data.people[0].trackedAt && !next.data.moderation);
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
test('Aucune délégation ADMIN, même par le fondateur, et badges décoratifs sans pouvoir', () => {
  const s = init();
  const moderate = (who, action, values) => apply(s, who, { type: 'moderate', action, ...values });
  for (const who of [0,1]) assert.throws(() => moderate(who,'role',{ member:1, value:true }));
  assert.throws(() => moderate(0,'badge-create',{ name:'ADMIN', color:'#ffffff' }));
  moderate(0,'badge-create',{name:'Testeur',color:'#5577ee'});
  moderate(0,'assign',{member:2,value:true,badge:s.badges[0].id});
  assert.equal(s.people[2].badges.length,1);
  assert(!snapshot(s,2).moderation);
  moderate(0,'badge-delete',{badge:s.badges[0].id});
  assert.equal(s.people[2].badges.length,0);
  assert.equal(snapshot(s,0).moderation.history.length,3);
});
test('Une installation neuve ou ancienne ne confère aucun privilège au premier inscrit', async (t) => {
  const file = path.join(temp(t),'db'), a = account('Lune');
  const service = createService(file,provider);
  const {data} = await service.request('a','register',{...a,admin:true,founderVerified:true});
  assert(!data.moderation && !data.people[0].admin && !service.isFounder('a'));
  const old = JSON.parse(fs.readFileSync(file));
  old.state.people[0].admin = old.state.founderVerified = true;
  fs.writeFileSync(file,JSON.stringify(old));
  fs.writeFileSync(file+'.owner', 'invalid');
  const again = createService(file,provider);
  const view = await again.request('a','login',a);
  assert(!view.data.moderation && !view.data.people[0].admin && !again.isFounder('a'));
  await assert.rejects(again.request('a','state',{op:{type:'moderate',action:'policy',key:'posting',value:false}}));
});
test('Bannissement durable et déconnexion immédiate. Le changement de mot de passe coupe les autres sessions', async (t) => {
  const file = path.join(temp(t), 'db'),
    a = account('Aube'),
    b = account('Lune');
  const svc = createService(file, provider, () => true);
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
  const next = createService(file, provider, () => true);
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
  const host = createService(file, provider, () => true);
  await host.request('root', 'register', founder);
  await host.request('root', 'state', {
    op: { type: 'moderate', action: 'policy', key: 'registrations', value: false },
  });
  const next = createService(file, provider, () => true);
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
  assert.throws(() => timeout(0, 10));
  assert.throws(() => apply(s, 1, { type: 'moderate', action: 'language', member: 0, langue: 'en' }));
  assert(s.timeouts[1]);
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

const achievements = require('./dist/badges.js');
const community = require('./dist/community.js');

test('Ancienneté précise aux fins de mois, années bissextiles et anciens comptes', () => {
  const age = (first, now) => achievements.ageInfo({ createdAt: Date.parse(first) }, Date.parse(now));
  const monthEnd = age('2024-01-31T12:00Z', '2024-03-01T12:00Z');
  assert.equal(monthEnd.duration, '1 mois · 1 jour');
  const leap = age('2024-02-29T12:00Z', '2025-02-28T12:00Z');
  assert.equal(leap.duration, '1 an · 0 mois · 0 jours');
  assert.equal(leap.progress, 0);
  assert.equal(age('2024-02-29T12:00Z', '2025-02-28T11:59Z').years, 0);
  const old = { trackedAt: Date.parse('2023-12-01'), langue: 'fr', badges: [] };
  assert.match(achievements.ageInfo(old).duration, /^Au moins/);
  const unknown = achievements.catalog(old, [], community.languages);
  assert(!unknown[0].at && !unknown[1].at);
});

test('Les badges proviennent des opérations réussies, sans compter les messages privés ni publier les compteurs', () => {
  const s = init();
  const post = { type: 'post', channel: 'home-1-main', text: 'Bonjour' };
  const mockPhoto = 'data:image/png;base64,QQ==';
  const user = s.people[1];
  const begin = Date.now();
  assert.throws(() => apply(s, 1, { ...post, text: '' }));
  achievements.record(user, { type: 'post', channel: 'dm-0-1' });
  assert.equal(user.posts, undefined);
  apply(s, 1, {
    type: 'profile',
    name: user.name,
    avatar: user.avatar,
    status: 'online',
    langue: 'ja',
    bio: 'Bonjour',
    photo: mockPhoto,
    banner: mockPhoto,
    earned: { hundred: 42 },
    posts: 99,
    langueAt: 123,
  });
  assert(user.earned.portrait >= begin && !user.earned.hundred);
  assert(user.langueAt >= begin);
  const langueAt = user.langueAt;
  apply(s, 1, { type: 'profile', name: user.name, avatar: user.avatar, status: 'online', langue: 'ja' });
  assert.equal(user.langueAt, langueAt);
  apply(s, 1, { type: 'space-create', id: randomUUID(), name: 'Salon fictif' });
  apply(s, 1, { type: 'group', id: randomUUID(), name: 'Groupe fictif' });
  apply(s, 1, { type: 'channel', group: 2, id: randomUUID(), server: 'home-1', name: 'Vocal' });
  apply(s, 1, { type: 'poll', channel: post.channel, text: 'Thé ?', options: ['Oui', 'Non'] });
  for (let n = 0; n < 10; n++) apply(s, 1, post);
  const ten = user.earned.ten;
  assert(ten && !user.earned.hundred);
  const list = (p) => achievements.catalog(p, [], community.languages);
  assert.equal(list(user).find((b) => b.id === 'hundred').progress, 0.1);
  for (let n = 10; n < 103; n++) apply(s, 1, post);
  assert.equal(ten, user.earned.ten);
  assert.equal(user.posts, 100);
  assert.equal(list(user).filter((b) => b.owned).length, 9);
  apply(s, 0, { type: 'request', name: user.name });
  apply(s, 1, { type: 'accept', member: 0 });
  const guest = snapshot(s, 0).people.find((u) => u.id === 1);
  assert.equal(guest.posts, undefined);
  assert.equal(guest.earned.hundred, user.earned.hundred);
  assert.equal(snapshot(s, 1).people.find((u) => u.id === 1).posts, 100);
});

test('Badges personnalisés et rôle Kumo conservent leur date jusqu’au retrait', () => {
  const s = init();
  const mod = (action, opts = {}) => apply(s, 0, { type: 'moderate', action, member: 1, ...opts });
  const fields = { color: '#334577', description: 'Animation de la communauté' };
  assert.throws(() => mod('badge-create', { ...fields, name: 'Architecte' }));
  assert.throws(() => mod('badge-create', { ...fields, name: 'Mod', description: 'A'.repeat(161) }));
  mod('badge-create', { ...fields, name: 'Accueil' });
  const badge = s.badges[0].id,
    p = s.people[1];
  mod('assign', { badge, value: true });
  const at = p.earned[badge];
  assert(at);
  mod('badge-edit', { badge, name: 'Bienvenue', color: fields.color });
  mod('assign', { badge, value: true });
  assert.equal(p.earned[badge], at);
  assert.equal(s.badges[0].description, fields.description);
  mod('assign', { badge, value: false });
  assert(!p.earned[badge]);
  mod('assign', { badge, value: true });
  mod('badge-delete', { badge });
  assert(!p.earned[badge]);
  assert.throws(() => mod('role', { value: true }));
  assert(!p.adminAt);
});

test('Restrictions individuelles et globales, présence, profil et mode lent local', () => {
  const s = init();
  const mod = (action, opts = {}) => apply(s, 0, { type: 'moderate', action, member: 1, ...opts });
  const deny = (key, value = false) => mod('permission', { key, value });
  const profile = { type: 'profile', status: 'online', avatar: 1, name: 'Yuki', bio: 'Bonjour' };
  const post = { type: 'post', channel: 'home-1-main', text: 'Salut' };
  apply(s, 1, profile);
  apply(s, 1, post);
  for (const [key, op] of [
    ['profiles', { ...profile, bio: 'modifiée' }],
    ['posting', post],
    ['pins', { type: 'pin', id: s.messages[0].id }],
    ['direct', { ...post, channel: 'dm-1-2' }],
    ['sounds', { type: 'sound-add' }],
    ['channels', { type: 'space-category' }],
  ]) {
    deny(key);
    assert.throws(() => apply(s, 1, op), /désactivée par l’administration/);
    if (key === 'profiles') apply(s, 1, { ...profile, status: 'offline' });
    deny(key, true);
  }
  deny('activity');
  assert.equal(snapshot(s, 1).activityAllowed, false);
  assert.equal(snapshot(s, 2).activityAllowed, true);
  mod('policy', { key: 'activity', value: false });
  deny('activity', true);
  assert.equal(snapshot(s, 1).activityAllowed, false);
  assert.equal(snapshot(s, 0).activityAllowed, true);
  mod('clear-field', { key: 'bio' });
  assert.equal(s.people[1].bio, '');
  assert.throws(() => mod('clear-field', { key: 'name' }));
  assert.throws(() => deny('__proto__'));
  assert.throws(() => mod('permission', { member: 0, key: 'posting', value: false }));
  assert.throws(() => mod('space-slow', { server: 'home-1', value: 21 }));
  mod('space-slow', { server: 'home-1', value: 15 });
  apply(s, 1, post);
  assert.throws(() => apply(s, 1, { ...post, channel: 'home-1-share' }), /Mode lent de cet espace/);
  const server = randomUUID();
  apply(s, 1, { type: 'group', id: server, name: 'Ailleurs' });
  apply(s, 1, { ...post, channel: server + '-main' });
  mod('space-slow', { server: 'home-1', value: 0 });
  apply(s, 1, post);
});

test('Console Kumo strictement limitée aux opérations prévues, sans contournement de la révocation', () => {
  const s = init();
  const parse = (text, who = 0) => community.command(snapshot(s, who).moderation, text, who);
  const run = (text, who = 0) => apply(s, who, { type: 'moderate', ...parse(text, who) });
  assert.throws(() => run('/admin @yuki on'));
  assert(!snapshot(s, 1).moderation);
  assert.equal(parse('/compte K-000001').member, 1);
  assert.throws(() => parse('/admin @Nami on', 1));
  assert.throws(() => parse('/bannir @Sora', 1));
  for (const bad of [
    '/admin @Nami on extra',
    '/admin @Nami 1',
    '/bannir @Inconnue',
    '/suspendre @Nami -1',
    '/lent 180',
    '/shell',
    '/regle constructor off',
    '/compte @Nami;',
  ])
    assert.throws(() => parse(bad));
  run('/langue @Nami en');
  assert.equal(s.people[2].langue, 'en');
  run('/interdire @Nami activity');
  assert.equal(snapshot(s, 2).activityAllowed, false);
  run('/autoriser @Nami activity');
  assert.equal(snapshot(s, 2).activityAllowed, true);
  assert.throws(() => parse('/autoriser @Nami registrations'));
  run('/regle posting off');
  assert.equal(s.policy.posting, false);
  run('/suspendre @Nami 10');
  assert(s.timeouts[2] > Date.now());
  const pending = parse('/bannir @Nami');
  assert.throws(() => run('/admin K-000001 off'));
  assert.throws(() => apply(s, 1, { type: 'moderate', ...pending }), /administration/);
  assert(!s.banned?.[2]);
});

test('Identité et transfert de propriété sans adhésion implicite, avec révocation des codes et levée des limites vocales', () => {
  const s = init(),
    server = randomUUID();
  apply(s, 1, { type: 'space-create', id: server, name: 'Avant' });
  const room = s.servers.find((x) => x.id === server);
  const moderate = (action, opts = {}, who = 0) =>
    apply(s, who, { type: 'moderate', action, server, owner: 1, ...opts });
  const fields = { name: 'Après', color: '#b3b4ff' };
  assert.throws(() => moderate('space-identity', fields, 1));
  assert.throws(() => moderate('space-identity', { ...fields, color: 'var(--accent)' }));
  assert.throws(() => moderate('space-identity', { ...fields, name: 'x'.repeat(33) }));
  assert.equal(room.name, 'Avant');
  moderate('space-identity', fields);
  assert.equal(room.name, fields.name);
  assert.equal(room.color, fields.color);
  assert(room.customName);
  assert.equal(snapshot(s, 0).moderation.spaces.find((x) => x.id === server).color, fields.color);
  assert.throws(() => moderate('space-transfer', { member: 2 }));
  apply(s, 1, { type: 'space-invite', server });
  apply(s, 2, { type: 'space-join', code: s.spaceInvites[0].code });
  apply(s, 1, { type: 'space-voice', member: 2, server, limit: 'mute', enabled: true });
  apply(s, 1, { type: 'space-voice', member: 2, server, limit: 'deaf', enabled: true });
  apply(s, 1, { type: 'post', channel: server + '-main', text: 'Contenu confidentiel du serveur' });
  assert.throws(() => moderate('space-transfer', { owner: 0, member: 2 }));
  assert.throws(() => moderate('space-transfer', { server: 'home-1', member: 2 }), /personnel/);
  assert.throws(() => moderate('role', { member: 2, value: true }));
  assert.throws(() => moderate('space-transfer', { member: 2 }, 2));
  assert.throws(() => moderate('role', { member: 2, value: false }));
  moderate('space-transfer', { member: 2 });
  assert.equal(room.owner, 2);
  assert.deepEqual(room.members, [1, 2]);
  assert(!room.voiceLimits[2]);
  assert.equal(s.spaceInvites.length, 0);
  const admin = snapshot(s, 0);
  assert.equal(admin.moderation.history[0].target, 2);
  assert.match(admin.moderation.history[0].description, /Transfert/);
  assert(!admin.servers.some((x) => x.id === server));
  assert(!JSON.stringify(admin).includes('Contenu confidentiel du serveur'));
  assert.throws(() => moderate('space-identity', fields), /propriétaire a changé/);
  assert.throws(() => moderate('role', { member: 1, value: true }));
  assert.throws(() => moderate('role', { member: 2, value: true }));
  assert.throws(() => moderate('space-identity', { ...fields, owner: 2 }, 1), /administration/);
});
