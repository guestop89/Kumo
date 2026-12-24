'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { addUser, initialState, apply, snapshot, mayRead } = require('./dist/model.js');
const { templates } = require('./dist/spaces-model.js');

function fixture() {
  const state = initialState();
  state.founderVerified = true;
  for (const name of ['Orion', 'Opale', 'Plume', 'Nuage']) addUser(state, name);
  const server = crypto.randomUUID();
  const send = (who, type, fields = {}) => apply(state, who, { type, server, ...fields });
  const read = (who) => snapshot(state, who);
  const create = (fields = {}) => {
    send(1, 'space-create', { id: server, name: 'Le jardin', ...fields });
    return state.servers.find((s) => s.id === server);
  };
  const issue = (options = {}) => {
    send(1, 'space-invite', options);
    return read(1).spaceInvites[0].code;
  };
  return { state, server, send, read, create, issue };
}

test('Assistant de serveur. Chaque modèle produit des salons indépendants et un espace sur invitation', () => {
  const { state, send, read } = fixture();
  const ids = new Set();
  for (const t of templates) {
    for (const audience of ['friends', 'community', 'later']) {
      const id = crypto.randomUUID();
      send(1, 'space-create', {
        id,
        template: t.id,
        audience,
        name: t.label,
        owner: 3,
        members: [2],
        channels: [],
      });
      const s = state.servers.find((s) => s.id === id);
      assert.equal(s.owner, 1);
      assert.deepEqual(s.members, [1]);
      assert(s.channels.some((c) => c.id === id + '-main' && c.group === 1));
      assert(s.channels.some((c) => c.group === 2));
      assert.equal(s.channels.filter((c) => c.group === 0).length, audience === 'community' ? 2 : 0);
      assert.equal(
        s.channels.some((c) => c.name === 'souvenirs'),
        audience === 'friends',
      );
      for (const c of s.channels) {
        assert(!ids.has(c.id));
        ids.add(c.id);
        assert.equal(mayRead(state, 1, c.id, c.group === 2), true);
        assert.equal(mayRead(state, 2, c.id, c.group === 2), false);
      }
    }
  }
  assert.equal(read(2).servers.length, 1);
});

test('Images et paramètres de serveur. Les choix sont validés avant modification', () => {
  const { state, send, create } = fixture();
  const before = structuredClone(state);
  for (const fields of [
    { template: 'inventé' },
    { audience: 'open' },
    { name: '  ' },
    { id: 'dm-0-1' },
    { emblem: '__proto__' },
    { photo: 'javascript:invalid' },
    { photo: 'data:image/svg+xml;base64,aGk=' },
    { photo: 'data:image/png;base64,' + 'A'.repeat(160001) },
  ])
    assert.throws(() => create(fields));
  assert.deepEqual(state, before);
  const photo =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==';
  const s = create({ photo });
  assert.equal(s.photo, photo);
  const changes = { design: 'ribbon', description: 'Musique', name: 'Le patio', photo: '' };
  assert.throws(() => send(2, 'space-settings', changes));
  assert.throws(() => send(1, 'space-settings', { ...changes, photo: 'https://example.test/' }));
  assert.equal(s.name, 'Le jardin');
  assert.equal(s.photo, photo);
  send(1, 'space-settings', changes);
  assert.equal(s.photo, '');
  assert.equal(s.design, 'ribbon');
  assert.equal(s.description, 'Musique');
  assert.throws(() => send(1, 'space-settings', { ...changes, design: 'bad' }));
});

