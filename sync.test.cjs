'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createService } = require('./service.cjs');
const { draft } = require('./journal.cjs');
const delta = require('./dist/delta.js');
const model = require('./dist/model.js');
const off = { enabled: () => false };
const plain = (v) => JSON.parse(JSON.stringify(v));
const user = (i) => ({
  name: 'membre' + i,
  email: 'membre' + i + '@example.com',
  password: 'mot-de-passe-' + i,
  langue: 'fr',
});
async function host(t, count = 2) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-sync-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'comptes.json');
  const service = createService(file, off);
  for (let i = 0; i < count; i++) await service.request(i, 'register', user(i));
  const op = async (id, op, extra) => (await service.request(id, 'state', { op, ...extra })).data;
  return { file, service, op };
}
const post = (text, channel = 'home-0-main') => ({ type: 'post', text, channel });
async function reload(file) {
  const service = createService(file, off);
  return (await service.request('lecteur', 'login', user(0))).data;
}

test('Différences : ajout, modification, retrait, ordre et clés', () => {
  const a = { who: 1, old: 1, messages: [{ id: 1, t: 'a' }, { id: 2, t: 'b' }, { id: 3, t: 'c' }] };
  const b = { who: 1, extra: { x: 1 }, messages: [{ id: 4, t: 'z' }, { id: 1, t: 'a' }, { id: 3, t: 'C' }] };
  const change = plain(delta.diff(a, b));
  assert.deepEqual(delta.merge(a, change), b);
  assert.deepEqual(change.lists.messages.put.map((m) => m.id), [4, 3]);
  assert.deepEqual(plain(delta.diff(b, plain(b))), { set: {}, gone: [], lists: {} });
});

test('Synchronisation : un message ne retransmet ni l’historique ni les images', async (t) => {
  const { service, op } = await host(t);
  const url = 'data:image/png;base64,' + 'iVBORw0K'.repeat(20000);
  await op(0, { ...post('photo'), image: { url, name: 'a.png' } });
  const client = delta.receiver();
  const pull = async (input = {}) => {
    const { data } = await service.request(0, 'state', { ...input, have: client.tag });
    return { size: JSON.stringify(data).length, view: client.accept(plain(data)) };
  };
  assert((await pull()).size > url.length);
  const next = await pull({ op: post('bonjour') });
  assert(next.size < 3000, String(next.size));
  await op(0, { type: 'react', id: next.view.messages[1].id, emoji: '👍' });
  await op(0, { type: 'delete', id: next.view.messages[0].id });
  const { view } = await pull();
  const { data } = await service.request(0, 'state');
  delete view.badgeClock;
  delete data.badgeClock;
  assert.deepEqual(view, plain(data));
  // Une base inconnue donne une vue complète. Un client sans base garde l'ancien format.
  assert((await service.request(0, 'state', { have: 'inconnue' })).data.sync.full);
  assert.equal(data.sync, undefined);
});

test('Journal : relecture après un arrêt brutal, ligne coupée et regroupement', async (t) => {
  const { file, service, op } = await host(t);
  await op(0, post('un'));
  const base = fs.readFileSync(file, 'utf8');
  const two = await op(0, post('deux'));
  await op(0, { type: 'edit', id: two.messages[1].id, text: 'deux bis' });
  await op(0, { type: 'delete', id: two.messages[0].id });
  await op(0, post('trois'));
  assert.equal(fs.readFileSync(file, 'utf8'), base, 'la base n’est pas réécrite');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file + '.log').mode & 0o777, 0o600);
  fs.appendFileSync(file + '.log', '{"journal":"coup');
  const saved = fs.readFileSync(file + '.log');
  assert.deepEqual((await reload(file)).messages.map((m) => m.text), ['deux bis', 'trois']);
  assert(!fs.existsSync(file + '.log'));
  // Un journal périmé ne s'applique pas à une base plus récente.
  fs.writeFileSync(file + '.log', saved);
  assert.deepEqual((await reload(file)).messages.map((m) => m.text), ['deux bis', 'trois']);
  // L'ancien processus n'écrase pas la base reprise par le nouveau.
  const current = fs.readFileSync(file, 'utf8');
  service.close();
  assert.equal(fs.readFileSync(file, 'utf8'), current);
});

test('Journal : fermeture propre et opération refusée', async (t) => {
  const { file, service, op } = await host(t);
  await op(0, post('un'));
  await op(0, post('deux'));
  await assert.rejects(op(1, post('intrus')));
  service.close();
  assert(!fs.existsSync(file + '.log'));
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).state.messages.length, 2);
});

test('Brouillon : une opération ne modifie jamais les messages partagés', async (t) => {
  const { file, op } = await host(t);
  await op(0, post('un'));
  let view = await op(0, post('deux'));
  const db = { state: { ...plain(view), people: [], messages: view.messages } };
  assert.equal(draft(db).state.messages[0], db.state.messages[0]);
  assert.notEqual(draft(db, view.messages[0].id).state.messages[0], db.state.messages[0]);
  const freeze = (v) => {
    if (v && typeof v === 'object') Object.values(Object.freeze(v)).forEach(freeze);
    return v;
  };
  const state = JSON.parse(fs.readFileSync(file, 'utf8')).state;
  state.messages = plain(view.messages);
  const id = state.messages[0].id;
  const frozen = freeze({ state });
  for (const change of [
    { type: 'react', id, emoji: '👍' },
    { type: 'pin', id },
    { type: 'edit', id, text: 'x' },
    { type: 'delete', id },
    post('trois'),
  ])
    model.apply(draft(frozen, change.id).state, 0, change);
});

test('Envoi : un nouvel essai ne publie pas deux fois', async (t) => {
  const { op } = await host(t);
  await op(0, post('une fois'), { nonce: 'n1' });
  assert.equal((await op(0, post('une fois'), { nonce: 'n1' })).messages.length, 1);
  assert.equal((await op(0, post('une fois'), { nonce: 'n2' })).messages.length, 2);
});

test('Notifications : un salon privé ne réveille pas les autres comptes', async (t) => {
  const { service, op } = await host(t);
  const seen = [];
  service.subscribe(1, (e) => seen.push(e));
  seen.length = 0;
  await op(0, post('entre nous'));
  assert.equal(seen.length, 0);
});

test('File : la vérification d’un mot de passe ne bloque pas les messages', async (t) => {
  const { service, op } = await host(t);
  const order = [];
  const login = service.request('autre', 'login', user(1)).then(() => order.push('connexion'));
  await op(0, post('rapide')).then(() => order.push('message'));
  await login;
  assert.deepEqual(order, ['message', 'connexion']);
});
