'use strict';
// Lancement par la personne qui prépare une nouvelle version.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { pack, feed, verified } = require('./update.cjs');
const dir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'kumo-release');
const key = path.join(dir, 'signing.pem');
const pub = path.join(__dirname, 'release.pub');
if (!fs.existsSync(key)) {
  if (fs.existsSync(pub)) throw Error('Clé de signature absente de ce poste.');
  const keys = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(key, keys.privateKey.export({ format: 'pem', type: 'pkcs8' }), {
    mode: 0o600,
    flag: 'wx',
  });
  fs.writeFileSync(pub, keys.publicKey.export({ format: 'pem', type: 'spki' }), { flag: 'wx' });
}
const bundle = pack(__dirname, fs.readFileSync(key));
const release = verified(bundle, fs.readFileSync(pub));
fs.mkdirSync(path.dirname(feed), { recursive: true, mode: 0o700 });
fs.writeFileSync(feed + '.tmp', JSON.stringify(bundle), { mode: 0o600 });
fs.renameSync(feed + '.tmp', feed);
console.log('Version ' + release.version + ' publiée dans le canal local.');
