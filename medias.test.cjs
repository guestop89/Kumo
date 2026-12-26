'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { pbkdf2Sync, hkdfSync } = require('node:crypto');
const { createCloud, backup } = require('./cloud.cjs');
const { createCloudClient } = require('./cloud-client.cjs');
const { createService } = require('./service.cjs');
const { makeServer } = require('./server.cjs');
const { createGifs } = require('./gifs.cjs');
const { PART } = require('./fichiers.cjs');
const model = require('./dist/model.js');
const media = require('./dist/medias-model.js');
const DM = require('./dist/e2ee.js');
const { version } = require('./dist/version.json');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
// Comme le vrai client : la preuve part sur le réseau, jamais le mot de passe.
const user = (i) => {
  const salt = Array(16).fill(i),
    root = pbkdf2Sync('mot-de-passe-' + i, Buffer.from(['Kumo compte v2|', ...salt].flatMap((v) => (typeof v === 'string' ? [...Buffer.from(v)] : v))), 600000, 32, 'sha256');
  const proof = [...Buffer.from(hkdfSync('sha256', root, Buffer.alloc(0), 'Kumo connexion', 32))];
  return { name: 'membre' + i, email: `m${i}@example.com`, langue: 'fr', proof, auth: { salt, iterations: 600000, proof } };
};
async function start(t, env = {}, medias = {}) {
  const probe = http.createServer();
  const port = await new Promise((ok) => probe.listen(0, '127.0.0.1', () => ok(probe.address().port)));
  await new Promise((ok) => probe.close(ok));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-medias-'));
  const url = 'http://localhost:' + port;
  const cloud = createCloud({ KUMO_URL: url, KUMO_DATA: dir, ...env }, { enabled: () => false }, medias);
  await new Promise((ok) => cloud.server.listen(port, '127.0.0.1', ok));
  t.after(() => {
    cloud.server.close();
    cloud.server.closeAllConnections();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const raw = (action, body, headers) =>
    fetch(url + '/api/' + action, { method: 'POST', headers: { 'x-kumo-version': version, ...headers }, body });
  async function member(i, code) {
    const res = await raw('register', JSON.stringify({ ...user(i), activation: code }), { 'content-type': 'application/json' });
    const { token, data, error } = await res.json();
    assert.ok(token, error);
    const auth = { authorization: 'Bearer ' + token };
    const call = async (action, input) => {
      const r = await (await raw(action, JSON.stringify(input || {}), { ...auth, 'content-type': 'application/json' })).json();
      if (r.error) throw Error(r.error);
      return r.data;
    };
    const part = async (id, offset, bytes) => {
      const r = await raw('file-part', bytes, {
        ...auth,
        'content-type': 'application/octet-stream',
        'x-kumo-file': id,
        'x-kumo-offset': String(offset),
      });
      const body = await r.json();
      if (body.error) throw Error(body.error);
      return body.data;
    };
    const upload = async (bytes, input) => {
      const { id } = await call('file-open', { size: bytes.length, ...input });
      for (let at = 0; at < bytes.length; at += PART) await part(id, at, bytes.subarray(at, at + PART));
      return call('file-close', { id });
    };
    const link = async (id) => (await call('file-links', { ids: [id] }))[id]?.url;
    const get = async (id, headers) => fetch(url + '/' + (await link(id)), { headers });
    const op = (o) => call('state', { op: o });
    return { who: data.who ?? data.sync.full.who, token, call, part, upload, link, get, op };
  }
  return { ...cloud, url, dir, member, folder: path.join(dir, 'fichiers') };
}
const stored = (folder) => (fs.existsSync(folder) ? fs.readdirSync(folder).filter((n) => /^[a-f0-9]{32}$/.test(n)) : []);
async function pair(t, env, medias) {
  const kit = await start(t, env, medias);
  const a = await kit.member(0, kit.setupCode),
    b = await kit.member(1);
  await a.op({ type: 'request', name: 'membre1' });
  await b.op({ type: 'accept', member: 0 });
  await a.op({ type: 'member', server: 'home-0', members: [1] });
  return { ...kit, a, b };
}
const room = 'home-0-main';

test('Type lu dans le contenu, nom assaini', () => {
  assert.deepEqual(media.sniff(PNG), { type: 'image/png', kind: 'image', w: 1, h: 1, animated: false });
  assert.equal(media.sniff(GIF).type, 'image/gif');
  assert.equal(media.sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.equal(media.sniff(Buffer.from('<!doctype html><script>1</script>')), null);
  assert.equal(media.sniff(Buffer.alloc(0)), null);
  for (let i = 0; i < 400; i++) media.sniff(require('node:crypto').randomBytes(i % 60));
  assert.equal(media.fileName('../../etc/pass\u0000wd'), '_.._etc_passwd');
  assert.equal(media.fileName('a\u202egnp.exe'), 'agnp.exe');
  assert.equal(media.fileName(''), 'fichier');
  assert.ok(media.fileName('x'.repeat(400) + '.pdf').endsWith('.pdf'));
  assert.ok(media.fileName('x'.repeat(400) + '.pdf').length <= 120);
});

test('Envoi par parties, lecture réservée aux lecteurs du salon, puis nettoyage', async (t) => {
  const { a, b, member, url, folder } = await pair(t);
  const c = await member(2);
  const big = Buffer.concat([PNG, require('node:crypto').randomBytes(PART + 5000)]);
  const file = await a.upload(big, { name: 'été "1".png', channel: room });
  assert.equal(file.type, 'image/png');
  // Avant l'envoi, seul l'auteur y accède, et personne d'autre ne peut l'utiliser.
  assert.equal(await b.link(file.id), undefined);
  await assert.rejects(b.op({ type: 'post', channel: room, text: '', files: [{ id: file.id }] }), /introuvable/);
  await a.op({ type: 'post', channel: room, text: 'photo', files: [{ id: file.id, name: 'faux.html', type: 'text/html' }] });
  const view = (await b.call('state')).messages.at(-1);
  assert.deepEqual(view.files, [{ id: file.id, name: 'été _1_.png', type: 'image/png', size: big.length, w: 1, h: 1 }]);
  await assert.rejects(a.op({ type: 'post', channel: room, text: 'x', files: [{ id: file.id }] }), /plus disponible/);

  const res = await b.get(file.id);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.match(res.headers.get('content-security-policy'), /sandbox/);
  assert.match(res.headers.get('content-disposition'), /^inline; .*filename\*=UTF-8''%C3%A9t%C3%A9/);
  assert.ok(Buffer.from(await res.arrayBuffer()).equals(big));
  const range = await b.get(file.id, { range: 'bytes=10-19' });
  assert.equal(range.status, 206);
  assert.equal(range.headers.get('content-range'), 'bytes 10-19/' + big.length);
  assert.ok(Buffer.from(await range.arrayBuffer()).equals(big.subarray(10, 20)));
  assert.ok(Buffer.from(await (await b.get(file.id, { range: 'bytes=-5' })).arrayBuffer()).equals(big.subarray(-5)));
  assert.equal((await b.get(file.id, { range: 'bytes=999999999-' })).status, 416);

  // Non-membre : aucune adresse, et celle d'un autre fichier ou une signature modifiée échoue.
  assert.equal(await c.link(file.id), undefined);
  const link = await b.link(file.id);
  assert.equal((await fetch(url + '/fichiers/' + file.id)).status, 403);
  assert.equal((await fetch(url + '/' + link.slice(0, -2) + 'xx')).status, 403);
  assert.equal((await fetch(url + '/' + link.replace(/e=\d+/, 'e=99999999999999'))).status, 403);
  // Exclu du serveur : l'adresse déjà obtenue cesse aussitôt de fonctionner.
  await a.op({ type: 'remove-member', server: 'home-0', member: 1 });
  assert.equal((await fetch(url + '/' + link)).status, 404);

  await a.op({ type: 'delete', id: view.id });
  assert.deepEqual(stored(folder), []);
  assert.equal(await a.link(file.id), undefined);
});

test('Déconnexion, traversée de chemin et transferts incohérents', async (t) => {
  const { a, b, url, folder, dir } = await pair(t);
  const file = await a.upload(PNG, { name: 'a.png', channel: room });
  await a.op({ type: 'post', channel: room, text: '', files: [{ id: file.id }] });
  const link = await b.link(file.id);
  await b.call('logout');
  assert.equal((await fetch(url + '/' + link)).status, 403);
  const port = new URL(url).port;
  for (const bad of [
    '/fichiers/../kumo-accounts.json',
    '/fichiers/..%2f..%2fkumo-accounts.json',
    '/fichiers/%2e%2e/kumo-accounts.json',
    '/fichiers/cle',
    '/fichiers/' + file.id + '.json',
    '/lang/../../package.json',
  ]) {
    const status = await new Promise((ok) =>
      http.get({ port, path: bad, headers: { host: 'localhost:' + port } }, (r) => ok((r.resume(), r.statusCode))),
    );
    assert.ok([403, 404].includes(status), bad + ' ' + status);
  }
  for (const id of ['../../x', '..', 'a'.repeat(32), null, {}]) {
    await assert.rejects(a.call('file-close', { id }), /introuvable/);
    assert.deepEqual(await a.call('file-links', { ids: [id] }), {});
  }
  await assert.rejects(a.part('../../x', 0, PNG), /introuvable/);
  const open = await a.call('file-open', { name: 'x', size: 10, channel: room });
  await assert.rejects(a.part(open.id, 0, Buffer.alloc(11)), /trop lourd/);
  await assert.rejects(a.part(open.id, 5, Buffer.alloc(5)), /désynchronisé/);
  await assert.rejects(a.part(open.id, 0, Buffer.alloc(4)), /incomplet/);
  await assert.rejects(a.call('file-close', { id: open.id }), /incomplet/);
  await a.part(open.id, 0, Buffer.alloc(10));
  await a.call('file-close', { id: open.id });
  await a.call('file-cancel', { id: open.id });
  await assert.rejects(a.call('file-cancel', { id: file.id }), /déjà envoyé/);
  assert.deepEqual(stored(folder), [file.id]);
  assert.equal(fs.statSync(path.join(folder, file.id)).mode & 0o77, 0);
  assert.ok(!fs.readFileSync(path.join(dir, 'kumo-accounts.json'), 'utf8').includes(PNG.toString('base64')));
});

test('SVG, HTML et faux types ne s’affichent jamais en ligne', async (t) => {
  const { a } = await pair(t);
  for (const [name, bytes] of [
    ['dessin.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ['page.html', '<!doctype html><script>alert(1)</script>'],
    ['photo.png', '<html><script>alert(1)</script>'],
  ]) {
    const file = await a.upload(Buffer.from(bytes), { name, type: 'image/png', channel: room });
    assert.equal(file.type, 'application/octet-stream');
    assert.equal(file.w, undefined);
    await a.op({ type: 'post', channel: room, text: '', files: [{ id: file.id }] });
    const res = await a.get(file.id);
    assert.equal(res.headers.get('content-type'), 'application/octet-stream');
    assert.match(res.headers.get('content-disposition'), /^attachment/);
  }
});

test('Taille, quotas, nombre de fichiers et permission', async (t) => {
  const { a, b } = await pair(t, { KUMO_FICHIER_MO: '2', KUMO_QUOTA_COMPTE_MO: '3', KUMO_QUOTA_TOTAL_MO: '4' });
  const mo = 1024 * 1024;
  await assert.rejects(a.call('file-open', { name: 'x', size: 2 * mo + 1, channel: room }), /trop lourd/);
  for (const size of [0, -1, 1.5, '12', null]) await assert.rejects(a.call('file-open', { name: 'x', size, channel: room }));
  await a.call('file-open', { name: 'x', size: 2 * mo, channel: room });
  await assert.rejects(a.call('file-open', { name: 'x', size: 2 * mo, channel: room }), /espace de fichiers est plein/);
  await b.call('file-open', { name: 'x', size: mo, channel: room });
  await assert.rejects(b.call('file-open', { name: 'x', size: 1.5 * mo, channel: room }), /serveur est plein/);
  await assert.rejects(b.call('file-open', { name: 'x', size: 10, channel: 'home-2-main' }), /introuvable/);
  await a.op({ type: 'space-everyone', server: 'home-0', permissions: ['write', 'react'] });
  await assert.rejects(b.call('file-open', { name: 'x', size: 10, channel: room }), /rôles/);
  const eleven = Array.from({ length: 11 }, () => ({ id: 'a'.repeat(32) }));
  await assert.rejects(a.op({ type: 'post', channel: room, text: '', files: eleven }), /10 fichiers/);
});

test('Suppression du salon et du serveur, reprise au démarrage, sauvegarde', async (t) => {
  const { a, folder, dir, service } = await pair(t);
  const id = crypto.randomUUID();
  await a.op({ type: 'channel', server: 'home-0', id, name: 'photos', group: 1 });
  const one = await a.upload(PNG, { name: '1.png', channel: id });
  const two = await a.upload(PNG, { name: '2.png', channel: room });
  await a.op({ type: 'post', channel: id, text: '', files: [{ id: one.id }] });
  await a.op({ type: 'post', channel: room, text: '', files: [{ id: two.id }] });
  const base = path.join(dir, 'kumo-accounts.json'),
    saves = path.join(dir, 'sauvegardes');
  backup(base, saves, service, 7, new Date('2026-01-01'));
  await a.op({ type: 'remove-channel', server: 'home-0', id });
  assert.deepEqual(stored(folder), [two.id]);
  assert.equal(stored(path.join(saves, 'fichiers')).length, 2);
  backup(base, saves, service, 1, new Date('2026-01-02'));
  assert.deepEqual(stored(path.join(saves, 'fichiers')), [two.id]);
  assert.ok(!fs.existsSync(path.join(saves, 'kumo-2026-01-01.fichiers')));
  // Un reste de transfert disparaît au démarrage, un fichier utilisé reste.
  fs.writeFileSync(path.join(folder, 'b'.repeat(32) + '.part'), 'x');
  const again = createService(base, { enabled: () => false }, () => true, { medias: { env: {} } });
  assert.deepEqual(stored(folder), [two.id]);
  assert.equal(again.files.records.get(two.id).used, true);
  assert.ok(!fs.existsSync(path.join(folder, 'b'.repeat(32) + '.part')));
});

test('Partage local et application de bureau', async (t) => {
  const { a, url } = await pair(t);
  const cloud = createCloudClient({ fetch, version, origin: url, send() {} });
  assert.match((await cloud.part(1, 'x', 0, PNG)).error, /Session/);
  const { data } = await cloud.request(1, 'login', { name: 'membre1', proof: user(1).proof });
  assert.ok(data);
  const open = (await cloud.request(1, 'file-open', { name: 'b.png', size: PNG.length, channel: room })).data;
  assert.deepEqual((await cloud.part(1, open.id, 0, PNG)).data, { received: PNG.length });
  await cloud.request(1, 'file-close', { id: open.id });
  assert.ok(!(await cloud.request(1, 'state', { op: { type: 'post', channel: room, text: '', files: [{ id: open.id }] } })).error);
  const links = (await cloud.request(1, 'file-links', { ids: [open.id] })).data;
  const res = await cloud.read(links[open.id].url, 'bytes=0-3');
  assert.equal(res.status, 206);
  assert.ok(await a.link(open.id));
  cloud.close(1);

  // Service local : le bureau lit par le protocole interne, le navigateur invité par le lien de partage.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-local-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const service = createService(path.join(dir, 'kumo-accounts.json'), { enabled: () => false }, () => true, { medias: { env: {} } });
  await service.request('page', 'register', user(5));
  const made = (await service.request('page', 'file-open', { name: 'c.png', size: PNG.length, channel: room })).data;
  await service.filePart('page', made.id, 0, [PNG]);
  await service.request('page', 'file-close', { id: made.id });
  const address = (await service.request('page', 'file-links', { ids: [made.id] })).data[made.id].url;
  const local = new URL('kumo-fichier://kumo/' + address);
  const answer = service.files.response(await service.readFile(local.pathname.slice(1), local.searchParams, null));
  assert.ok(Buffer.from(await answer.arrayBuffer()).equals(PNG));
  const server = makeServer(service, '127.0.0.1');
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => (server.close(), server.closeAllConnections()));
  assert.equal((await fetch('http://127.0.0.1:' + server.address().port + '/' + address)).status, 200);
  assert.equal((await fetch('http://127.0.0.1:' + server.address().port + '/lang/medias.js')).status, 200);
});

test('Message chiffré : l’hôte ne voit ni nom, ni type, ni clé', async (t) => {
  const { a, b, dir } = await pair(t);
  const channel = model.dm(0, 1);
  const open = async (m) => {
    const crypt = DM.create();
    const { sync, ...rest } = await m.call('state');
    const view = sync?.full || rest;
    await crypt.open(view);
    const vault = await crypt.unlock(view, 'une phrase secrète ' + m.who);
    await m.op({ type: 'publish-keys', vault });
    return crypt;
  };
  const ca = await open(a),
    cb = await open(b);
  await ca.open(await a.call('state'));
  await assert.rejects(a.op({ type: 'post', channel, text: 'x' }), /chiffrés/);
  const bytes = require('node:crypto').randomBytes(500);
  const { id } = await a.call('file-open', { size: bytes.length, channel, sealed: true, name: 'secret.pdf' });
  await a.part(id, 0, bytes);
  assert.deepEqual(await a.call('file-close', { id }), { id, size: 500, sealed: true });
  const file = { id, name: 'secret.pdf', type: 'application/pdf', size: 484, key: 'A'.repeat(43) + '=', iv: 'B'.repeat(11) + '=' };
  await a.op({ type: 'dm-choice', channel, choice: 'encrypted' });
  await ca.open(await a.call('state'));
  const op = await ca.seal({ type: 'post', channel, text: '', files: [file] });
  assert.deepEqual(op.files, [{ id }]);
  await a.op(op);
  const plain = await a.upload(PNG, { name: 'clair.png', channel });
  await assert.rejects(a.op({ ...(await ca.seal({ type: 'post', channel, text: 'x' })), files: [{ id: plain.id }] }), /plus disponible/);
  const view = await cb.open(await b.call('state'));
  const m = view.messages.at(-1);
  assert.equal(m.files[0].name, 'secret.pdf');
  assert.equal(m.files[0].key, file.key);
  const res = await b.get(id);
  assert.match(res.headers.get('content-disposition'), /^attachment; filename="fichier"/);
  const disk = fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => fs.readFileSync(path.join(f.parentPath, f.name), 'latin1'))
    .join('');
  assert.ok(!disk.includes('secret.pdf') && !disk.includes(file.key));
  cb.lock();
  assert.deepEqual((await cb.open(await b.call('state'))).messages.at(-1).files, []);
});

test('Émojis et stickers : permission, formats, nom, réaction, suppression', async (t) => {
  const { a, b, member, folder } = await pair(t);
  const c = await member(2);
  const add = async (m, name, kind = 'emoji', bytes = PNG) => {
    const file = await m.upload(bytes, { name: 'e.png', server: 'home-0', kind });
    await m.op({ type: 'emoji-add', server: 'home-0', kind, name, file: { id: file.id } });
    return file.id;
  };
  await assert.rejects(add(b, 'nuage'), /Droit/);
  const id = await add(a, ':nuage:');
  await assert.rejects(add(a, 'NUAGE'), /déjà utilisé/);
  await assert.rejects(add(a, 'a b'), /2 à 32/);
  await assert.rejects(add(a, 'page', 'emoji', Buffer.from('<svg/>')), /PNG, WebP ou GIF/);
  await assert.rejects(a.call('file-open', { name: 'x', size: 600 * 1024, server: 'home-0', kind: 'emoji' }), /trop lourd/);
  // Un fichier joint ordinaire ne devient pas un émoji.
  const other = await a.upload(PNG, { name: 'x.png', channel: room });
  await assert.rejects(a.op({ type: 'emoji-add', server: 'home-0', kind: 'emoji', name: 'ruse', file: { id: other.id } }), /plus disponible/);
  await a.op({ type: 'space-role', server: 'home-0', name: 'Artiste', color: '#aabbcc', permissions: ['emoji'] });
  const role = (await a.call('state')).servers.find((s) => s.id === 'home-0').roles[0].id;
  await a.op({ type: 'space-assign', server: 'home-0', member: 1, roles: [role] });
  const sticker = await add(b, 'salut', 'sticker', GIF);
  await a.op({ type: 'post', channel: room, text: 'coucou :nuage:', emojis: { nuage: id, faux: 'f'.repeat(32) } });
  const m = (await b.call('state')).messages.at(-1);
  assert.deepEqual(m.emojis, { nuage: id });
  await b.op({ type: 'react', id: m.id, emoji: ':nuage:' + id });
  await assert.rejects(b.op({ type: 'react', id: m.id, emoji: ':nuage:' + 'e'.repeat(32) }));
  await assert.rejects(b.op({ type: 'react', id: m.id, emoji: '<img>' }));
  await b.op({ type: 'post', channel: room, text: '', sticker: { id: sticker, name: '<b>' } });
  assert.deepEqual((await a.call('state')).messages.at(-1).sticker, { id: sticker, name: 'salut' });
  await b.op({ type: 'media-favorite', kind: 'sticker', value: sticker, on: true });
  assert.deepEqual((await b.call('state')).mediaFavorites.sticker, [sticker]);
  // Hors du serveur, un sticker ne peut pas être employé.
  await assert.rejects(c.op({ type: 'post', channel: 'home-2-main', text: '', sticker: { id: sticker, name: 'salut' } }), /indisponible/);
  await a.op({ type: 'emoji-rename', server: 'home-0', id, name: 'brume' });
  await a.op({ type: 'emoji-delete', server: 'home-0', id });
  assert.ok(!stored(folder).includes(id));
  await assert.rejects(c.op({ type: 'emoji-delete', server: 'home-0', id: sticker }), /Droit/);
});

// Faux fournisseurs : aucune requête ne part vers KLIPY ou GIPHY pendant les tests.
function fake(log = []) {
  const item = (n, extra = {}) => ({
    title: 'nuage ' + n,
    type: 'gif',
    file: {
      md: { gif: { url: `https://static.klipy.com/md${n}.gif`, width: 300, height: 200 } },
      sm: { webp: { url: `https://static.klipy.com/sm${n}.webp`, width: 90, height: 60 } },
    },
    ...extra,
  });
  return async (url, options) => {
    log.push({ url, options });
    const { hostname, pathname } = new URL(url);
    if (hostname === 'api.klipy.com') {
      const bad = item(9);
      bad.file.md.gif.url = 'http://169.254.169.254/latest';
      return Response.json({ result: true, data: { data: [item(1), item(2), bad, { type: 'ad', content: '<script>' }], has_next: true } });
    }
    if (hostname === 'api.giphy.com')
      return Response.json({
        data: [{ title: 'g', images: { fixed_width: { url: 'https://media1.giphy.com/a.gif?cid=1', width: '200', height: '100' } } }],
        pagination: { offset: 0, count: 1, total_count: 1 },
      });
    if (pathname.includes('html')) return new Response('<html>');
    if (pathname.includes('lourd')) return new Response(Buffer.concat([GIF, Buffer.alloc(11 * 1024 * 1024)]));
    return new Response(GIF);
  };
}

test('Relais de GIF : clé cachée, hôtes en liste blanche, cache et bornes', async () => {
  const log = [],
    secret = () => Buffer.alloc(32, 1);
  assert.deepEqual(await createGifs({ env: {}, secret }).search(0, { q: 'x' }), { enabled: false });
  assert.throws(() => createGifs({ env: { KUMO_GIF_KEY: 'k', KUMO_GIF_PROVIDER: 'tenor' }, secret }), /klipy ou giphy/);
  const gifs = createGifs({ env: { KUMO_GIF_KEY: 'cle-privee' }, secret, fetch: fake(log) });
  const found = await gifs.search(0, { q: ' Nuage ', lang: 'ja' });
  assert.equal(found.items.length, 2);
  assert.equal(found.placeholder, 'Search KLIPY');
  assert.ok(!JSON.stringify(found).includes('cle-privee'));
  const asked = new URL(log[0].url);
  assert.equal(asked.pathname, '/api/v1/cle-privee/gifs/search');
  assert.equal(asked.searchParams.get('content_filter'), 'high');
  assert.equal(asked.searchParams.get('locale'), 'ja_JP');
  assert.deepEqual(Object.keys(log[0].options.headers), ['Accept', 'User-Agent']);
  assert.equal(log[0].options.redirect, 'error');
  await gifs.search(1, { q: 'nuage', lang: 'ja' });
  assert.equal(log.length, 1);
  await gifs.media(found.items[0].url);
  await gifs.media(found.items[0].url);
  assert.equal(log.length, 2);
  for (const url of [
    'http://static.klipy.com/a.gif',
    'https://static.klipy.com.evil.fr/a.gif',
    'https://static.klipy.com:8443/a.gif',
    'https://a@static.klipy.com/a.gif',
    'https://127.0.0.1/a.gif',
    'https://api.klipy.com/a.gif',
    'file:///etc/passwd',
  ]) {
    await assert.rejects(gifs.media(url), /indisponible/);
    assert.equal(gifs.trusted(url, gifs.sign(url)), false);
  }
  assert.equal(log.length, 2);
  await assert.rejects(gifs.media('https://static.klipy.com/html.gif'));
  await assert.rejects(gifs.media('https://static.klipy.com/lourd.gif'));
  assert.equal(gifs.trusted(found.items[0].url, 'x'), false);
  const failing = createGifs({
    env: { KUMO_GIF_KEY: 'cle-privee' },
    secret,
    fetch: async (url) => {
      throw Error('échec ' + url);
    },
  });
  await assert.rejects(failing.search(0, {}), (e) => !e.message.includes('cle-privee'));
  await assert.rejects(async () => {
    for (let i = 0; i < 30; i++) await gifs.search(7, { q: 'nuage' });
  }, /Trop de recherches/);
  const giphy = createGifs({ env: { KUMO_GIF_KEY: 'k', KUMO_GIF_PROVIDER: 'giphy' }, secret, fetch: fake(log) });
  const other = await giphy.search(0, {});
  assert.equal(other.items[0].w, 200);
  assert.equal(new URL(log.at(-1).url).searchParams.get('rating'), 'g');
});

test('GIF dans un salon : signature exigée, lecture par relais, favoris', async (t) => {
  const { a, b, url } = await pair(t, { KUMO_GIF_KEY: 'k' }, { fetch: fake() });
  const { items } = await a.call('gif-search', { q: '' });
  const { preview, ...gif } = items[0];
  await assert.rejects(a.op({ type: 'post', channel: room, text: '', gif: { ...gif, url: 'https://static.klipy.com/autre.gif' } }), /indisponible/);
  await a.op({ type: 'post', channel: room, text: '', gif });
  const m = (await b.call('state')).messages.at(-1);
  assert.equal(m.gif.url, gif.url);
  const links = await b.call('file-links', { gifs: [m.gif, { url: 'https://127.0.0.1/', sig: 'x' }] });
  assert.deepEqual(Object.keys(links), [gif.url]);
  const res = await fetch(url + '/' + links[gif.url].url);
  assert.equal(res.headers.get('content-type'), 'image/gif');
  assert.equal((await fetch(url + '/gifs/' + Buffer.from('https://127.0.0.1/').toString('base64url'))).status, 403);
  await b.op({ type: 'media-favorite', kind: 'gif', value: gif, on: true });
  await assert.rejects(b.op({ type: 'media-favorite', kind: 'gif', value: { ...gif, sig: 'A'.repeat(43) }, on: true }), /indisponible/);
  assert.equal((await b.call('state')).mediaFavorites.gif.length, 1);
  assert.equal((await a.call('state')).mediaFavorites.gif.length, 0);
});
