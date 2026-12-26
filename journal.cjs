'use strict';
// Stockage des comptes : une photographie JSON complète et un journal des
// changements. Un message ajoute une ligne au journal au lieu de réécrire la base.
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');
const { same } = require('./dist/delta.js');
const IDLE = 15000,
  MAX = 64 * 1024 * 1024;

// Copie sans dupliquer les chaînes : une image de 3 Mo ne coûte rien.
function clone(v) {
  if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(clone);
  const out = {};
  for (const k of Object.keys(v)) out[k] = clone(v[k]);
  return out;
}
// Brouillon d'une opération. Les messages enregistrés sont immuables : seul celui
// que vise l'opération est copié, les autres restent partagés avec la version précédente.
function draft(db, target) {
  const { messages, ...rest } = db.state;
  return {
    ...clone({ ...db, state: null }),
    state: { ...clone(rest), messages: messages.map((m) => (target && m.id === target ? clone(m) : m)) },
  };
}
function changes(prev, next) {
  const set = {},
    put = [],
    del = [];
  for (const k of Object.keys(next)) if (k !== 'messages' && !same(prev[k], next[k])) set[k] = next[k];
  const gone = Object.keys(prev).filter((k) => !Object.hasOwn(next, k));
  // Une opération conserve l'ordre : elle modifie sur place, retire ou ajoute à la fin.
  let j = 0;
  for (const m of prev.messages) {
    const other = next.messages[j];
    if (other === m) j++;
    else if (other?.id === m.id) {
      put.push(other);
      j++;
    } else del.push(m.id);
  }
  put.push(...next.messages.slice(j));
  return { from: prev.revision, set, gone, put, del };
}
function replay(db, text) {
  const list = db.state.messages,
    at = new Map(list.map((m, i) => [m.id, i]));
  let count = 0;
  for (const line of text.split('\n')) {
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      break; // Fin du journal, ou dernière ligne coupée par un arrêt brutal.
    }
    // Un journal qui ne prolonge pas exactement cette photographie est ignoré.
    if (!db.journal || r.journal !== db.journal || r.from !== db.state.revision) break;
    for (const id of r.del) {
      if (at.has(id)) list[at.get(id)] = null;
      at.delete(id);
    }
    for (const m of r.put) {
      if (at.has(m.id)) list[at.get(m.id)] = m;
      else at.set(m.id, list.push(m) - 1);
    }
    Object.assign(db.state, r.set);
    for (const k of r.gone) delete db.state[k];
    count++;
  }
  db.state.messages = list.filter(Boolean);
  return count;
}
function createJournal(file, fresh) {
  const log = file + '.log';
  let size = 0,
    id,
    timer;
  const logSize = () => (fs.existsSync(log) ? fs.statSync(log).size : 0);
  function save(db) {
    clearTimeout(timer);
    const temp = file + '.tmp',
      next = randomUUID();
    fs.writeFileSync(temp, JSON.stringify({ ...db, journal: next }), { mode: 0o600 });
    fs.renameSync(temp, file);
    // Si l'arrêt survient ici, l'ancien journal est ignoré : son identifiant diffère.
    id = next;
    size = 0;
    fs.rmSync(log, { force: true });
  }
  function load() {
    if (!fs.existsSync(file)) return fresh();
    const db = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (fs.existsSync(log) && replay(db, fs.readFileSync(log, 'utf8'))) save(db);
    else {
      id = db.journal;
      fs.rmSync(log, { force: true });
    }
    delete db.journal;
    return db;
  }
  function append(prev, next) {
    if (!id || !fs.existsSync(file)) return save(next);
    const line = JSON.stringify({ journal: id, ...changes(prev.state, next.state) }) + '\n';
    try {
      fs.appendFileSync(log, line, { mode: 0o600 });
    } catch (error) {
      // Disque plein : retirer la ligne incomplète pour garder un journal lisible.
      try {
        fs.truncateSync(log, size);
      } catch {}
      throw error;
    }
    size += Buffer.byteLength(line);
    clearTimeout(timer);
    // Regrouper dans la photographie quand plus personne n'écrit.
    timer = setTimeout(() => compact(next), size > MAX ? 0 : IDLE);
    timer.unref();
  }
  function compact(db) {
    clearTimeout(timer);
    // Ne rien écraser si un autre processus a repris ce fichier entre-temps.
    if (!size || logSize() !== size) return;
    try {
      save(db);
    } catch {
      /* Le journal reste valide et sera repris au prochain démarrage. */
    }
  }
  return { load, save, append, compact };
}
module.exports = { createJournal, draft, clone };
