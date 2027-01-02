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
// Un serveur Kumo publie le même paquet signé à cette adresse. Il ne peut que le relayer : la
// signature est vérifiée ici avec release.pub, et une version égale ou antérieure est ignorée.
const PUBLIC = 'mises-a-jour/latest.json';
const LIMIT = 16000000;
// Les versions sont publiées dans le dépôt GitHub : un petit fichier version.json annonce le numéro,
// le paquet signé n'est téléchargé que s'il est plus récent.
const GITHUB = 'https://raw.githubusercontent.com/guestop89/Kumo/main/mises-a-jour/latest.json';
// Une AppImage ou un dossier protégé ne peut pas être remplacé. La version suivante est alors rangée
// dans le dossier de l'utilisateur, et l'application d'origine lui passe la main au démarrage.
const shelf = path.join(path.dirname(directory), 'versions');
const packed = (dir) => /\.asar$/.test(dir) || !!process.env.APPIMAGE;
function overlay(dir, base = shelf) {
  try {
    const own = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
    const found = fs
      .readdirSync(base)
      .filter((v) => /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v) && fs.existsSync(path.join(base, v, 'main.cjs')))
      .sort((a, b) => version(b) - version(a))[0];
    return found && version(found) > version(own) ? path.join(base, found) : null;
  } catch {
    return null;
  }
}
const serverFeed = (origin) => (origin ? origin + '/' + PUBLIC : feed);
const distant = (location) => /^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)[:/])/.test(location);
// Kumo vérifie chaque minute : un serveur Kumo annonce d'abord la version, sans envoyer le paquet.
// Cette annonce n'est pas signée, elle sert seulement à éviter un téléchargement inutile.
async function newer(location, current) {
  const r = await fetch(location, {
    method: 'HEAD',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (r.status === 404) return null;
  let announced = r.ok && r.headers.get('x-kumo-release');
  // Hébergement de fichiers simple (GitHub) : lire l'annonce à côté du paquet.
  if (r.ok && !announced)
    try {
      const side = await fetch(new URL('version.json', location), {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      });
      if (side.ok) announced = String((await side.json()).version || '');
    } catch {}
  if (announced && !/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(announced)) announced = '';
  return !announced || version(announced) > version(current);
}
async function download(location) {
  const r = await fetch(location, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
  });
  if (r.status === 404) return null;
  if (!r.ok || Number(r.headers.get('content-length')) > LIMIT) throw Error('Publication indisponible.');
  // La taille annoncée peut mentir : compter aussi ce qui arrive.
  const parts = [];
  let size = 0;
  for await (const part of r.body) {
    size += part.length;
    if (size > LIMIT) throw Error('Publication indisponible.');
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}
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
    'bureau.cjs',
    'fenetres.cjs',
    'devant.cjs',
    'son.cjs',
    'comptes.cjs',
    'package.json',
    'kumo.png',
    'update.cjs',
    'release.pub',
    'preload.cjs',
    'server.cjs',
    'service.cjs',
    'journal.cjs',
    'reprise074.cjs',
    'fichiers.cjs',
    'gifs.cjs',
    'progression.cjs',
    'cloud-client.cjs',
    'sessions.cjs',
    'remember.cjs',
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
async function check(dir, apply = false, location = feed, cache = null, base = shelf) {
  const current = JSON.parse(fs.readFileSync(path.join(dir, 'dist/version.json'), 'utf8'));
  let raw;
  if (distant(location)) {
    const recent = await newer(location, current.version);
    if (recent === false) return { ...current, available: false };
    raw = recent && (await download(location));
    if (raw === null) return { ...current, available: false, unconfigured: true };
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
    const write = (root) => {
      const temp = fs.mkdtempSync(path.join(root, 'kumo-next-'));
      try {
        for (const [name, body] of Object.entries(release.files)) {
          if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.includes('..') || name.startsWith('/'))
            throw Error('Paquet non valide.');
          const dest = path.join(temp, name);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.writeFileSync(dest, Buffer.from(body, 'base64'), { flag: 'wx' });
        }
        if (!fs.existsSync(path.join(temp, 'main.cjs')) || !fs.existsSync(path.join(temp, 'dist/index.html')))
          throw Error('Paquet incomplet.');
      } catch (error) {
        fs.rmSync(temp, { recursive: true, force: true });
        throw error;
      }
      return temp;
    };
    const aside = () => {
      fs.mkdirSync(base, { recursive: true, mode: 0o700 });
      const temp = write(base),
        dest = path.join(base, release.version);
      fs.rmSync(dest, { recursive: true, force: true });
      fs.renameSync(temp, dest);
      // Garder la version en cours, au cas où une autre fenêtre l'utilise encore.
      for (const old of fs.readdirSync(base))
        if (![release.version, path.basename(dir)].includes(old))
          fs.rmSync(path.join(base, old), { recursive: true, force: true });
    };
    if (packed(dir) || path.dirname(dir) === base) aside();
    else
      try {
        const temp = write(path.dirname(dir));
        const backup = temp + '-previous';
        try {
          fs.renameSync(dir, backup);
          try {
            fs.renameSync(temp, dir);
          } catch (error) {
            fs.renameSync(backup, dir);
            throw error;
          }
        } catch (error) {
          fs.rmSync(temp, { recursive: true, force: true });
          throw error;
        }
      } catch (error) {
        // Dossier protégé, disque en lecture seule ou fichiers ouverts (Windows).
        if (!['EACCES', 'EPERM', 'EROFS', 'EBUSY', 'EXDEV'].includes(error.code)) throw error;
        aside();
      }
  }
  return { version: release.version, notes: release.notes, available: true, mandatory: release.mandatory === true };
}
// Seuls les paquets dont la signature a été vérifiée déclenchent le verrouillage.
// Une publication déjà détectée reste installable même si le réseau disparaît.
function guard(dir, source = feed, cache = path.join(directory, 'required.json'), onUpdate = () => {}) {
  let required, checking, installing;
  // L'adresse du serveur peut changer pendant que l'application est ouverte.
  const where = () => (typeof source === 'function' ? source() : source);
  const installed = JSON.parse(fs.readFileSync(path.join(dir, 'dist/version.json'), 'utf8'));
  async function scan() {
    if (required) return required;
    if (fs.existsSync(cache)) {
      const saved = await check(dir, false, cache).catch(() => null);
      if (saved?.available) required = saved;
    }
    if (!required) {
      const place = where(),
        remote = distant(place);
      if (!remote && !fs.existsSync(place)) return { ...installed, available: false, unconfigured: true };
      const release = await check(dir, false, place, cache);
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
  // Une mise à jour ordinaire attend le bon moment. Seule une publication « mandatory » verrouille.
  return { inspect, apply, required: () => required, locked: () => (required?.mandatory ? required : null) };
}
// Kumo 0.7.4 n'installe que certains noms à la racine : les autres modules vont dans vendor/kumo.
const ROOTS074 = ['dist', 'main.cjs', 'package.json', 'kumo.png', 'update.cjs', 'release.pub', 'preload.cjs', 'server.cjs', 'service.cjs', 'mail.cjs', 'media.cjs', 'vendor'];
function bridge074(release) {
  const moved = Object.keys(release.files).filter((n) => !n.includes('/') && !ROOTS074.includes(n));
  const text = (n) => Buffer.from(release.files[n], 'base64').toString('utf8');
  const files = {};
  for (const [name, body] of Object.entries(release.files)) {
    if (!name.endsWith('.cjs') || name.includes('/')) {
      files[name] = body;
      continue;
    }
    const inside = moved.includes(name);
    const code = text(name).replace(/require\('\.\/([^']+)'\)/g, (all, dep) => {
      const top = dep.split('/')[0];
      if (inside) return moved.includes(top) ? all : "require('../../" + dep + "')";
      return moved.includes(top) ? "require('./vendor/kumo/" + dep + "')" : all;
    });
    files[inside ? 'vendor/kumo/' + name : name] = Buffer.from(code).toString('base64');
  }
  return { ...release, files };
}
module.exports = { pack, verified, version, check, feed, serverFeed, PUBLIC, LIMIT, guard, GITHUB, bridge074, ROOTS074, overlay };