test('Invitation. Seul le propriétaire voit et révoque le code, la révocation préserve les accès déjà accordés', () => {
  const { server, state, send, read, create, issue } = fixture();
  create();
  const channel = server + '-main';
  send(1, 'post', { text: 'Bienvenue', channel });
  assert.throws(() => send(2, 'space-invite'));
  assert.throws(() => issue({ hours: 0 }));
  assert.throws(() => issue({ limit: -1 }));
  const code = issue({ hours: 24, limit: 5 });
  assert(!JSON.stringify(read(0)).includes(code));
  assert(!JSON.stringify(read(2)).includes(code));
  assert.throws(() => issue());
  send(2, 'space-join', { code: code.toLowerCase().replaceAll('-', ' ') });
  assert.equal(read(2).joinedSpace, server);
  assert.equal(read(2).messages[0].text, 'Bienvenue');
  assert(!JSON.stringify(read(2)).includes(code));
  assert.throws(() => send(2, 'space-revoke', { code }));
  assert.throws(() => send(2, 'space-invite'));
  assert.throws(() => send(2, 'space-join', { code }));
  assert.equal(read(1).spaceInvites[0].uses, 1);
  send(1, 'space-revoke', { code });
  assert.throws(() => send(3, 'space-join', { code }));
  assert.equal(mayRead(state, 2, channel), true);
  assert.equal(mayRead(state, 3, channel), false);
  assert.equal(read(3).messages.length, 0);
  const fresh = issue();
  assert.notEqual(fresh, code);
  assert.throws(() => send(1, 'space-revoke', { code }));
  send(3, 'space-join', { code: fresh });
});

test('Invitation. Échéance, quota et absence de génération en groupe privé', () => {
  const { state, send, read, create, issue } = fixture();
  create();
  const expired = issue({ hours: 1 });
  state.spaceInvites[0].expiresAt = Date.now() - 1;
  assert.equal(read(1).spaceInvites.length, 0);
  assert.throws(() => send(2, 'space-join', { code: expired }));
  const code = issue({ limit: 1 });
  send(2, 'space-join', { code });
  assert.throws(() => send(3, 'space-join', { code }));
  assert.equal(read(1).spaceInvites.length, 0);
  const id = crypto.randomUUID();
  send(1, 'group', { id, name: 'Privé' });
  assert.throws(() => send(1, 'space-invite', { server: id }));
});

test('Invitation. Exclusion, réadmission directe et changement de propriétaire', () => {
  const { server, send, read, create, issue } = fixture();
  const s = create();
  const code = issue();
  send(2, 'space-join', { code });
  send(2, 'leave-space');
  assert.equal(read(2).joinedSpace, null);
  send(2, 'space-join', { code });
  send(1, 'remove-member', { member: 2 });
  assert.throws(() => send(2, 'space-join', { code }));
  send(1, 'space-revoke', { code });
  const next = issue();
  assert.throws(() => send(2, 'space-join', { code: next }));
  send(1, 'request', { name: 'Plume' });
  send(2, 'accept', { member: 1 });
  send(1, 'member', { member: 2 });
  send(2, 'leave-space');
  send(2, 'space-join', { code: next });
  send(1, 'leave-space', { nextOwner: 2 });
  assert.equal(s.owner, 2);
  assert.equal(read(2).spaceInvites.length, 0);
  assert.throws(() => send(3, 'space-join', { code: next }));
  send(2, 'space-invite');
  send(2, 'leave-space', { nextOwner: null });
  assert.equal(read(2).spaceInvites.length, 0);
  assert(!read(2).servers.some((s) => s.id === server));
});

test('Les décisions de modération empêchent de revenir par invitation', () => {
  const { send, create, issue } = fixture();
  create();
  const code = issue();
  send(2, 'space-join', { code });
  send(0, 'moderate', { action: 'remove', member: 2 });
  assert.throws(() => send(2, 'space-join', { code }));
  send(0, 'moderate', { action: 'ban', member: 3 });
  assert.throws(() => send(3, 'space-join', { code }));
  send(0, 'moderate', { action: 'ban', member: 1 });
  assert.throws(() => send(0, 'space-join', { code }));
});

function staff() {
  const ctx = fixture();
  const { send, create, issue } = ctx;
  const s = create({ template: 'study' });
  const code = issue();
  for (const id of [2, 3]) send(id, 'space-join', { code });
  const role = (name, permissions = []) => {
    send(1, 'space-role', { name, permissions, color: '#123456' });
    return s.roles.at(-1).id;
  };
  const assign = (member, ...roles) => send(1, 'space-assign', { member, roles });
  return { ...ctx, role, assign, s, code };
}

