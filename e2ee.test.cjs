'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const DM = require('./dist/e2ee.js');

const channel = 'dm-11-2';
const phraseA = 'abricot mûr à la cannelle';
const phraseB = 'des cerises et des éclairs';
const post = (text) => ({ type: 'post', channel, text });
const change = (s) => (s[0] === 'A' ? 'B' : 'A') + s.slice(1);
const photo = { url: 'data:image/png;base64,ZmFrZS1pbWFnZQ==', name: 'exemple privé.png' };

// Uniquement des comptes de test en mémoire. Les états ouverts sont des copies côté client.
async function fixture() {
  const state = {
    messages: [],
    relationships: [
      { from: 2, to: 11, accepted: true },
      { from: 3, to: 11, accepted: false },
    ],
  };
  const snapshot = (who) =>
    structuredClone({ who, ...state, dmKeys: undefined, ...DM.directory(state, who) });
  const a = DM.create(),
    b = DM.create();
  const vault = await a.unlock(snapshot(2), phraseA);
  await a.open(snapshot(2)); // Une notification peut précéder la réponse de publication.
  DM.publish(state, 2, vault);
  await a.open(snapshot(2));
  assert.equal(a.status(channel).waiting, true);
  await assert.rejects(a.seal(post('attente')), /ami/);
  DM.publish(state, 11, await b.unlock(snapshot(11), phraseB));
  await a.open(snapshot(2));
  await b.open(snapshot(11));
  function store(author, op) {
    const old = op.type === 'edit' && state.messages.find((m) => m.id === op.id);
    const box = DM.checkBox(state, author, channel, op.box, old?.box, old?.id);
    if (old) Object.assign(old, { box, edited: true, text: '', image: null });
    else state.messages.push({ id: box.id, channel, box, author, reply: op.reply, text: '' });
  }
  return { state, a, b, snapshot, store };
}

test('MP privés, réponse, image et modification chiffrées sans contenu en clair', async () => {
  const { state, a, b, snapshot, store } = await fixture();
  const code = a.status(channel).fingerprint;
  assert.match(code, /^[0-9A-F]{4}( [0-9A-F]{4}){7}$/);
  assert.equal(code, b.status(channel).fingerprint);
  assert.equal(a.status(channel).ready, true);
  assert.deepEqual(DM.directory(state, 3), { vault: null, publicKeys: {} });
  assert.equal(snapshot(2).publicKeys[11], snapshot(11).vault.pub);
  assert(!JSON.stringify(snapshot(2)).includes(snapshot(11).vault.wrapped));
  const outgoing = await a.seal({ ...post('confidentiel 🐈'), image: photo });
  assert.deepEqual(Object.keys(outgoing).sort(), ['box', 'channel', 'reply', 'type']);
  store(2, outgoing);
  assert.throws(() => store(2, outgoing));
  for (const secret of [phraseA, phraseB, 'confidentiel', photo.name, photo.url])
    assert(!JSON.stringify(state).includes(secret));
  const peer = await b.open(snapshot(11));
  assert.equal(peer.messages[0].text, 'confidentiel 🐈');
  assert.deepEqual(peer.messages[0].image, photo);
  assert(peer.messages[0].encrypted && !peer.messages[0].locked);
  await assert.rejects(b.seal({ type: 'edit', id: outgoing.box.id, text: 'autre auteur' }));
  store(11, await b.seal({ ...post('ma réponse'), reply: outgoing.box.id }));
  const seen = await a.open(snapshot(2));
  assert.equal(seen.messages[1].text, 'ma réponse');
  assert.equal(seen.messages[1].reply, outgoing.box.id);
  const edit = await a.seal({ type: 'edit', id: outgoing.box.id, text: 'nouvelle légende' });
  assert.equal(edit.box.id, outgoing.box.id);
  assert.notEqual(edit.box.iv, outgoing.box.iv);
  assert.notEqual(edit.box.salt, outgoing.box.salt);
  store(2, edit);
  assert(!JSON.stringify(state).includes('nouvelle légende'));
  const current = await b.open(snapshot(11));
  assert.equal(current.messages[0].text, 'nouvelle légende');
  assert.deepEqual(current.messages[0].image, photo);
  b.lock();
  assert(current.messages[0].locked);
  assert.equal(current.messages[0].image, null);
  await assert.rejects(b.seal(post('test')), /Déverrouille/);
  assert.equal(await b.unlock(snapshot(11), phraseB), null);
  assert.equal((await b.open(snapshot(11))).messages[0].text, 'nouvelle légende');
});

