'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const crypto = require('node:crypto');
const keys = require('./dist/keys.js');
const DM = require('./dist/e2ee.js');
const { createService } = require('./service.cjs');
const { createDevices, LIFE } = require('./sessions.cjs');
const { createKeeper } = require('./remember.cjs');
const { createCloud } = require('./cloud.cjs');
const { createCloudClient } = require('./cloud-client.cjs');
const { pack, check, guard, serverFeed } = require('./update.cjs');
const { publish, served } = require('./release.cjs');
const { version } = require('./dist/version.json');
const DAY = 24 * 3600000;
const provider = { enabled: () => false };
const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-compte-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const raw = (password, salt) => [...crypto.pbkdf2Sync(password, Buffer.from(salt), 600000, 32, 'sha256')];

// Un client minimal, avec les mêmes calculs que dist/compte.js.
function client(service, id) {
  const call = async (action, input) => (await service.request(id, action, input)).data;
  const dm = DM.create();
  return {
    dm,
    call,
    async login(name, password, extra) {
      const secret = await keys.derive(password, await call('prelogin', { name }));
      const answer = await service.request(id, 'login', { name, proof: secret.proof, ...extra });
      return { ...answer, secret };
    },
    async register(name, password, extra) {
      const made = await keys.fresh(password);
      const answer = await service.request(id, 'register', {
        name,
        email: name + '@example.test',
        langue: 'fr',
        auth: made.auth,
        ...extra,
      });
      return { ...answer, secret: { proof: made.auth.proof, vaultKey: made.vaultKey } };
    },
    async open(op) {
      return dm.open(await call('state', { op: op && (await dm.seal(op)) }));
    },
    async vault(secret) {
      const vault = await dm.unlock(await call('state'), secret.vaultKey);
      if (vault) await call('state', { op: { type: 'publish-keys', vault } });
      return this.open();
    },
  };
}
async function friends(service) {
  const a = client(service, 'a'),
    b = client(service, 'b');
  const sa = (await a.register('Aube', 'mot de passe aube')).secret,
    sb = (await b.register('Brume', 'mot de passe brume')).secret;
  await a.vault(sa);
  await b.vault(sb);
  await a.open({ type: 'request', name: 'Brume' });
  await b.open({ type: 'accept', member: 0 });
  await a.open();
  await a.open({ type: 'post', channel: 'dm-0-1', text: 'premier secret' });
  return { a, b, sa, sb };
}

test('Le mot de passe donne deux secrets séparés, et un serveur hostile ne peut pas abaisser le calcul', async () => {
  const { auth, vaultKey } = await keys.fresh('un bon mot de passe');
  assert.equal(vaultKey.extractable, false);
  const again = await keys.derive('un bon mot de passe', { ...auth, scheme: 2 });
  assert.deepEqual(again.proof, auth.proof);
  // Même sel annoncé comme « ancien compte » : ni la preuve ni la racine du nouveau calcul ne sortent.
  const downgraded = await keys.derive('un bon mot de passe', { ...auth, scheme: 1 });
  assert.equal(downgraded.vaultKey, null);
  const root = crypto.pbkdf2Sync(
    'un bon mot de passe',
    Buffer.concat([Buffer.from('Kumo compte v2|'), Buffer.from(auth.salt)]),
    600000,
    32,
    'sha256',
  );
  assert.notDeepEqual(downgraded.proof, [...root]);
  assert.notDeepEqual(auth.proof, [...root]);
  for (const bad of [{ iterations: 1000 }, { iterations: 1e9 }, { salt: [1] }, { scheme: 3 }])
    await assert.rejects(keys.derive('x', { scheme: 2, ...auth, ...bad }), /Paramètres/);
  await assert.rejects(keys.fresh('court'));
  await assert.rejects(keys.fresh('        '));
});

