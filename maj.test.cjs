'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { check, guard, overlay } = require('./update.cjs');

const keys = crypto.generateKeyPairSync('ed25519');
function world() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-maj-'));
  const app = path.join(root, 'app');
  fs.mkdirSync(path.join(app, 'dist'), { recursive: true });
  const put = (name, text) => fs.writeFileSync(path.join(app, name), text);
  put('dist/version.json', '{"version":"0.8.3","notes":""}');
  put('package.json', '{"version":"0.8.3"}');
  put('release.pub', keys.publicKey.export({ type: 'spki', format: 'pem' }));
  const publish = (version, more = {}) => {
    const b = (s) => Buffer.from(s).toString('base64');
    const payload = JSON.stringify({
      version, notes: 'n', ...more,
      files: {
        'main.cjs': b('// ' + version), 'dist/index.html': b('<p>'), 'dist/version.json': b(JSON.stringify({ version, notes: 'n' })),
        'package.json': b(JSON.stringify({ version })), 'release.pub': b(fs.readFileSync(path.join(app, 'release.pub'))),
      },
    });
    const file = path.join(root, 'latest.json');
    fs.writeFileSync(file, JSON.stringify({ payload, signature: crypto.sign(null, Buffer.from(payload), keys.privateKey).toString('base64') }));
    return file;
  };
  return { root, app, base: path.join(root, 'versions'), publish };
}

test('Mise à jour ordinaire : annoncée sans verrouiller, sauf publication obligatoire', async () => {
  const w = world();
  let gate = guard(w.app, w.publish('0.8.4'), path.join(w.root, 'required.json'));
  assert.equal((await gate.inspect()).available, true);
  assert.equal(gate.locked(), null);
  gate = guard(w.app, w.publish('0.8.5', { mandatory: true }), path.join(w.root, 'autre.json'));
  await gate.inspect();
  assert.equal(gate.locked().version, '0.8.5');
});
test('AppImage : la version suivante est rangée à côté, puis prend la main', async () => {
  const w = world();
  const before = fs.readFileSync(path.join(w.app, 'package.json'), 'utf8');
  process.env.APPIMAGE = '/tmp/Kumo.AppImage';
  try {
    assert.equal(overlay(w.app, w.base), null);
    await check(w.app, true, w.publish('0.8.4'), null, w.base);
    const next = overlay(w.app, w.base);
    assert.equal(path.basename(next), '0.8.4');
    assert.equal(fs.readFileSync(path.join(w.app, 'package.json'), 'utf8'), before);
    // Depuis la version rangée : la suivante s'installe à son tour, sans boucle.
    assert.equal(overlay(next, w.base), null);
    await check(next, true, w.publish('0.8.5'), null, w.base);
    assert.equal(path.basename(overlay(w.app, w.base)), '0.8.5');
    assert.deepEqual(fs.readdirSync(w.base).sort(), ['0.8.4', '0.8.5']);
  } finally {
    delete process.env.APPIMAGE;
  }
});
test('Dossier installé : remplacé sur place, et signature toujours exigée', async () => {
  const w = world();
  const file = w.publish('0.8.4');
  await check(w.app, true, file, null, w.base);
  assert.match(fs.readFileSync(path.join(w.app, 'package.json'), 'utf8'), /0\.8\.4/);
  const bad = JSON.parse(fs.readFileSync(w.publish('0.8.9'), 'utf8'));
  bad.payload = bad.payload.replace('"n"', '"m"');
  fs.writeFileSync(file, JSON.stringify(bad));
  await assert.rejects(check(w.app, true, file, null, w.base));
  assert.equal(overlay(w.app, w.base), null);
});