test('Rôles cumulés et droits de serveur isolés des droits de la plateforme', () => {
  const { role, assign, s, send, read, state, code } = staff();
  const leader = role('Intendance', ['admin']);
  const helper = role('Accueil', ['invite']);
  const chat = role('Équipe', ['write', 'react']);
  assert.throws(() => send(2, 'space-assign', { member: 2, roles: [leader] }));
  assert.throws(() => send(0, 'space-settings', { name: 'Global' }));
  assert.throws(() => send(1, 'space-everyone', { permissions: ['admin'] }));
  assert.throws(() => send(1, 'space-role', { name: 'Intendance', permissions: [], color: '#123456' }));
  assert.throws(() => send(1, 'space-role', { name: 'Test', permissions: ['foo'], color: '#123456' }));
  assert.throws(() => send(1, 'space-role', { name: 'Test', permissions: [], color: ';background:url()' }));
  assign(2, leader);
  assert.throws(() => send(2, 'space-settings', { name: 'Club', photo: '' }), /propriétaire/);
  send(2, 'space-settings', { name: 'Club' });
  assert.equal(s.name, 'Club');
  assert.equal(read(2).moderation, undefined);
  assert.throws(() => send(2, 'moderate', { action: 'kick', member: 3 }));
  assert.throws(() => send(2, 'space-assign', { member: 3, roles: [leader] }));
  assert.throws(() => send(2, 'space-role', { name: 'Test', permissions: ['admin'], color: '#123456' }));
  assert.throws(() => send(2, 'space-delete-role', { id: leader }));
  assert.throws(() => send(2, 'remove-member', { member: 1 }));
  send(2, 'space-assign', { member: 3, roles: [helper, chat] });
  assert.equal(read(3).spaceInvites[0].code, code);
  assert.throws(() => send(3, 'edit-channel', { id: s.channels[0].id, name: 'interdit' }));
  send(2, 'edit-channel', { id: s.channels[0].id, name: 'modifié' });
  assert.equal(s.channels[0].name, 'modifié');
  assign(2);
  assert.throws(() => send(2, 'space-settings', { name: 'Autre' }));
  assert.equal(read(2).spaceInvites.length, 0);
  send(3, 'leave-space');
  send(3, 'space-join', { code });
  assert(s.roles.every((r) => !r.members.includes(3)));
  assert.equal(read(3).spaceInvites.length, 0);
  assert.equal(state.people[2].admin, false);
});

test('Salons privés, écriture restreinte et accès vocal vérifiés par le service', () => {
  const { state, s, send, assign, read, role } = staff();
  const [main, room] = s.channels,
    voice = s.channels.find((c) => c.group === 2);
  const study = role('Révisions', ['voice']);
  const author = role('Rédaction', ['write']);
  send(1, 'edit-channel', { id: room.id, name: 'secret', access: [study], writers: [author] });
  send(1, 'edit-channel', { id: voice.id, name: 'Studio', access: [study] });
  send(1, 'post', { channel: room.id, text: 'résultats' });
  assert.equal(read(2).messages.length, 0);
  assert.equal(
    read(2)
      .servers.find((x) => x.id === s.id)
      .channels.some((c) => c.id === room.id),
    false,
  );
  assert(!mayRead(state, 2, room.id));
  assert(!mayRead(state, 2, voice.id, true));
  assert.throws(() => send(2, 'post', { channel: room.id, text: 'test' }));
  assign(2, study);
  assert(mayRead(state, 2, room.id));
  assert(mayRead(state, 2, voice.id, true));
  assert.equal(read(2).messages[0].text, 'résultats');
  assert.throws(() => send(2, 'post', { channel: room.id, text: 'test' }));
  assert.throws(() => send(2, 'poll', { channel: room.id, text: 'test', options: ['a', 'b'] }));
  assign(2, study, author);
  send(2, 'post', { channel: room.id, text: 'test' });
  const id = state.messages.at(-1).id;
  send(1, 'space-everyone', { permissions: [] });
  assert.throws(() => send(2, 'pin', { id }));
  assert.throws(() => send(2, 'react', { id, emoji: '✨' }));
  assert.throws(() =>
    send(2, 'post', {
      channel: room.id,
      text: 'test',
      image: { name: 'image', url: 'data:image/png;base64,QQ==' },
    }),
  );
  assert.throws(() => send(3, 'post', { channel: main.id, text: 'test' }));
  send(2, 'edit', { id, text: 'autre' });
  send(1, 'space-delete-role', { id: author });
  assert.throws(() => send(2, 'edit', { id, text: 'encore' }));
  assert.deepEqual(room.writers, []);
  send(1, 'space-delete-role', { id: study });
  assert.deepEqual(room.access, []);
  assert(!mayRead(state, 2, room.id));
  assert(!mayRead(state, 2, voice.id, true));
  assert.deepEqual(read(2).messages, []);
  assert.throws(() => assign(2, study));
});