test('Ancien compte : empreinte protégée au démarrage, connexion sans envoyer le mot de passe, puis mise à niveau', async (t) => {
  const file = path.join(temp(t), 'db.json');
  await createService(file, provider).request('x', 'register', {
    name: 'Ancien', email: 'ancien@example.test', langue: 'fr', password: 'ancien mot de passe',
  });
  // Rétablir exactement le format de la version 0.7.0.
  const old = JSON.parse(fs.readFileSync(file, 'utf8')),
    salt = [...crypto.randomBytes(16)],
    hash = raw('ancien mot de passe', salt),
    rescueKey = 'ABCD-0123-4567-89AB-CDEF-0123-4567-89AB';
  const legacy = await DM.create().unlock({ who: 0, vault: null }, 'une ancienne phrase secrète');
  old.credentials[0] = {
    salt, iterations: 600000, hash, email: 'ancien@example.test', verified: false,
    recovery: [...crypto.createHash('sha256').update(rescueKey.replaceAll('-', '')).digest()],
  };
  old.state.dmKeys = { 0: legacy };
  delete old.decoy;
  fs.writeFileSync(file, JSON.stringify(old));
  const service = createService(file, provider);
  const disk = JSON.parse(fs.readFileSync(file, 'utf8')).credentials[0];
  assert.equal(disk.scheme, 1);
  assert.notDeepEqual(disk.hash, hash);
  const a = client(service, 'a');
  // L'empreinte lue dans la base protégée n'ouvre pas le compte.
  await assert.rejects(a.call('login', { name: 'Ancien', proof: disk.hash }), /incorrect/);
  await assert.rejects(a.login('Ancien', 'mauvais mot de passe'), /incorrect/);
  const { secret, data } = await a.login('Ancien', 'ancien mot de passe', { remember: true });
  assert.equal(secret.scheme, 1);
  assert.equal(data.vault.v, 1, 'l’ancien coffre reste intact tant que la phrase n’est pas saisie');
  const made = await keys.fresh('ancien mot de passe');
  await assert.rejects(a.call('auth-upgrade', { proof: made.auth.proof, auth: made.auth }), /incorrect/);
  await a.call('auth-upgrade', { proof: secret.proof, auth: made.auth });
  await assert.rejects(a.call('auth-upgrade', { proof: made.auth.proof, auth: made.auth }), /déjà à jour/);
  // Une réponse perdue se rattrape : les paramètres relus donnent la nouvelle preuve.
  assert.equal((await a.call('auth-params')).scheme, 2);
  await assert.rejects(client(service, 'b').call('login', { name: 'Ancien', proof: secret.proof }), /incorrect/);
  const second = client(service, 'b');
  const { secret: next } = await second.login('ancien@example.test', 'ancien mot de passe');
  // La phrase est saisie une dernière fois : même clé publique, coffre lié au mot de passe.
  const view = await a.call('state');
  const vault = await a.dm.rewrap(view, 'une ancienne phrase secrète', next.vaultKey);
  assert.equal(vault.v, 2);
  assert.equal(vault.pub, legacy.pub);
  await a.call('vault-change', { proof: next.proof, vault, expected: legacy.wrapped });
  await second.vault(next);
  assert.equal(second.dm.status().locked, false);
  // L'ancienne clé de secours ouvre toujours le compte, mais elle prévient pour les messages.
  const rescue = await keys.rescue(rescueKey);
  const opened = await a.call('recovery-open', { name: 'Ancien', proof: rescue.proof });
  assert.deepEqual([opened.vault, opened.lost], [null, true]);
});

test('Une identité inconnue ressemble à un compte, de façon stable après redémarrage', async (t) => {
  const file = path.join(temp(t), 'db.json');
  const service = createService(file, provider);
  await client(service, 'a').register('Aube', 'mot de passe aube');
  const ask = async (s, name) => (await s.request('z', 'prelogin', { name })).data;
  const ghost = await ask(service, 'Fantome');
  assert.deepEqual(Object.keys(ghost).sort(), Object.keys(await ask(service, 'Aube')).sort());
  assert.deepEqual(ghost, await ask(service, 'FANTOME'));
  assert.notDeepEqual(ghost.salt, (await ask(service, 'Autre')).salt);
  assert.deepEqual(ghost, await ask(createService(file, provider), 'Fantome'));
});

