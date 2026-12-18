'use strict';
// Une publication contient uniquement le code et les ressources de Kumo.
// Le fichier du compte et les sessions ne sont jamais intégrés au paquet.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const directory = path.join(
  process.platform === 'win32'
    ? process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local')
    : process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'),
  'kumo',
  'releases',
);
const feed = path.join(directory, 'latest.json');
function version(s) {
  if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(s)) throw Error('Numéro de version invalide.');
  return s.split('.').reduce((n, k) => 100000 * n + Number(k), 0);
}
function pack(dir, key) {
  const files = {};
  function add(name) {
    if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.includes('..')) throw Error('Chemin invalide.');
    const file = path.join(dir, name);
    const info = fs.lstatSync(file);
    if (info.isDirectory()) for (const child of fs.readdirSync(file)) add(name + '/' + child);
    else if (info.isFile()) files[name] = fs.readFileSync(file).toString('base64');
    else throw Error('Type de fichier inattendu.');
  }
  for (const name of [
    'dist',
    'main.cjs',
    'package.json',
    'kumo.png',
    'update.cjs',
    'release.pub',
    'preload.cjs',
    'server.cjs',
    'service.cjs',
    'mail.cjs',
    'media.cjs',
    'vendor',
  ])
    add(name);
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'dist/version.json'), 'utf8'));
  if (meta.version !== JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version)
    throw Error('Versions incohérentes.');
  const payload = JSON.stringify({ ...meta, files });
  return { payload, signature: crypto.sign(null, Buffer.from(payload), key).toString('base64') };
}
function verified(bundle, key) {
  if (
    typeof bundle.payload !== 'string' ||
    !crypto.verify(null, Buffer.from(bundle.payload), key, Buffer.from(bundle.signature, 'base64'))
  )
    throw Error('La signature de la mise à jour est invalide.');
  const release = JSON.parse(bundle.payload);
  version(release.version);
  return release;
}
async function check(dir, apply = false, location = feed, cache = null) {
  const current = JSON.parse(fs.readFileSync(path.join(dir, 'dist/version.json'), 'utf8'));
  let raw;
  if (/^https:\/\//.test(location)) {
    const r = await fetch(location, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok || Number(r.headers.get('content-length')) > 16000000) throw Error('Publication indisponible.');
    raw = await r.text();
  } else {
    if (!fs.existsSync(location)) throw Error('Source de mises à jour indisponible.');
    raw = fs.readFileSync(location, 'utf8');
  }
  const release = verified(JSON.parse(raw), fs.readFileSync(path.join(dir, 'release.pub')));
  const available = version(release.version) > version(current.version);
  if (!available) return { ...current, available: false };
  if (cache && cache !== location) {
    fs.mkdirSync(path.dirname(cache), { recursive: true, mode: 0o700 });
    fs.writeFileSync(cache + '.tmp', raw, { mode: 0o600 });
    fs.renameSync(cache + '.tmp', cache);
  }
  if (apply) {
    const temp = fs.mkdtempSync(path.join(path.dirname(dir), 'kumo-next-'));
    const backup = temp + '-previous';
    for (const [name, body] of Object.entries(release.files)) {
      if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.includes('..') || name.startsWith('/'))
        throw Error('Paquet non valide.');
      const dest = path.join(temp, name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, Buffer.from(body, 'base64'), { flag: 'wx' });
    }
    if (!fs.existsSync(path.join(temp, 'main.cjs')) || !fs.existsSync(path.join(temp, 'dist/index.html')))
      throw Error('Paquet incomplet.');
    fs.renameSync(dir, backup);
    try {
      fs.renameSync(temp, dir);
    } catch (error) {
      fs.renameSync(backup, dir);
      throw error;
    }
  }
  return { version: release.version, notes: release.notes, available: true };
}
// Seuls les paquets dont la signature a été vérifiée déclenchent le verrouillage.
// Une publication déjà détectée reste installable même si le réseau disparaît.
function guard(dir, source = feed, cache = path.join(directory, 'required.json'), onUpdate = () => {}) {
  let required, checking, installing;
  const remote = /^https:\/\//.test(source);
  const installed = JSON.parse(fs.readFileSync(path.join(dir, 'dist/version.json'), 'utf8'));
  async function scan() {
    if (required) return required;
    if (fs.existsSync(cache)) {
      const saved = await check(dir, false, cache).catch(() => null);
      if (saved?.available) required = saved;
    }
    if (!required) {
      if (!remote && !fs.existsSync(source)) return { ...installed, available: false, unconfigured: true };
      const release = await check(dir, false, source, cache);
      if (!release.available) return { ...release, remote };
      required = { ...release, remote };
    }
    onUpdate(required);
    return required;
  }
  async function inspect() {
    if (!checking)
      checking = scan().finally(() => {
        checking = null;
      });
    return checking;
  }
  async function apply() {
    const latest = await inspect();
    if (!latest.available) return latest;
    if (installing) throw Error('Installation déjà en cours.');
    installing = true;
    try {
      return await check(dir, true, cache);
    } catch (e) {
      installing = false;
      throw e;
    }
  }
  return { inspect, apply, required: () => required };
}
module.exports = { pack, verified, check, feed, guard };
