'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { addUser, initialState, apply, mayRead, dm, snapshot } = require('./dist/model.js');

function fixture() {
  const state = initialState();
  const names = ['Lune', 'Soleil', 'Terre', 'Mars'];
  for (const name of names) addUser(state, name);
  const server = crypto.randomUUID();
  const channel = server + '-main';
  function send(who, type, fields = {}) {
    return apply(state, who, { type, server, channel, ...fields });
  }
  for (const id of [1, 2, 3]) send(0, 'request', { name: names[id] });
  for (const id of [1, 2]) send(id, 'accept', { member: 0 });
  function create(type = 'group', members = [1, 2]) {
    send(0, type, { name: 'Sorties', id: server, members });
    return state.servers.find((s) => s.id === server);
  }
  return { state, server, channel, send, create };
}

test('Groupe privé. Seuls les amis acceptés peuvent être invités et les membres ont accès au fil', () => {
  const { state, server, channel, send, create } = fixture();
  const before = structuredClone(state);
  assert.throws(() => create('group', [1, 2, 3]));
  assert.throws(() => create('group', [0]));
  assert.deepEqual(state, before);
  const s = create('group', [2, 1, 1]);
  assert.deepEqual(s.members, [0, 2, 1]);
  assert.equal(s.kind, 'group');
  assert.equal(s.channels.length, 1);
  send(1, 'post', { text: 'Bon week-end !' });
  assert.equal(snapshot(state, 2).messages.length, 1);
  assert.equal(snapshot(state, 3).messages.length, 0);
  assert(!snapshot(state, 3).servers.some((s) => s.id === server));
  assert.equal(mayRead(state, 3, channel), false);
  assert.throws(() => send(3, 'post', { text: 'Test' }));
  assert.throws(() => send(0, 'channel', { name: 'Deux', group: 1, id: crypto.randomUUID() }));
  assert.throws(() => send(0, 'edit-channel', { id: channel, name: 'Deux' }));
  assert.throws(() => send(0, 'member', { member: 3 }));
  send(3, 'accept', { member: 0 });
  assert.throws(() => send(2, 'member', { member: 3 }));
  send(0, 'member', { members: [1, 3] });
  assert.equal(snapshot(state, 3).messages.length, 1);
  const settings = {
    name: 'Projets',
    photo:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==',
  };
  assert.throws(() => send(1, 'space-settings', settings));
  assert.throws(() => send(0, 'space-settings', { ...settings, emblem: '__proto__' }));
  send(0, 'space-settings', settings);
  assert.equal(s.channels[0].name, settings.name);
  assert.equal(s.photo, settings.photo);
  assert.throws(() => send(1, 'space-settings', { name: s.name, photo: '' }));
  send(0, 'space-settings', { name: s.name, photo: '' });
  assert.equal(s.photo, '');
});

test('Départ et retrait. Les messages, réactions et ancien auteur restent lisibles sans présence ni activité', () => {
  const { state, send, create, server } = fixture();
  const group = create();
  send(1, 'post', { text: 'Bonjour !' });
  const id = state.messages[0].id;
  send(1, 'react', { id, emoji: '✨' });
  send(1, 'profile', { name: 'Soleil', status: 'online', activity: 'Course', avatar: 1 });
  assert.throws(() => send(2, 'remove-member', { member: 1 }));
  assert.throws(() => send(0, 'remove-member', { member: 0 }));
  send(0, 'remove-member', { member: 1 });
  assert.throws(() => send(1, 'edit', { id, text: 'Essai' }));
  assert.throws(() => send(1, 'react', { id, emoji: '🎮' }));
  assert.equal(snapshot(state, 1).messages.length, 0);
  const remaining = snapshot(state, 2);
  assert.equal(remaining.messages.length, 1);
  const former = remaining.people.find((p) => p.id === 1);
  assert.equal(former.name, 'Soleil');
  assert.equal(former.status, 'offline');
  assert.equal(former.activity, '');
  assert.throws(() => send(0, 'leave-space', { nextOwner: 1 }));
  send(0, 'leave-space', { nextOwner: 2 });
  assert.equal(group.owner, 2);
  assert.equal(snapshot(state, 0).messages.length, 0);
  assert.throws(() => send(2, 'leave-space', { nextOwner: 0 }));
  send(2, 'leave-space', { nextOwner: null });
  assert(!state.servers.some((s) => s.id === server));
  assert.equal(state.messages.length, 0);
  assert.throws(() => send(0, 'leave-space', { server: 'home-0' }));
});