test('Changer le mot de passe réemballe le coffre dans la même écriture, ou ne change rien', async (t) => {
  const file = path.join(temp(t), 'db.json');
  const service = createService(file, provider);
  const { a, b, sa } = await friends(service);
  const before = await a.call('state');
  const made = await keys.fresh('nouveau mot de passe');
  const body = { proof: sa.proof, auth: made.auth, expected: before.vault.wrapped };
  await assert.rejects(a.call('password-change', body), /protection/);
  await assert.rejects(a.call('password-change', { ...body, vault: (await b.call('state')).vault }));
  await assert.rejects(a.call('password-change', { ...body, vault: before.vault }));
  const good = await a.dm.rewrap(before, sa.vaultKey, made.vaultKey);
  await assert.rejects(a.call('password-change', { ...body, vault: good, expected: 'périmé' }));
  await assert.rejects(a.call('password-change', { ...body, vault: good, proof: made.auth.proof }), /incorrect/);
  // Après tous ces refus, l'ancien mot de passe ouvre encore le compte et les messages.
  const other = client(service, 'c');
  await other.vault((await other.login('Aube', 'mot de passe aube')).secret);
  assert.equal((await other.open()).messages[0].text, 'premier secret');
  await a.call('password-change', { ...body, vault: good });
  assert(service.has('a') && !service.has('c'));
  assert.equal((await a.open()).messages[0].text, 'premier secret', 'la session courante reste ouverte');
  await assert.rejects(other.login('Aube', 'mot de passe aube'), /incorrect/);
  const fresh = client(createService(file, provider), 'd');
  await fresh.vault((await fresh.login('Aube', 'nouveau mot de passe')).secret);
  assert.equal((await fresh.open()).messages[0].text, 'premier secret');
  const disk = fs.readFileSync(file, 'utf8');
  for (const secret of ['nouveau mot de passe', 'premier secret', JSON.stringify(made.auth.proof)])
    assert(!disk.includes(secret));
});

test('Mot de passe oublié : la clé de secours restaure les messages, le code par e-mail crée de nouvelles clés', async (t) => {
  const sent = [];
  const mail = { enabled: () => sent.on, send: async (m) => sent.push(m) };
  const service = createService(path.join(temp(t), 'db.json'), mail);
  const { a, b, sa } = await friends(service);
  const view = await a.call('state'),
    rescue = await keys.newRescue();
  const copy = await a.dm.rewrap(view, sa.vaultKey, rescue.vaultKey);
  await assert.rejects(
    a.call('recovery-key', { proof: sa.proof, recovery: { proof: rescue.proof, vault: (await b.call('state')).vault } }),
  );
  const { account } = await a.call('recovery-key', { proof: sa.proof, recovery: { proof: rescue.proof, vault: copy } });
  assert.equal(account.rescue, true);
  const typed = await keys.rescue(rescue.key.toLowerCase().replaceAll('-', ' '));
  const x = client(service, 'x');
  await assert.rejects(x.call('recovery-open', { name: 'Aube', proof: sa.proof }), /incorrect/);
  const opened = await x.call('recovery-open', { name: 'Aube', proof: typed.proof });
  const made = await keys.fresh('après la clé de secours');
  const vault = await x.dm.rewrap({ who: opened.who, vault: opened.vault }, typed.vaultKey, made.vaultKey);
  await x.call('reset-key', { name: 'Aube', proof: typed.proof, auth: made.auth, vault });
  assert(!service.has('a'));
  await assert.rejects(x.call('recovery-open', { name: 'Aube', proof: typed.proof }), /incorrect/);
  await x.vault((await x.login('Aube', 'après la clé de secours')).secret);
  assert.equal((await x.open()).messages[0].text, 'premier secret');
  // Par e-mail : personne ne peut ouvrir l'ancien coffre. Nouvelle clé, ami prévenu, envoi bloqué.
  sent.on = true;
  await x.call('email-code', { proof: made.auth.proof, email: 'aube@example.test' });
  await x.call('email-change', { proof: made.auth.proof, email: 'aube@example.test', code: sent.at(-1).code });
  await x.call('reset-request', { email: 'aube@example.test' });
  const last = await keys.fresh('après un e-mail');
  await x.call('reset-confirm', { email: 'aube@example.test', code: sent.at(-1).code, auth: last.auth });
  const y = client(service, 'y');
  const { secret, data } = await y.login('Aube', 'après un e-mail');
  assert.equal(data.vault, null);
  const after = await y.vault(secret);
  assert.equal(after.messages[0].locked, true);
  assert.equal((await b.open()).messages[0].text, 'premier secret');
  assert(b.dm.status('dm-0-1').changed);
  await assert.rejects(b.dm.seal({ type: 'post', channel: 'dm-0-1', text: 'x' }), /changé/);
});