test('Altérations, enveloppes invalides, rejeu, absence d’amitié et brouillon non chiffrable', async () => {
  const { state, a, b, snapshot, store } = await fixture();
  const message = await a.seal(post('à authentifier'));
  store(2, message);
  await b.open(snapshot(11));
  for (const tamper of [
    (m) => (m.box.body = change(m.box.body)),
    (m) => (m.box.iv = change(m.box.iv)),
    (m) => (m.box.salt = change(m.box.salt)),
    (m) => m.box.v++,
    (m) => (m.author = 11),
    (m) => (m.reply = crypto.randomUUID()),
    (m) => (m.edited = true),
    (m) => (m.id = m.box.id = crypto.randomUUID()),
    (m) => (m.box.from = m.box.to),
  ]) {
    const data = snapshot(11);
    tamper(data.messages[0]);
    const [m] = (await b.open(data)).messages;
    assert(m.locked && !m.image && !m.text.includes('à authentifier'));
  }
  const op = await a.seal(post('essai'));
  for (const box of [
    null,
    {},
    { ...op.box, v: 2 },
    { ...op.box, salt: 'test' },
    { ...op.box, body: '===' },
    { ...op.box, id: crypto.randomUUID().slice(1) },
    { ...op.box, to: op.box.from },
  ]) {
    assert.throws(() => DM.checkBox(state, 2, channel, box));
  }
  assert.throws(() => DM.checkBox(state, 11, channel, op.box));
  assert.throws(() => DM.checkBox(state, 2, channel, op.box, message.box, message.box.id));
  await assert.rejects(a.seal({ ...post(''), image: { url: 'file:///tmp/test' } }));
  await assert.rejects(a.seal({ type: 'edit', id: crypto.randomUUID(), text: 'inconnu' }));
  const other = { type: 'post', channel: 'home-2-main', text: 'salon' };
  assert.equal(await a.seal(other), other);
  state.relationships[0].accepted = false;
  assert.throws(() => DM.checkBox(state, 2, channel, op.box));
  await a.open(snapshot(2));
  await assert.rejects(a.seal(post('amitié requise')));
});

test('Le changement de phrase conserve l’identité et les messages. Un coffre ne se substitue pas à un autre', async () => {
  const { state, a, b, snapshot, store } = await fixture();
  store(11, await b.seal(post('toujours lisible')));
  const data = snapshot(2);
  const nextPhrase = 'un troisième exemple de phrase';
  const next = await a.rewrap(data, phraseA, nextPhrase);
  assert.equal(next.pub, data.vault.pub);
  assert.notEqual(next.wrapped, data.vault.wrapped);
  assert.notEqual(next.salt, data.vault.salt);
  assert.throws(() => DM.publish(state, 2, next));
  assert.throws(() => DM.replace(state, 2, snapshot(11).vault, next.pub));
  DM.replace(state, 2, next, next.pub);
  assert((await a.open(snapshot(2))).messages[0].locked);
  assert(a.status().locked);
  const fresh = DM.create();
  await assert.rejects(fresh.unlock(snapshot(2), phraseA));
  await assert.rejects(fresh.unlock({ ...snapshot(2), who: 11 }, nextPhrase));
  await assert.rejects(
    fresh.unlock({ ...snapshot(2), vault: { ...next, wrapped: change(next.wrapped) } }, nextPhrase),
  );
  await fresh.unlock(snapshot(2), nextPhrase);
  assert.equal((await fresh.open(snapshot(2))).messages[0].text, 'toujours lisible');
});

test('Perte de clé, empreinte modifiée et approbation explicite sans effacer l’historique de l’ami', async () => {
  const { state, a, snapshot, store } = await fixture();
  store(2, await a.seal(post('historique')));
  const old = a.status(channel).fingerprint;
  DM.drop(state, 11);
  const fresh = DM.create();
  DM.publish(state, 11, await fresh.unlock(snapshot(11), phraseB));
  assert((await fresh.open(snapshot(11))).messages[0].locked);
  assert.equal((await a.open(snapshot(2))).messages[0].text, 'historique');
  assert(a.status(channel).changed);
  const secondDevice = DM.create();
  await secondDevice.unlock(snapshot(2), phraseA);
  await secondDevice.open(snapshot(2));
  assert(secondDevice.status(channel).changed);
  await assert.rejects(a.seal(post('pas sans accord')));
  assert.throws(() => a.trust(channel, old));
  const checked = fresh.status(channel).fingerprint;
  assert.notEqual(old, checked);
  assert(a.trust(channel, checked).ready);
  await assert.rejects(a.seal({ type: 'edit', id: state.messages[0].id, text: 'partage involontaire' }));
  store(2, await a.seal(post('nouveau message')));
  assert.equal((await fresh.open(snapshot(11))).messages[1].text, 'nouveau message');
});

