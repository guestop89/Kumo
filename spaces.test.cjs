'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { addUser, initialState, apply, snapshot, mayRead } = require('./dist/model.js');
const { templates } = require('./dist/spaces-model.js');

function fixture() {
  const state = initialState();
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
  const changes = { emblem: 'Cloud', name: 'Le patio', photo: '' };
  assert.throws(() => send(2, 'space-settings', changes));
  assert.throws(() => send(1, 'space-settings', { ...changes, photo: 'https://example.test/' }));
  assert.equal(s.name, 'Le jardin');
  assert.equal(s.photo, photo);
  send(1, 'space-settings', changes);
  assert.equal(s.photo, '');
  assert.equal(s.emblem, 'Cloud');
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