test('Clé conservée sur l’appareil : non exportable, liée au compte et au coffre', async (t) => {
  const service = createService(path.join(temp(t), 'db.json'), provider);
  const { a, b, sa } = await friends(service);
  const kept = structuredClone(a.dm.keep());
  assert.equal(kept.privateKey.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('pkcs8', kept.privateKey));
  const reopened = DM.create();
  const view = await a.call('state');
  assert.equal(reopened.restore(await b.call('state'), kept), false);
  assert.equal(reopened.restore({ ...view, vault: null }, kept), false);
  assert.equal(reopened.restore(view, kept), true);
  assert.equal((await reopened.open(view)).messages[0].text, 'premier secret');
  // Remplacer les clés invalide la copie locale et la copie de secours.
  const rescue = await keys.newRescue();
  await a.call('recovery-key', {
    proof: sa.proof,
    recovery: { proof: rescue.proof, vault: await a.dm.rewrap(view, sa.vaultKey, rescue.vaultKey) },
  });
  const vault = await DM.create().unlock({ who: 0, vault: null }, sa.vaultKey);
  await assert.rejects(a.call('vault-change', { proof: sa.proof, vault, expected: view.vault.wrapped }));
  await a.call('vault-change', { proof: sa.proof, vault, expected: view.vault.wrapped, reset: true });
  assert.equal(DM.create().restore(await a.call('state'), kept), false);
  assert.equal((await a.call('recovery-open', { name: 'Aube', proof: rescue.proof })).vault, null);
});

test('Rester connecté : redémarrage, expiration glissante de 30 jours et limite de 12 h des autres sessions', async (t) => {
  const file = path.join(temp(t), 'db.json');
  let now = Date.now();
  const options = { clock: () => now };
  const start = () => createService(file, provider, () => true, options);
  let service = start();
  const { device } = await client(service, 'a').register('Aube', 'mot de passe aube', { remember: true });
  const plain = await client(service, 'b').login('Aube', 'mot de passe aube');
  assert.equal(plain.device, undefined);
  assert.match(device, /^[\w-]{43}$/);
  const disk = fs.readFileSync(file + '.sessions', 'utf8');
  assert(!disk.includes(device) && disk.includes(crypto.createHash('sha256').update(device).digest('hex')));
  assert.equal(fs.statSync(file + '.sessions').mode & 0o777, 0o600);
  // Le jeton n'ouvre rien directement : il faut passer par « resume ».
  await assert.rejects(service.request(device, 'state'), /Connexion requise/);
  now += 11 * 3600000;
  service.expire();
  assert(service.has('a') && service.has('b'));
  now += 2 * 3600000;
  service.expire();
  assert(!service.has('a') && !service.has('b'), 'la limite de 12 h s’applique toujours en mémoire');
  const resume = (s, id = 'r') => s.request(id, 'resume', { device });
  assert.equal((await resume(service)).data.who, 0);
  service.close();
  service = start();
  assert.equal((await resume(service)).data.who, 0);
  for (let i = 0; i < 3; i++) {
    now += 25 * DAY;
    service.close();
    service = start();
    assert.equal((await resume(service)).data.who, 0, 'chaque visite prolonge de 30 jours');
  }
  service.expire();
  now += LIFE + 1;
  await assert.rejects(resume(start()), /terminée/);
  await assert.rejects(service.request('r2', 'resume', { device: 'inconnu' }), /terminée/);
  await assert.rejects(service.request('r2', 'resume', {}), /terminée/);
});

