'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');
const { mailer, createChallenges } = require('./mail.cjs');
const { createService } = require('./service.cjs');
const { randomUUID } = require('node:crypto');
function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-mail-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'data');
}
function mock() {
  const sent = [];
  return { sent, enabled: () => true, send: async (payload) => sent.push(payload) };
}
test('Inscription avec code, adresse confidentielle, vérification, récupération et révocation', async (t) => {
  const provider = mock(),
    file = temp(t);
  const service = createService(file, provider);
  const req = (...args) => service.request(...args).then((r) => r.data);
  const first = { langue: 'fr', email: 'Lune@EXAMPLE.test', name: 'Lune', password: randomUUID() };
  const addr = first.email.toLowerCase();
  const second = { langue: 'en', email: 'other@example.test', name: 'Matin', password: randomUUID() };
  await assert.rejects(req('a', 'register', first), /Code/);
  await req('a', 'registration-code', first);
  const code = provider.sent.at(-1).code;
  assert.equal(provider.sent[0].to, addr);
  assert.match(code, /^[0-9]{6}$/);
  await assert.rejects(req('b', 'register', { ...first, name: 'Soleil', code }), /Code/);
  const one = await req('a', 'register', { ...first, code });
  assert.equal(one.account.verified, true);
  await assert.rejects(req('b', 'registration-code', { ...second, email: addr }), /adresse/);
  await req('b', 'registration-code', second);
  await req('b', 'register', { ...second, code: provider.sent.at(-1).code });
  const view = await req('b', 'state', { op: { type: 'request', name: 'Lune' } });
  assert(!JSON.stringify(view).includes(addr));
  await req('c', 'login', { name: addr, password: first.password });
  let revoked = false;
  service.subscribe('c', (ev) => {
    if (ev.type === 'signed-out') revoked = true;
  });
  const change = { email: 'night@example.test', password: first.password };
  await assert.rejects(req('a', 'email-code', { ...change, password: 'wrong' }));
  await req('a', 'email-code', change);
  const updated = await req('a', 'email-change', { ...change, code: provider.sent.at(-1).code });
  assert(updated.account.verified);
  const count = provider.sent.length;
  const reset = await req('x', 'reset-request', { email: addr });
  assert.equal(provider.sent.length, count);
  assert.deepEqual(reset, await req('x', 'reset-request', { email: change.email }));
  const recovery = { email: change.email, code: provider.sent.at(-1).code, password: randomUUID() };
  await req('x', 'reset-confirm', recovery);
  assert(!service.has('a') && !service.has('c') && revoked && service.has('b'));
  await assert.rejects(req('x', 'reset-confirm', recovery));
  await assert.rejects(req('a', 'login', first));
  await req('a', 'login', { name: change.email, password: recovery.password });
  assert(!fs.readFileSync(file, 'utf8').includes(recovery.password));
});
test('Clé de secours unique et anciens comptes sans e-mail', async (t) => {
  const file = temp(t),
    provider = mailer({ env: {} });
  const user = { name: 'Brise', langue: 'fr', email: 'brise@example.test', password: randomUUID() };
  await createService(file, provider).request(0, 'register', user);
  const old = JSON.parse(fs.readFileSync(file, 'utf8'));
  delete old.credentials[0].email;
  fs.writeFileSync(file, JSON.stringify(old));
  const service = createService(file, provider);
  await service.request('a', 'login', user);
  await service.request('a', 'email-change', user);
  await assert.rejects(service.request('a', 'recovery-key', { password: 'erroné' }));
  const {
    data: { key },
  } = await service.request('a', 'recovery-key', user);
  assert(!fs.readFileSync(file, 'utf8').includes(key));
  const next = { name: user.email, key, password: randomUUID() };
  await service.request('b', 'reset-key', next);
  assert(!service.has('a'));
  await assert.rejects(service.request('b', 'reset-key', next));
  const answer = await service.request('b', 'login', next);
  assert.deepEqual(answer.data.account, { email: user.email, verified: false, hasRecovery: false });
});
test('Codes liés à une action, délai de renvoi, nombre d’essais, expiration et non-réutilisation', async () => {
  let clock = 1;
  const provider = mock(),
    c = createChallenges(provider, () => clock);
  const issue = () => c.issue('register', 'a@example.test', 'username');
  const use = (val, purpose = 'register') => c.consume(purpose, 'a@example.test', 'username', val);
  await issue();
  await assert.rejects(issue());
  const first = provider.sent.at(-1).code;
  assert.throws(() => use(first, 'reset'));
  for (let i = 0; i < 5; i++) assert.throws(() => use('incorrect'));
  assert.throws(() => use(first));
  clock += 60000;
  await issue();
  clock += 600001;
  assert.throws(() => use(provider.sent.at(-1).code));
  await issue();
  const fresh = provider.sent.at(-1).code;
  use(fresh);
  assert.throws(() => use(fresh));
});
test('SMTP simulé, aucun mot de passe exposé, écriture réservée à un trousseau sécurisé', async (t) => {
  const file = temp(t),
    sent = [];
  const cfg = { host: 'smtp.example.test', port: 465, from: 'test@example.test', pass: randomUUID() };
  const options = {
    file,
    env: {},
    makeTransport: () => ({
      verify: async () => true,
      sendMail: async (msg) => {
        sent.push(msg);
        return { accepted: [msg.to] };
      },
    }),
  };
  const app = mailer(options);
  const config = await app.configure('save', cfg);
  assert(!('pass' in config) && !fs.existsSync(file));
  await app.send({ purpose: 'reset', to: 'a@example.test', code: '001234' });
  assert(sent[0].text.includes('001234') && sent[0].html.includes('001234'));
  assert(!JSON.stringify(sent).includes(cfg.pass));
  const safeStorage = {
    isAsyncEncryptionAvailable: async () => true,
    getSelectedStorageBackend: () => 'kwallet6',
    encryptStringAsync: async (txt) => Buffer.from(txt).reverse(),
    decryptStringAsync: async (buf) => ({ result: buf.reverse().toString() }),
  };
  const stored = mailer({ ...options, safeStorage });
  assert.equal((await stored.configure('save', cfg)).source, 'vault');
  assert(!fs.readFileSync(file, 'utf8').includes(cfg.pass));
  const restored = mailer({ ...options, safeStorage });
  await restored.ready;
  assert(restored.enabled());
  await restored.configure('remove');
  assert(!fs.existsSync(file));
});

test('Connexion · corriger la ponctuation du domaine sans changer l’inscription ni le mot de passe', async () => {
  const accounts = require('./dist/accounts.js');
  const db = accounts.fresh();
  const person = { name: 'Soleil', langue: 'fr', email: 'soleil@example.test', password: randomUUID() };
  const id = await accounts.authenticate(db, 'register', person);
  const credentials = structuredClone(db.credentials);
  const name = '  Soleil@EXAMPLE;test  ';
  assert.equal(await accounts.authenticate(db, 'login', { name, password: person.password }), id);
  await assert.rejects(accounts.authenticate(db, 'login', { name, password: randomUUID() }), /incorrect/);
  assert.equal(await accounts.authenticate(db, 'login', person), id);
  assert.equal(accounts.loginName('soleil;test@example.test'), 'soleil;test@example.test');
  assert.equal(accounts.loginName('Soleil'), 'Soleil');
  assert.throws(() => accounts.email('soleil@example;test'), /e-mail/);
  assert.deepEqual(db.credentials, credentials);
});