test('Gestion du serveur. Accès propriétaire, suppression du salon et des messages, conservation du dernier salon texte', () => {
  const { state, send, create, channel } = fixture();
  const s = create('server');
  const id = crypto.randomUUID();
  const room = { id, group: 1, name: 'projets' };
  assert.throws(() => send(1, 'channel', room));
  assert.throws(() => send(0, 'channel', { ...room, id: dm(0, 1) }));
  send(0, 'channel', room);
  send(1, 'post', { channel: id, text: 'Bonjour' });
  assert.throws(() => send(1, 'edit-channel', { id, name: 'infos' }));
  assert.throws(() => send(1, 'remove-channel', { id }));
  assert.throws(() => send(0, 'edit-channel', { id, name: 'GÉNÉRAL' }));
  send(0, 'edit-channel', { id, name: 'infos', topic: 'Liens utiles' });
  assert.equal(s.channels[1].topic, 'Liens utiles');
  send(0, 'remove-channel', { id });
  assert.equal(state.messages.length, 0);
  assert.throws(() => send(0, 'remove-channel', { id: channel }));
  const voice = { id: crypto.randomUUID(), group: 2, name: 'Rendez-vous' };
  send(0, 'channel', voice);
  assert(mayRead(state, 2, voice.id, true));
  send(2, 'leave-space');
  assert(!mayRead(state, 2, voice.id, true));
});

test('Sondages. Le vote est modifiable, réservé aux membres, bloqué après clôture, interdit en DM et en vocal', () => {
  const { send, create, state } = fixture();
  create();
  const fields = { text: 'Quand ?', options: ['Lundi', 'Jeudi'] };
  assert.throws(() => send(0, 'poll', { ...fields, channel: dm(0, 1) }));
  assert.throws(() => send(0, 'poll', { ...fields, channel: 'home-0-lounge' }));
  assert.throws(() => send(3, 'poll', fields));
  assert.throws(() => send(0, 'poll', { ...fields, options: ['Lundi', ' lundi '] }));
  assert.throws(() => send(0, 'poll', { ...fields, options: ['Lundi', ' '] }));
  send(0, 'poll', fields);
  const { id, poll } = state.messages[0];
  const vote = (who, choice) => send(who, 'vote', { id, choice });
  assert.throws(() => vote(3, 0));
  assert.throws(() => vote(1, -1));
  assert.throws(() => vote(1, 2));
  assert.throws(() => vote(1, '0'));
  assert.throws(() => send(0, 'edit', { id, text: 'Nouvelle question' }));
  vote(1, 0);
  vote(2, 1);
  vote(2, 0);
  assert.deepEqual(poll.votes, [[1, 2], []]);
  vote(1, 0);
  assert.deepEqual(poll.votes, [[2], []]);
  assert.throws(() => send(1, 'close-poll', { id }));
  send(0, 'close-poll', { id });
  assert.throws(() => vote(2, 1));
  assert(poll.closed);
});

test('Disponibilités. Les choix multiples sont indépendants et les votes ne sont plus accessibles après départ', () => {
  const { send, create, state } = fixture();
  create('server');
  send(1, 'poll', { text: 'Quelle heure ?', options: ['Midi', 'Soirée'], multiple: true });
  const { id, poll } = state.messages[0];
  send(2, 'vote', { id, choice: 0 });
  send(2, 'vote', { id, choice: 1 });
  assert.deepEqual(poll.votes, [[2], [2]]);
  send(2, 'vote', { id, choice: 1 });
  assert.deepEqual(poll.votes, [[2], []]);
  send(2, 'leave-space');
  assert.throws(() => send(2, 'vote', { id, choice: 1 }));
  assert.equal(snapshot(state, 2).messages.length, 0);
  assert(snapshot(state, 1).people.some((p) => p.id === 2));
  send(0, 'close-poll', { id });
  assert(poll.closed);
});