test('Révocation : mot de passe, bannissement, déconnexion, autres sessions et arrêt brutal', async (t) => {
  const file = path.join(temp(t), 'db.json');
  const service = createService(file, provider, () => true);
  await client(service, 'root').register('Chef', 'mot de passe chef');
  const a = client(service, 'a');
  const first = await a.register('Aube', 'mot de passe aube', { remember: true });
  const again = async () => (await client(service, crypto.randomUUID()).login('Aube', 'mot de passe aube', { remember: true })).device;
  const alive = async (device, s = service) => {
    const id = crypto.randomUUID();
    const ok = await s.request(id, 'resume', { device }).then(() => true, () => false);
    s.logout(id);
    return ok;
  };
  let second = await again();
  assert((await alive(first.device)) && (await alive(second)));
  await a.call('sessions-close');
  assert((await alive(first.device)) && !(await alive(second)), 'fermer les autres sessions');
  assert(!(await alive(second, createService(file, provider))), 'la révocation survit au redémarrage');
  // Fermer une fenêtre garde l'appareil, se déconnecter l'oublie pour tous ses onglets.
  await service.request('tab', 'resume', { device: first.device });
  await service.request('tab', 'logout', { keep: true });
  assert(await alive(first.device));
  await service.request('tab', 'resume', { device: first.device });
  await a.call('logout');
  assert(!service.has('tab') && !(await alive(first.device)));
  // Mot de passe : l'appareil courant reste, les autres tombent, même si le fichier n'a pas suivi.
  const { device, secret } = await a.login('Aube', 'mot de passe aube', { remember: true });
  second = await again();
  const stale = fs.readFileSync(file + '.sessions');
  const made = await keys.fresh('un autre mot de passe');
  await a.call('password-change', { proof: secret.proof, auth: made.auth });
  assert((await alive(device)) && !(await alive(second)));
  const copy = path.join(path.dirname(file), 'copie.json');
  fs.copyFileSync(file, copy);
  fs.writeFileSync(copy + '.sessions', stale);
  const crashed = createService(copy, provider);
  assert(!(await alive(second, crashed)) && !(await alive(device, crashed)));
  await service.request('root', 'state', { op: { type: 'moderate', action: 'ban', member: 1 } });
  assert(!(await alive(device)));
  // Fichier abîmé : aucune session n'est accordée et le service démarre.
  fs.writeFileSync(copy + '.sessions', '{"devices":[{"id":"x"},');
  assert(!(await alive(device, createService(copy, provider))));
});

test('Appareils : nombre limité par compte et échec d’écriture sans jeton fantôme', (t) => {
  const file = path.join(temp(t), 'sessions');
  const devices = createDevices(file, () => 'empreinte');
  const tokens = Array.from({ length: 25 }, () => devices.issue(3).token);
  assert.equal(tokens.filter((token) => devices.find(token)).length, 20);
  const blocked = createDevices(path.join(file, 'impossible'), () => 'x');
  assert.throws(() => blocked.issue(1));
});

async function start(t, given = {}) {
  const probe = http.createServer();
  const port = given.port || (await new Promise((ok) => probe.listen(0, '127.0.0.1', () => ok(probe.address().port))));
  await new Promise((ok) => probe.close(ok));
  const dir = given.dir || temp(t),
    url = 'http://localhost:' + port;
  const cloud = createCloud({ KUMO_URL: url, KUMO_DATA: dir }, provider);
  await new Promise((ok) => cloud.server.listen(port, '127.0.0.1', ok));
  const stop = () => {
    if (cloud.server.listening) cloud.server.close();
    cloud.server.closeAllConnections();
  };
  t.after(stop);
  const call = async (action, input, token) => {
    const res = await fetch(url + '/api/' + action, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-kumo-version': version, authorization: 'Bearer ' + (token || '') },
      body: JSON.stringify(input || {}),
    });
    return { status: res.status, ...(await res.json()) };
  };
  return { ...cloud, port, dir, url, call, stop };
}
const wait = async (ready) => {
  for (let i = 0; i < 300 && !ready(); i++) await new Promise((ok) => setTimeout(ok, 20));
  assert(ready(), 'Délai dépassé');
};

