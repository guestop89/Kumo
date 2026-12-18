'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { addUser, initialState, apply, dm, snapshot } = require('./dist/model.js');
const { createService } = require('./service.cjs');
const { pack, check } = require('./update.cjs');
const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  return dir;
};
test('Pas de profils automatiques, de messages préremplis ou de serveurs étrangers', () => {
  const state = initialState();
  assert.equal(state.people.length + state.messages.length + state.servers.length, 0);
  addUser(state, 'Aube');
  addUser(state, 'Ciel');
  assert.equal(snapshot(state, 0).people.length, 1);
  assert.equal(snapshot(state, 1).servers.length, 1);
  assert.throws(() => addUser(state, 'aUBE'));
  assert.throws(() => apply(state, 1, { type: 'post', text: 'bonjour', channel: 'home-0-main' }));
});
test('Demandes réversibles, accord des deux personnes et confidentialité des messages', () => {
  const state = initialState();
  for (const name of ['Aube', 'Nuit', 'Lac']) addUser(state, name);
  const post = { type: 'post', text: 'bonjour', channel: dm(0, 1) };
  const request = { type: 'request', name: '@Nuit' };
  apply(state, 0, request);
  assert.throws(() => apply(state, 0, request));
  assert.throws(() => apply(state, 0, { type: 'accept', member: 1 }));
  assert.throws(() => apply(state, 0, post));
  apply(state, 1, { type: 'decline', member: 0 });
  apply(state, 0, request);
  apply(state, 0, { type: 'cancel-request', member: 1 });
  apply(state, 0, request);
  apply(state, 1, { type: 'accept', member: 0 });
  assert.throws(() => apply(state, 0, post), /chiffr/);
  // Les anciens messages continuent de respecter les contrôles d’accès.
  state.messages.push({
    id: crypto.randomUUID(),
    channel: post.channel,
    text: post.text,
    author: 0,
    reactions: {},
  });
  const id = state.messages[0].id;
  assert.equal(snapshot(state, 2).messages.length, 0);
  assert.equal(snapshot(state, 1).messages.length, 1);
  assert.throws(() => apply(state, 1, { type: 'delete', id }));
  assert.throws(() => apply(state, 2, { type: 'pin', id }));
  apply(state, 0, { type: 'member', server: 'home-0', member: 1 });
  apply(state, 1, { type: 'post', channel: 'home-0-main', text: 'hey' });
  apply(state, 0, { type: 'unfriend', member: 1 });
  assert.equal(snapshot(state, 1).messages.length, 1);
  assert.throws(() => apply(state, 0, post));
});
test('Le compte est conservé après redémarrage, sans mot de passe en clair', async (t) => {
  const file = path.join(temp(t), 'db.json');
  const account = { name: 'Brume', langue: 'fr', email: 'brume@example.test', password: crypto.randomUUID() };
  const service = createService(file);
  await assert.rejects(service.request('session', 'state'));
  await service.request('session', 'register', account);
  await assert.rejects(service.request('another', 'register', account));
  await service.request('session', 'state', {
    who: 42,
    op: { type: 'post', text: 'essai', channel: 'home-0-main' },
  });
  await service.request('session', 'logout');
  await assert.rejects(service.request('session', 'state'));
  assert(!fs.readFileSync(file, 'utf8').includes(account.password));
  const reopened = createService(file);
  await assert.rejects(reopened.request('new', 'login', { ...account, password: 'incorrect' }));
  const { data } = await reopened.request('new', 'login', account);
  assert.equal(data.messages[0].author, 0);
  assert(!Object.hasOwn(data, 'credentials'));
});
test('Un paquet signé plus récent s’installe et un paquet modifié est refusé', async (t) => {
  const root = temp(t);
  const app = path.join(root, 'app');
  const pub = path.join(root, 'packet');
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.join(app, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(app, 'release.pub'), publicKey.export({ format: 'pem', type: 'spki' }));
  fs.writeFileSync(path.join(app, 'dist/version.json'), '{"version":"0.1.0"}');
  const bundle = pack(__dirname, privateKey);
  fs.writeFileSync(pub, JSON.stringify({ ...bundle, payload: bundle.payload + ' ' }));
  await assert.rejects(check(app, true, pub), /signature/);
  fs.writeFileSync(pub, JSON.stringify(bundle));
  assert((await check(app, false, pub)).available);
  assert((await check(app, true, pub)).available);
  assert.equal(
    fs.readFileSync(path.join(app, 'dist/index.html'), 'utf8'),
    fs.readFileSync(path.join(__dirname, 'dist/index.html'), 'utf8'),
  );
});