test('Déplacer un salon conserve ses messages, son type et un accès commun', () => {
  const { s, send, read } = staff();
  const [first, second, third] = s.channels;
  send(1, 'post', { channel: third.id, text: 'Bonjour' });
  const op = { id: third.id, group: 1, before: first.id };
  assert.throws(() => send(2, 'space-move', op));
  assert.throws(() => send(1, 'space-move', { ...op, before: 'inconnu' }));
  assert.throws(() => send(1, 'space-move', { ...op, group: 2, before: null }));
  send(1, 'space-move', op);
  assert.deepEqual(s.channels.slice(0, 3), [third, first, second]);
  send(1, 'space-move', { id: third.id, group: 0 });
  assert.equal(third.group, 0);
  assert.equal(read(2).messages[0].channel, third.id);
  for (const c of s.channels.filter((c) => c.group === 1 && c !== first))
    send(1, 'edit-channel', { id: c.id, name: c.name, access: [] });
  assert.throws(() => send(1, 'edit-channel', { id: first.id, name: 'inaccessible', access: [] }));
  assert.throws(() => send(1, 'remove-channel', { id: first.id }));
  assert.throws(() => send(1, 'space-move', { id: first.id, group: 0 }));
  assert.equal(first.name, 'général');
});

test('Modération par rôle et hiérarchie des exclusions', () => {
  const { s, role, assign, send, state } = staff();
  const senior = role('Référents', ['remove']),
    junior = role('Modération', ['remove', 'moderate']);
  assign(2, senior);
  assign(3, junior);
  assert.throws(() => send(3, 'remove-member', { member: 2 }));
  assert.throws(() => send(2, 'remove-member', { member: 1 }));
  send(1, 'post', { channel: s.channels[0].id, text: 'essai' });
  const id = state.messages[0].id;
  assert.throws(() => send(2, 'delete', { id }));
  send(3, 'delete', { id });
  send(1, 'space-rank', { id: junior, delta: -1 });
  assert.throws(() => send(2, 'remove-member', { member: 3 }));
  send(3, 'remove-member', { member: 2 });
  assert(!s.members.includes(2));
  assert(!s.roles.some((r) => r.members.includes(2)));
});

test('Catégories mixtes : ordre, couleurs, accès, historique et suppression à vide', () => {
  const { s, send, state, read } = staff();
  const [main, room] = s.channels;
  const voice = s.channels.find((c) => c.group === 2);
  const fields = { name: 'Jeux du soir', color: '#bd9aff' };
  const categories = require('./dist/spaces-model.js').categories;
  assert.equal(categories(s).length, 3);
  assert.throws(() => send(2, 'space-category', fields));
  assert.throws(() => send(1, 'space-category', { ...fields, color: 'var(--bad)' }));
  send(1, 'space-category', fields);
  const id = s.categories.at(-1).id;
  assert.throws(() => send(1, 'space-category', fields));
  send(1, 'space-rank-category', { id, delta: -1 });
  assert.equal(s.categories[2].id, id);
  send(1, 'space-category', { id, name: 'Équipe', color: '#663399' });
  assert.equal(s.categories[2].color, '#663399');
  send(1, 'post', { channel: room.id, text: 'Qui joue ce soir ?' });
  send(1, 'edit-channel', { id: room.id, name: 'inscriptions', category: id, color: '#abcdef', access: [] });
  assert(!JSON.stringify(read(2)).includes('Équipe'));
  assert.equal(room.color, '#abcdef');
  assert.equal(room.group, 1);
  assert.equal(read(2).messages.length, 0);
  assert.equal(read(1).messages.length, 1);
  send(1, 'space-move', { id: voice.id, category: id, before: room.id });
  assert(mayRead(state, 2, voice.id, true));
  assert(!mayRead(state, 2, voice.id, false));
  assert.deepEqual(
    s.channels.filter((c) => c.category === id),
    [voice, room],
  );
  assert.throws(() => send(1, 'space-delete-category', { id }));
  assert.throws(() => send(1, 'edit-channel', { id: main.id, name: 'test', color: 'red' }));
  assert.throws(() => send(1, 'space-move', { id: main.id, category: 'absent' }));
  send(1, 'space-move', { id: room.id, category: '1' });
  send(1, 'space-move', { id: voice.id, category: '2' });
  send(1, 'space-delete-category', { id });
  assert(!s.categories.some((c) => c.id === id));
  assert.equal(read(1).messages[0].channel, room.id);
});