test('HTTP : mots de passe refusés, reprise après redémarrage et application de bureau', async (t) => {
  const first = await start(t);
  for (const input of [{ password: 'x' }, { current: 'x' }, { key: 'x' }])
    assert.match((await first.call('login', { name: 'Aube', ...input })).error, /Actualise/);
  const made = await keys.fresh('mot de passe aube');
  const account = { name: 'Aube', email: 'aube@example.test', langue: 'fr', auth: made.auth };
  const page = await (await fetch(first.url)).text();
  assert.match(page, /data-remember/);
  const web = await first.call('register', { ...account, activation: first.setupCode, remember: true });
  assert.equal((await first.call('state', {}, web.device)).status, 401);
  // Trousseau simulé : le jeton est chiffré, et rien n'est écrit sans trousseau réel.
  const safeStorage = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (s) => Buffer.from(s).map((v) => v ^ 77),
    decryptString: (b) => Buffer.from(b.map((v) => v ^ 77)).toString(),
  };
  const box = path.join(first.dir, 'appareils.bin');
  const weak = createKeeper({ safeStorage: { ...safeStorage, getSelectedStorageBackend: () => 'basic_text' }, file: box, platform: 'linux' });
  assert.equal(weak.set('ici', 'jeton'), false);
  assert.equal(createKeeper({ file: box }).set('ici', 'jeton'), false);
  assert(!fs.existsSync(box));
  const keeper = () => createKeeper({ safeStorage, file: box, platform: 'linux' });
  const events = [];
  const desk = (k) => createCloudClient({ fetch, version, origin: first.url, keeper: k, send: (id, e) => events.push({ id, ...e }) });
  let app = desk(keeper());
  const answer = await app.request(1, 'login', { name: 'Aube', proof: made.auth.proof, remember: true, have: '' });
  assert.equal(answer.remembered, true);
  assert(!answer.device && !answer.token, 'la page ne voit aucun jeton');
  assert(!fs.readFileSync(box, 'utf8').includes(keeper().get(first.url)));
  app.close(1);
  // Réouverture de l'application, puis redémarrage du serveur sous une fenêtre ouverte.
  app = desk(keeper());
  assert.equal((await app.request(5, 'state', { have: '' })).data.sync.full.who, 0);
  first.stop();
  await wait(() => events.some((e) => e.type === 'disconnected'));
  const second = await start(t, { dir: first.dir, port: first.port });
  events.length = 0;
  await wait(() => events.some((e) => e.id === 5 && e.type === 'refresh'));
  assert(!events.some((e) => e.type === 'signed-out'));
  assert.equal((await app.request(5, 'state', { have: '' })).data.sync.full.who, 0);
  const back = await second.call('resume', { device: web.device });
  assert.equal(back.data.who, 0);
  assert.equal((await second.call('state', {}, back.token)).data.who, 0);
  // Déconnexion volontaire : le jeton disparaît des deux côtés.
  await app.request(5, 'logout');
  assert.equal(keeper().get(first.url), '');
  assert((await app.request(5, 'state')).expired);
  assert.equal((await second.call('resume', { device: web.device })).status, 200);
  await second.call('sessions-close', {}, back.token);
  app.close(5);
});

