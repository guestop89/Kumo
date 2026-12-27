'use strict';
// La 0.7.4 doit savoir installer le paquet passerelle, et l'application obtenue doit fonctionner.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { pack, bridge074, check, ROOTS074 } = require('./update.cjs');
const OLD = process.env.KUMO_074;

function signedBridge(key) {
  const bundle = pack(__dirname, key.privateKey);
  const release = bridge074(JSON.parse(bundle.payload));
  const payload = JSON.stringify(release);
  return { raw: JSON.stringify({ payload, signature: crypto.sign(null, Buffer.from(payload), key.privateKey).toString('base64') }), release };
}

test('Passerelle 0.7.4 : seuls des noms admis par la 0.7.4 à la racine', () => {
  const key = crypto.generateKeyPairSync('ed25519');
  const { release } = signedBridge(key);
  for (const name of Object.keys(release.files)) assert(ROOTS074.includes(name.split('/')[0]), name);
  assert(release.files['vendor/kumo/journal.cjs']);
  const service = Buffer.from(release.files['service.cjs'], 'base64').toString();
  assert.match(service, /require\('\.\/vendor\/kumo\/journal\.cjs'\)/);
  const files = Buffer.from(release.files['vendor/kumo/fichiers.cjs'], 'base64').toString();
  assert.match(files, /require\('\.\.\/\.\.\/dist\/medias-model\.js'\)/);
  assert.match(files, /require\('\.\/gifs\.cjs'\)/);
});

test('Passerelle 0.7.4 : installée par le vrai code 0.7.4, puis démarre', { skip: !OLD && 'KUMO_074 non défini' }, async (t) => {
  const key = crypto.generateKeyPairSync('ed25519');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-pont-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const app = path.join(root, 'app');
  fs.cpSync(OLD, app, { recursive: true });
  fs.writeFileSync(path.join(app, 'release.pub'), key.publicKey.export({ format: 'pem', type: 'spki' }));
  const bundle = path.join(root, 'required.json');
  fs.writeFileSync(bundle, signedBridge(key).raw);
  const old = require(path.join(app, 'update.cjs'));
  const found = await old.check(app, false, bundle);
  assert.equal(found.available, true);
  assert.equal(found.version, require('./package.json').version);
  await old.check(app, true, bundle);
  assert.equal(JSON.parse(fs.readFileSync(path.join(app, 'dist/version.json'))).version, found.version);
  // L'application installée charge tous ses modules et sert une discussion.
  const script = `
    const { createService } = require('./service.cjs');
    require('./server.cjs'); require('./vendor/kumo/cloud-client.cjs'); require('./vendor/kumo/remember.cjs');
    const s = createService(require('path').join(process.argv[1], 'base.json'), { enabled: () => false });
    s.request(1, 'register', { name: 'membre', email: 'm@example.com', password: 'mot-de-passe-1', langue: 'fr' })
      .then(() => s.request(1, 'state', { op: { type: 'post', channel: 'home-0-main', text: 'bonjour' } }))
      .then((r) => { console.log(r.data.messages.at(-1).text); s.close(); process.exit(0); })
      .catch((e) => { console.error(e); process.exit(1); });`;
  assert.equal(execFileSync(process.execPath, ['-e', script, root], { cwd: app }).toString().trim(), 'bonjour');
  // main.cjs ne demande que des fichiers présents.
  for (const dep of fs.readFileSync(path.join(app, 'main.cjs'), 'utf8').matchAll(/require\('(\.\/[^']+)'\)/g))
    assert(fs.existsSync(path.join(app, dep[1])) || fs.existsSync(path.join(app, dep[1] + '.js')), dep[1]);
  // Après la passerelle, la 0.8 sait installer un paquet normal.
  assert.match(fs.readFileSync(path.join(app, 'update.cjs'), 'utf8'), /raw\.githubusercontent\.com\/guestop89\/Kumo/);
});

test('GitHub : version.json évite de retélécharger le paquet', async (t) => {
  const key = crypto.generateKeyPairSync('ed25519');
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-gh-'));
  t.after(() => fs.rmSync(app, { recursive: true, force: true }));
  fs.mkdirSync(path.join(app, 'dist'));
  fs.writeFileSync(path.join(app, 'dist/version.json'), JSON.stringify({ version: '0.8.1' }));
  fs.writeFileSync(path.join(app, 'release.pub'), key.publicKey.export({ format: 'pem', type: 'spki' }));
  let announced = '0.8.1',
    downloads = 0;
  const server = http.createServer((req, res) => {
    if (req.url.endsWith('version.json')) return res.end(JSON.stringify({ version: announced }));
    if (req.method === 'GET') downloads++;
    res.end('{}');
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const where = 'http://127.0.0.1:' + server.address().port + '/mises-a-jour/latest.json';
  assert.equal((await check(app, false, where)).available, false);
  assert.equal(downloads, 0);
  announced = '9.9.9';
  await assert.rejects(check(app, false, where));
  assert.equal(downloads, 1);
});
