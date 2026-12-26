'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { randomUUID, X509Certificate } = require('node:crypto');
const { makeServer } = require('./server.cjs');
const { createService } = require('./service.cjs');
const DM = require('./dist/e2ee.js');
const keys = require('./dist/keys.js');

const host = '127.0.0.1';
async function listen(t, service, invite) {
  const server = makeServer(service, host, invite);
  t.after(() => {
    if (server.listening) server.close();
    server.closeAllConnections();
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(0, host, ok));
  const port = server.address().port;
  const origin = (invite ? 'https://' : 'http://') + host + ':' + port;
  const base = invite ? '/' + invite + '/' : '/';
  function send(route, data, token, override = {}) {
    const headers = {
      origin,
      'content-type': 'application/json',
      'x-kumo-version': require('./dist/version.json').version,
      authorization: 'Bearer ' + (token || ''),
      ...override,
    };
    const options = { host, port, headers, method: data ? 'POST' : 'GET', path: route, agent: false };
    if (invite) options.ca = server.cert;
    return new Promise((ok, fail) => {
      const req = (invite ? https : http).request(options, (res) => {
        if (invite) assert.equal(res.socket.getPeerCertificate().fingerprint256, server.fingerprint);
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const content = Buffer.concat(chunks).toString('utf8');
          const mime = res.headers['content-type'];
          ok({
            status: res.statusCode,
            mime,
            body: mime === 'application/json' ? JSON.parse(content) : content,
          });
        });
      });
      req.on('error', fail);
      req.end(data && JSON.stringify(data));
    });
  }
  return {
    server,
    base,
    send,
    api: (action, input, token, headers) => send(base + 'api/' + action, input, token, headers),
  };
}

test('HTTP limité à la boucle locale et fichiers de thèmes autorisés', async (t) => {
  assert.throws(() => makeServer({}, '192.168.3.5'), /HTTP/);
  const local = await listen(t, {}, '');
  assert.equal((await local.send('/assets/themes/light.svg')).mime, 'image/svg+xml');
  assert.equal((await local.send('/assets/sky.webp')).mime, 'image/webp');
  assert.equal((await local.send('/assets/themes/aurore.webp')).status, 404);
  assert.equal((await local.send('/assets/themes/liquid.svg')).mime, 'image/svg+xml');
  assert.equal((await local.send('/assets/themes/fraunces.woff2')).mime, 'font/woff2');
  assert.equal((await local.send('/assets/%2e%2e/%2e%2e/server.cjs')).status, 404);
  assert.equal((await local.send('/')).status, 200);
});

test('Certificat local temporaire, origine HTTPS, limitation des tentatives et révocation du lien', async (t) => {
  const tokens = new Set();
  const fake = {
    has: (id) => tokens.has(id),
    logout: (id) => tokens.delete(id),
    expire() {},
    async request(id, action) {
      if (action === 'register') tokens.add(id);
      return { data: { ok: true } };
    },
  };
  const hostA = await listen(t, fake, randomUUID());
  const cert = new X509Certificate(hostA.server.cert);
  assert(cert.checkIP(host));
  assert.equal(cert.ca, false);
  assert.equal(cert.fingerprint256, hostA.server.fingerprint);
  assert.equal((await hostA.send('/')).status, 404);
  assert.equal((await hostA.send(hostA.base)).status, 200);
  assert.equal(
    (await hostA.api('register', {}, null, { origin: 'http://' + host + ':' + hostA.server.address().port }))
      .status,
    403,
  );
  const token = (await hostA.api('register', {})).body.token;
  assert.equal((await hostA.api('state', { op: { test: 'x'.repeat(5400000) } }, token)).status, 200);
  for (let i = 0; i < 17; i++) assert.equal((await hostA.api('vault-change', {}, token)).status, 200);
  assert.equal((await hostA.api('vault-change', {}, token)).status, 429);
  const hostB = await listen(t, fake, randomUUID());
  assert.notEqual(hostA.server.fingerprint, hostB.server.fingerprint);
  assert.equal((await hostB.api('state', {}, token)).status, 401);
  assert(tokens.has(token));
  await new Promise((ok) => hostA.server.close(ok));
  assert(!tokens.has(token));
});

test('MP chiffrés sur le serveur HTTPS, clés et texte absents en clair de la base', async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-https-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const file = path.join(tmp, 'accounts.json');
  const service = createService(file, { enabled: () => false });
  const { api } = await listen(t, service, randomUUID());
  async function create(index) {
    const dm = DM.create();
    const { auth } = await keys.fresh(randomUUID());
    const { proof } = auth;
    const res = await api('register', {
      name: 'Compte' + index,
      langue: 'fr',
      email: 'compte' + index + '@example.test',
      auth,
    });
    const { token, data } = res.body;
    const phrase = randomUUID();
    const vault = await dm.unlock(data, phrase);
    const state = async (op) => {
      const next = await api('state', { op: await dm.seal(op) }, token);
      assert.equal(next.status, 200);
      return dm.open(next.body.data);
    };
    await state({ type: 'publish-keys', vault });
    return { state, token, dm, phrase, proof };
  }
  const a = await create(0),
    b = await create(1);
  await a.state({ type: 'request', name: 'Compte1' });
  await b.state({ type: 'accept', member: 0 });
  await a.state();
  const op = { type: 'post', channel: 'dm-0-1', text: 'bonjour depuis HTTPS' };
  assert.equal((await api('state', { op }, a.token)).status, 400);
  await a.state({ type: 'dm-choice', channel: op.channel, choice: 'encrypted' });
  const [message] = (await a.state(op)).messages;
  assert.equal((await b.state()).messages[0].text, op.text);
  await a.state({ type: 'edit', id: message.id, text: 'correction confidentielle' });
  assert.equal((await b.state()).messages[0].text, 'correction confidentielle');
  const before = await a.state(),
    nextPhrase = randomUUID();
  const vault = await a.dm.rewrap(before, a.phrase, nextPhrase);
  const change = { expected: before.vault.wrapped, vault };
  assert.equal((await api('vault-change', { ...change, proof: b.proof }, a.token)).status, 400);
  assert.equal((await api('vault-change', { ...change, proof: a.proof }, a.token)).status, 200);
  assert.equal((await api('vault-change', { ...change, proof: a.proof }, a.token)).status, 400);
  assert((await a.state()).messages[0].locked);
  const rescue = await keys.newRescue();
  assert.equal((await api('recovery-key', { proof: a.proof, recovery: { proof: rescue.proof } }, a.token)).status, 200);
  const { auth } = await keys.fresh(randomUUID());
  const login = { name: 'Compte0', proof: auth.proof };
  assert.equal((await api('reset-key', { name: 'Compte0', proof: rescue.proof, auth })).status, 200);
  assert.equal((await api('state', {}, a.token)).status, 401);
  const restored = (await api('login', login)).body.data,
    fresh = DM.create();
  await fresh.unlock(restored, nextPhrase);
  assert.equal((await fresh.open(restored)).messages[0].text, 'correction confidentielle');
  const db = fs.readFileSync(file, 'utf8');
  for (const secret of [op.text, 'correction confidentielle', a.phrase, b.phrase, nextPhrase])
    assert(!db.includes(secret));
});
