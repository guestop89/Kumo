'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createHmac, pbkdf2Sync, hkdfSync } = require('node:crypto');
const { createCloud, publicSite, iceServers, backup } = require('./cloud.cjs');
const { createCloudClient, normalize } = require('./cloud-client.cjs');
const delta = require('./dist/delta.js');
const { version } = require('./dist/version.json');
// Comme le vrai client : la preuve part sur le réseau, jamais le mot de passe.
const user = (i) => {
  const salt = Array(16).fill(i),
    root = pbkdf2Sync('mot-de-passe-' + i, Buffer.from(['Kumo compte v2|', ...salt].flatMap((v) => (typeof v === 'string' ? [...Buffer.from(v)] : v))), 600000, 32, 'sha256');
  const proof = [...Buffer.from(hkdfSync('sha256', root, Buffer.alloc(0), 'Kumo connexion', 32))];
  return { name: 'membre' + i, email: `m${i}@example.com`, langue: 'fr', proof, auth: { salt, iterations: 600000, proof } };
};
const wait = async (check) => {
  for (let i = 0; i < 200; i++) {
    if (check()) return;
    await new Promise((ok) => setTimeout(ok, 20));
  }
  assert.fail('Délai dépassé');
};
// Réserver un port avant de démarrer, car l'adresse publique le contient.
async function start(t, given = {}) {
  const probe = http.createServer();
  const port = given.port || (await new Promise((ok) => probe.listen(0, '127.0.0.1', () => ok(probe.address().port))));
  await new Promise((ok) => probe.close(ok));
  const dir = given.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-cloud-'));
  const url = 'http://localhost:' + port;
  const env = { KUMO_URL: url, KUMO_DATA: dir, TURN_HOST: 'localhost', TURN_SECRET: 'secret' };
  const cloud = createCloud(env, { enabled: () => false });
  await new Promise((ok) => cloud.server.listen(port, '127.0.0.1', ok));
  const stop = () => {
    if (cloud.server.listening) cloud.server.close();
    cloud.server.closeAllConnections();
  };
  t.after(() => {
    stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const call = (action, input, headers = {}) =>
    fetch(url + '/api/' + action, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kumo-version': version, ...headers },
      body: JSON.stringify(input || {}),
    });
  return { ...cloud, url, port, dir, call, stop };
}
function clients(origin) {
  const events = [];
  const cloud = createCloudClient({ fetch, version, origin, send: (id, event) => events.push({ id, ...event }) });
  return { cloud, events };
}

test('Adresse publique et adresse saisie dans l’application', () => {
  for (const bad of [undefined, 'kumo.fr', 'http://kumo.fr', 'https://kumo.fr/app', 'https://a@kumo.fr'])
    assert.throws(() => publicSite(bad));
  assert.equal(publicSite('https://kumo.fr').host, 'kumo.fr');
  assert.equal(normalize(' Kumo.fr/ '), 'https://kumo.fr');
  assert.equal(normalize('http://localhost:8080'), 'http://localhost:8080');
  for (const bad of ['', 'http://kumo.fr', 'file:///etc/passwd', 'javascript:alert(1)'])
    assert.throws(() => normalize(bad));
});

test('Serveur public : propriétaire, origine, hôte et cache', async (t) => {
  const { url, call, setupCode, port, service } = await start(t);
  assert.equal((await (await call('mail-status')).json()).data.setup, true);
  assert.match((await (await call('register', user(0))).json()).error, /code du propriétaire/);
  assert.match((await (await call('registration-code', user(0))).json()).error, /code du propriétaire/);
  assert.equal((await call('register', user(0), { origin: 'https://pirate.example' })).status, 403);
  const owner = await (await call('register', { ...user(0), activation: setupCode.toLowerCase() }, { origin: url })).json();
  assert(owner.data.moderation, 'le premier compte administre le serveur');
  assert(!service.empty());
  assert.equal((await (await call('mail-status')).json()).data.setup, false);
  const guest = await (await call('register', user(1))).json();
  assert.equal(guest.data.moderation, undefined);
  const page = await fetch(url);
  assert.match(await page.text(), /<html data-shared data-public /);
  const again = await fetch(url, { headers: { 'if-none-match': page.headers.get('etag') } });
  assert.equal(again.status, 304);
  const raw = (headers, route) =>
    new Promise((ok) => http.get({ host: '127.0.0.1', port, path: route, headers }, (r) => ok(r.resume().statusCode)));
  assert.equal(await raw({ host: 'autre.example' }, '/'), 403);
  assert.equal(await raw({ host: '127.0.0.1:8080' }, '/health'), 200);
});

test('Serveur public : limites par adresse réelle et par compte', async (t) => {
  const { call, setupCode } = await start(t);
  const { token } = await (await call('register', { ...user(0), activation: setupCode })).json();
  // Un client ne contourne pas la limite en inventant une adresse avant celle du proxy.
  let status;
  for (let i = 0; i < 19; i++)
    status = (await call('reset-key', {}, { 'x-forwarded-for': i + '.1.1.1, 9.9.9.9' })).status;
  assert.equal(status, 429);
  assert.notEqual((await call('reset-key', {}, { 'x-forwarded-for': '8.8.8.8' })).status, 429);
  const authorization = 'Bearer ' + token;
  const all = await Promise.all(
    Array.from({ length: 155 }, (_, i) =>
      call('state', { op: { type: 'post', channel: 'home-0-main', text: 'n' + i } }, { authorization }),
    ),
  );
  assert.equal(all.filter((r) => r.status === 429).length, 5);
});

test('Vocal : identifiants temporaires réservés aux membres', async (t) => {
  const [stun, turn] = iceServers('kumo.fr', 's', () => 0)(3);
  assert.deepEqual(stun, { urls: ['stun:kumo.fr:3478'] });
  assert.equal(turn.username, '43200:3');
  assert.equal(turn.credential, createHmac('sha1', 's').update('43200:3').digest('base64'));
  assert.deepEqual(iceServers('', '')(1), []);
  const { call, setupCode } = await start(t);
  assert.equal((await call('signal', { type: 'ice' })).status, 401);
  const { token } = await (await call('register', { ...user(0), activation: setupCode })).json();
  const { data } = await (await call('signal', { type: 'ice' }, { authorization: 'Bearer ' + token })).json();
  assert.equal(data.length, 2);
});

test('Application de bureau : temps réel, coupure, redémarrage et jeton confidentiel', async (t) => {
  const first = await start(t);
  const { cloud, events } = clients(first.url);
  assert.equal(await cloud.connect(first.url), first.url);
  await assert.rejects(cloud.connect('http://localhost:1'), /ne répond/);
  assert((await cloud.request(1, 'state')).expired);
  const a = await cloud.request(1, 'register', { ...user(0), activation: first.setupCode, have: '' });
  const b = await cloud.request(2, 'register', { ...user(1), have: '' });
  assert.equal(a.token, undefined);
  assert(!JSON.stringify([a, b]).includes(cloud.profile(1).token));
  await cloud.request(1, 'state', { op: { type: 'request', name: 'membre1' }, have: '' });
  await wait(() => events.some((e) => e.id === 2 && e.type === 'refresh'));
  // L'activité ne se partage qu'après accord, même appris par une différence.
  const view = delta.receiver();
  view.accept(b.data);
  assert.equal(cloud.profile(2).activity, false);
  await cloud.request(2, 'state', { op: { type: 'preferences', values: { shareActivity: true } }, have: view.tag });
  assert.equal(cloud.profile(2).activity, true);
  // Une brève coupure passe inaperçue.
  first.server.closeAllConnections();
  events.length = 0;
  await wait(() => events.some((e) => e.type === 'refresh'));
  assert(!events.some((e) => e.type === 'disconnected'));
  // Après un redémarrage, les comptes restent et l'application demande une connexion.
  first.stop();
  await wait(() => events.some((e) => e.type === 'disconnected'));
  const second = await start(t, { dir: first.dir, port: first.port });
  await wait(() => events.some((e) => e.id === 1 && e.type === 'signed-out'));
  assert.equal((await cloud.request(1, 'login', { ...user(0), have: '' })).data.sync.full.who, 0);
  const { token } = cloud.profile(1);
  cloud.close(1);
  await new Promise((ok) => setTimeout(ok, 200));
  assert.equal((await second.call('state', {}, { authorization: 'Bearer ' + token })).status, 401);
  cloud.close(2);
});

test('Sauvegardes : copie complète et sept dernières conservées', async (t) => {
  const { service, dir, call, setupCode } = await start(t);
  const { token } = await (await call('register', { ...user(0), activation: setupCode })).json();
  const authorization = 'Bearer ' + token;
  for (const text of ['un', 'deux'])
    await call('state', { op: { type: 'post', channel: 'home-0-main', text } }, { authorization });
  const out = path.join(dir, 'sauvegardes');
  for (let day = 1; day <= 9; day++)
    backup(path.join(dir, 'kumo-accounts.json'), out, service, 7, new Date(Date.UTC(2026, 0, day)));
  const all = fs.readdirSync(out).sort();
  const names = all.filter((name) => name.endsWith('.json'));
  assert.equal(all.length - names.length, 7);
  assert.equal(all.filter((name) => name.endsWith('.progression')).length, 7);
  assert.equal(names.length, 7);
  assert.equal(names[0], 'kumo-2026-01-03.json');
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, names[6]))).state.messages.length, 2);
});