test('Mises à jour : paquet signé servi par Kumo, vérifié par l’application, sans retour en arrière', async (t) => {
  const { url, dir } = await start(t);
  const app = path.join(temp(t), 'app');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pem = publicKey.export({ format: 'pem', type: 'spki' });
  fs.mkdirSync(path.join(app, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(app, 'release.pub'), pem);
  const install = (v) => fs.writeFileSync(path.join(app, 'dist/version.json'), JSON.stringify({ version: v }));
  install('0.1.0');
  const feed = serverFeed(url),
    dest = served(dir);
  assert.equal((await fetch(feed)).status, 404);
  assert.equal((await check(app, false, feed)).unconfigured, true);
  const bundle = pack(__dirname, privateKey);
  const older = (v, key = privateKey) => {
    const payload = JSON.stringify({ version: v, notes: '', files: {} });
    return JSON.stringify({ payload, signature: crypto.sign(null, Buffer.from(payload), key).toString('base64') });
  };
  const text = JSON.stringify(bundle);
  assert.throws(() => publish(text.replace('"signature":"', '"signature":"AAAA'), dest, pem), /signature/);
  assert.throws(() => publish(older('9.0.0', crypto.generateKeyPairSync('ed25519').privateKey), dest, pem), /signature/);
  assert.equal(publish(text, dest, pem), version);
  assert.throws(() => publish(older('0.0.9'), dest, pem), /déjà publiée/);
  const head = await fetch(feed, { method: 'HEAD' });
  assert.equal(head.headers.get('x-kumo-release'), version);
  assert.equal((await check(app, false, feed)).available, true);
  // Un serveur hostile qui remplace le paquet, ou annonce une fausse version, n'obtient rien.
  fs.writeFileSync(dest, JSON.stringify({ ...bundle, payload: bundle.payload.replace('notes', 'pirate') }));
  await assert.rejects(check(app, true, feed), /signature/);
  fs.writeFileSync(dest, older('0.0.9'));
  assert.equal((await check(app, true, feed)).available, false);
  fs.writeFileSync(dest, text);
  install(version);
  assert.equal((await check(app, true, feed)).available, false, 'même version : rien à installer');
  install('99.0.0');
  assert.equal((await check(app, true, feed)).available, false, 'version antérieure refusée');
  install('0.1.0');
  let place = '';
  const gate = guard(app, () => place || path.join(dir, 'absent.json'), path.join(dir, 'required.json'));
  assert.equal((await gate.inspect()).unconfigured, true);
  place = feed;
  assert.equal((await gate.apply()).version, version);
  assert.equal(JSON.parse(fs.readFileSync(path.join(app, 'dist/version.json'))).version, version);
  for (const name of ['sessions.cjs', 'remember.cjs', 'dist/keys.js']) assert(fs.existsSync(path.join(app, name)));
});

function browser(...names) {
  const context = { localStorage: { getItem: () => null, setItem() {} }, setInterval() {}, matchMedia: () => ({}), document: { addEventListener() {} } };
  const code = names.map((n) => fs.readFileSync(path.join(__dirname, 'dist', n + '.js'), 'utf8')).join('\n');
  return vm.runInNewContext(code + '\n;({ q: KumoVoiceQuality, s: KumoSounds })', context);
}
test('Voix : Opus stéréo avec FEC, débit selon le préréglage, le nombre et les pertes', () => {
  const { q } = browser('sounds', 'voice-quality');
  const sdp = ['v=0', 'm=audio 9 UDP/TLS/RTP/SAVPF 111 0', 'a=rtpmap:111 opus/48000/2', 'a=fmtp:111 minptime=10;useinbandfec=0', 'a=rtpmap:0 PCMU/8000', 'm=video 9 UDP/TLS/RTP/SAVPF 96', 'a=rtpmap:96 VP8/90000', ''].join('\r\n');
  const out = q.tune({ type: 'offer', sdp });
  assert.match(out.sdp, /a=fmtp:111 minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000\r\n/);
  assert.equal(q.tune(out).sdp, out.sdp, 'sans effet la seconde fois');
  assert.match(q.tune({ type: 'offer', sdp: sdp.replace(/a=fmtp.*\r\n/, '') }).sdp, /opus\/48000\/2\r\na=fmtp:111 /);
  const cfg = { echo: true, noise: true, gain: true };
  assert.equal(q.constraints(cfg).echoCancellation, true);
  assert.equal(q.target(1), 64000);
  q.save({ preset: 'musique' });
  assert.equal(q.constraints(cfg).echoCancellation, false);
  assert.equal(q.constraints(cfg).channelCount.ideal, 2);
  assert.deepEqual([q.target(1), q.target(5), q.target(9), q.target(1, 1), q.target(1, 99)], [128000, 96000, 48000, 96000, 24000]);
  assert.deepEqual([q.grade({}), q.grade({ loss: 0.04 }), q.grade({ rtt: 0.6 })], [3, 2, 1]);
});
test('Sons : +20 %, limiteur transparent à bas niveau et jamais saturé, gestes distincts', () => {
  const { s } = browser('sounds', 'voice-quality');
  assert.equal(s.BOOST, 1.2);
  const curve = s.limiterCurve();
  const at = (x) => curve[Math.round(((x / 4 + 1) / 2) * (curve.length - 1))];
  assert(Math.abs(at(0.05) - 0.05) < 0.002 && Math.abs(at(-0.5) + 0.5) < 0.002);
  assert(Math.max(...curve) < 0.9701 && Math.min(...curve) > -0.9701);
  for (let i = 1; i < curve.length; i++) assert(curve[i] >= curve[i - 1]);
  const names = ['mute', 'unmute', 'deafen', 'undeafen', 'join', 'leave', 'message'];
  assert.equal(new Set(names.map((n) => JSON.stringify(s.recipes[n]))).size, names.length);
});
