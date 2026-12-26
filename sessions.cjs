'use strict';
// Appareils sur lesquels un membre reste connecté. Le jeton n'est jamais écrit : seule son empreinte
// SHA-256 l'est, dans un petit fichier à part, pour ne pas réécrire toute la base à chaque visite.
// Ce jeton ne sert qu'à ouvrir une session ordinaire (service.cjs), une par onglet ou fenêtre.
const fs = require('node:fs');
const { createHash, randomBytes } = require('node:crypto');
const LIFE = 30 * 24 * 3600000,
  STEP = 3600000,
  PER_ACCOUNT = 20;
const digest = (token) => createHash('sha256').update(token).digest('hex');

// bindOf(who) : empreinte des identifiants actuels, ou rien si le compte est banni. Un changement de
// mot de passe ferme donc les anciens appareils même si l'arrêt survient avant l'écriture ici.
function createDevices(file, bindOf, clock = Date.now) {
  const devices = new Map();
  let dirty = false;
  try {
    for (const d of JSON.parse(fs.readFileSync(file, 'utf8')).devices)
      if (/^[0-9a-f]{64}$/.test(d.id) && Number.isInteger(d.who) && Number.isFinite(d.seen))
        devices.set(d.id, { who: d.who, bind: String(d.bind), made: d.made, seen: d.seen });
  } catch {
    /* Fichier absent ou illisible : chacun se reconnecte, rien n'est accordé par défaut. */
  }
  const valid = (d) => {
    const age = clock() - d.seen;
    return age < LIFE && age > -STEP && bindOf(d.who) === d.bind;
  };
  function save() {
    dirty = false;
    const temp = file + '.tmp';
    const list = [...devices].map(([id, d]) => ({ id, ...d }));
    try {
      fs.writeFileSync(temp, JSON.stringify({ v: 1, devices: list }), { mode: 0o600 });
      fs.renameSync(temp, file);
    } catch (error) {
      dirty = true;
      throw error;
    }
  }
  function flush() {
    for (const [id, d] of devices)
      if (!valid(d)) {
        devices.delete(id);
        dirty = true;
      }
    // Un disque plein est réessayé au passage suivant.
    if (dirty)
      try {
        save();
      } catch {}
  }
  function issue(who) {
    const token = randomBytes(32).toString('base64url'),
      id = digest(token),
      now = clock();
    devices.set(id, { who, bind: bindOf(who), made: now, seen: now });
    const own = [...devices].filter(([, d]) => d.who === who).sort((a, b) => a[1].seen - b[1].seen);
    for (const [old] of own.slice(0, -PER_ACCOUNT)) devices.delete(old);
    try {
      save();
    } catch (error) {
      devices.delete(id);
      throw error;
    }
    return { token, id };
  }
  function find(token) {
    if (typeof token !== 'string' || token.length > 100) return null;
    const id = digest(token),
      device = devices.get(id);
    if (!device) return null;
    if (!valid(device)) {
      devices.delete(id);
      dirty = true;
      return null;
    }
    touch(id);
    return { id, who: device.who };
  }
  // Expiration glissante, à l'heure près : une visite n'écrit pas à chaque requête.
  function touch(id) {
    const device = devices.get(id);
    if (!device || clock() - device.seen < STEP) return;
    device.seen = clock();
    dirty = true;
  }
  // Une révocation est écrite aussitôt : elle doit survivre à un redémarrage.
  function revoke(test) {
    let count = 0;
    for (const [id, d] of devices)
      if (test(id, d.who)) {
        devices.delete(id);
        count++;
      }
    if (count) save();
  }
  function rebind(who, only) {
    for (const [id, d] of devices) if (d.who === who && (!only || id === only)) d.bind = bindOf(who);
    dirty = true;
    flush();
  }
  return { issue, find, touch, revoke, rebind, flush, has: (id) => devices.has(id) };
}
module.exports = { createDevices, LIFE };