test('HTTP non sécurisé, lecture des anciens MP et migration lors de l’édition', async () => {
  const { state, a, b, snapshot, store } = await fixture();
  const module = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('./dist/e2ee.js'), 'utf8'), {
    module,
    isSecureContext: false,
    crypto: { getRandomValues: crypto.getRandomValues },
  });
  const http = module.exports.create();
  state.messages.push({
    channel,
    id: crypto.randomUUID(),
    author: 2,
    text: 'historique en clair',
    image: photo,
  });
  store(11, await b.seal(post('secret')));
  const [legacy, secure] = (await http.open(snapshot(2))).messages;
  assert(legacy.legacy && legacy.text === 'historique en clair');
  assert(secure.locked && http.status(channel).insecure);
  await assert.rejects(http.unlock(snapshot(2), phraseA), /HTTPS/);
  await assert.rejects(http.seal(post('refusé')), /HTTPS/);
  await a.open(snapshot(2));
  store(2, await a.seal({ type: 'edit', id: legacy.id, text: 'migré' }));
  assert(!JSON.stringify(state).includes(photo.url));
  const read = (await b.open(snapshot(11))).messages[0];
  assert(read.encrypted && read.text === 'migré');
  assert.deepEqual(read.image, photo);
});

test('Le mode lisible par le serveur exige deux accords et une confirmation locale', async () => {
  const model = require('./dist/model.js');
  const s = model.initialState();
  for (const n of ['Azur', 'Corail', 'Forêt']) model.addUser(s, n);
  const act = (who, op) => model.apply(s, who, op);
  const channel = model.dm(0, 1);
  act(0, { type: 'request', name: 'Corail' });
  act(1, { type: 'accept', member: 0 });
  const a = DM.create(),
    b = DM.create();
  const view = (i) => structuredClone(model.snapshot(s, i));
  const open = () => Promise.all([a.open(view(0)), b.open(view(1))]);
  const choose = (who, choice, requestId) => act(who, { type: 'dm-choice', channel, choice, requestId });
  const plain = { type: 'post', channel, text: 'test' };
  await open();
  // Chiffré par défaut : aucun choix n'est demandé, il manque seulement les clés.
  assert.equal(a.status(channel).plain, false);
  assert.equal(a.status(channel).setup, true);
  await assert.rejects(a.seal(plain));
  assert.throws(() => act(0, plain));
  assert.throws(() => choose(2, 'request'));
  choose(0, 'request');
  const requestId = s.relationships[0].requestId;
  await open();
  a.confirmPlain(channel, requestId);
  assert.throws(() => choose(0, 'agree', requestId));
  assert.throws(() => choose(1, 'agree', 'obsolète'));
  assert.throws(() => act(0, { ...plain, plainId: requestId }));
  choose(1, 'agree', requestId);
  await open();
  const post = { ...plain, plainId: requestId };
  await assert.rejects(b.seal(post));
  b.confirmPlain(channel, requestId);
  act(0, await a.seal(post));
  act(1, await b.seal(post));
  assert.equal(s.messages.length, 2);
  choose(1, 'encrypted');
  assert.throws(() => act(0, post));
  await open();
  await assert.rejects(a.seal(post));
  assert.equal(s.messages[0].text, 'test');
  act(0, { type: 'publish-keys', vault: await a.unlock(view(0), phraseA) });
  act(1, { type: 'publish-keys', vault: await b.unlock(view(1), phraseB) });
  await open();
  act(0, await a.seal({ ...plain, text: 'privé' }));
  const secret = s.messages.at(-1),
    original = structuredClone(secret);
  assert.ok(secret.box && !secret.text);
  choose(0, 'request');
  const fresh = s.relationships[0].requestId;
  choose(1, 'agree', fresh);
  assert.throws(() => act(0, { type: 'edit', id: secret.id, text: 'visible', plainId: fresh }));
  assert.deepEqual(secret, original);
  assert.throws(() => act(0, post));
  assert.equal((await b.open(view(1))).messages.at(-1).text, 'privé');
});