test('Vocal : seuls les administrateurs locaux modèrent, les restrictions sont indépendantes', () => {
  const { s, send, role, assign, read } = staff();
  const manage = (who, member, limit, enabled) => send(who, 'space-voice', { member, limit, enabled });
  const lead = role('Direction', ['admin']);
  assign(2, lead);
  assert.throws(() => manage(0, 3, 'mute', true));
  assert.throws(() => manage(2, 1, 'mute', true));
  assert.throws(() => manage(2, 2, 'mute', true));
  assert.throws(() => manage(2, 0, 'deaf', true));
  assert.throws(() => manage(2, 3, 'mute', 'true'));
  assert.throws(() => manage(2, 3, 'autre', true));
  manage(2, 3, 'mute', true);
  manage(2, 3, 'deaf', true);
  assert.throws(() => manage(3, 3, 'deaf', false));
  assert.deepEqual(read(3).servers.find((x) => x.id === s.id).voiceLimits[3], { mute: true, deaf: true });
  assert.equal(read(3).servers.find((x) => x.id === 'home-3').voiceLimits, undefined);
  manage(1, 3, 'deaf', false);
  assert.deepEqual(s.voiceLimits[3], { mute: true });
  manage(2, 3, 'mute', false);
  assert.equal(s.voiceLimits[3], undefined);
  manage(1, 2, 'deaf', true);
  send(1, 'leave-space', { nextOwner: 2 });
  assert.equal(s.voiceLimits[2], undefined);
});

test('Console réservée au serveur, révocation immédiate, écriture et réadmission', () => {
  const { state, send, read, create, server, issue } = fixture();
  const s = create();
  const code = issue();
  send(2, 'space-join', { code });
  send(3, 'space-join', { code });
  send(1, 'space-role', { name: 'Équipe', color: '#1144bb', permissions: ['admin'] });
  send(1, 'space-assign', { member: 2, roles: [s.roles[0].id] });
  assert(read(2).serverConsole[server]);
  assert(!read(2).moderation);
  assert(!read(3).serverConsole[server]);
  assert(!read(2).serverConsole['home-1']);
  assert.throws(() => send(3, 'space-lock', { value: true }));
  send(2, 'space-lock', { value: true });
  const channel = s.channels.find((c) => c.group === 1).id;
  assert.throws(() => send(3, 'post', { text: 'secret', channel }), /suspendue/);
  send(2, 'space-lock', { value: false });
  send(3, 'post', { text: 'secret', channel });
  send(2, 'remove-member', { member: 3 });
  assert.equal(read(2).serverConsole[server].exclusions[0].id, 3);
  assert.throws(() => send(3, 'space-join', { code }));
  send(2, 'space-restore', { member: 3 });
  send(3, 'space-join', { code });
  const log = read(2).serverConsole[server].history;
  assert.equal(log[0].actor, 3);
  assert(!JSON.stringify(log).includes('secret') && !JSON.stringify(log).includes(code));
  assert(read(0).moderation.serverEvents.length);
  for (let i = 0; i < 103; i++) send(1, 'space-lock', { value: i % 2 === 0 });
  assert.equal(read(2).serverConsole[server].history.length, 100);
  send(1, 'space-assign', { member: 2, roles: [] });
  assert(!read(2).serverConsole[server]);
  assert.throws(() => send(2, 'space-lock', { value: false }));
});
