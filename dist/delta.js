'use strict';
// Synchronisation par différences. Le serveur garde les dernières vues envoyées à
// chaque session et ne transmet que ce qui a changé. Sans vue commune, il renvoie tout.
const KumoDelta = (() => {
  const lists = ['messages', 'people', 'servers', 'threads'];
  const kept = 4;
  // Les chaînes et objets partagés entre deux versions sont comparés sans être relus.
  function same(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b))
      return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
  }
  function listDiff(prev, next) {
    const old = new Map(prev.map((v) => [v.id, v])),
      ids = new Set(next.map((v) => v.id));
    const put = next.filter((v) => !old.has(v.id) || !same(old.get(v.id), v));
    const del = prev.filter((v) => !ids.has(v.id)).map((v) => v.id);
    const natural = [
      ...prev.filter((v) => ids.has(v.id)).map((v) => v.id),
      ...next.filter((v) => !old.has(v.id)).map((v) => v.id),
    ];
    const moved = next.some((v, i) => v.id !== natural[i]);
    if (!put.length && !del.length && !moved) return null;
    return { put, del, ...(moved ? { order: next.map((v) => v.id) } : {}) };
  }
  function listMerge(prev, { put, del, order }) {
    const items = new Map(prev.map((v) => [v.id, v]));
    for (const id of del) items.delete(id);
    for (const v of put) items.set(v.id, v);
    return order ? order.map((id) => items.get(id)) : [...items.values()];
  }
  function diff(prev, next) {
    const out = { set: {}, gone: Object.keys(prev).filter((k) => !Object.hasOwn(next, k)), lists: {} };
    for (const [k, v] of Object.entries(next)) {
      if (lists.includes(k) && Array.isArray(prev[k]) && Array.isArray(v)) {
        const change = listDiff(prev[k], v);
        if (change) out.lists[k] = change;
      } else if (!Object.hasOwn(prev, k) || !same(prev[k], v)) out.set[k] = v;
    }
    return out;
  }
  function merge(prev, { set, gone, lists: changes }) {
    const next = { ...prev, ...set };
    for (const k of gone) delete next[k];
    for (const [k, change] of Object.entries(changes)) next[k] = listMerge(prev[k], change);
    return next;
  }
  function history() {
    const views = [];
    return {
      find: (tag) => views.find((v) => v.tag === tag)?.view,
      add(tag, view) {
        views.push({ tag, view });
        if (views.length > kept) views.shift();
      },
      get tag() {
        return views.at(-1)?.tag || '';
      },
      clear: () => (views.length = 0),
    };
  }
  function sender() {
    const sent = history();
    return (view, have) => {
      const tag = crypto.randomUUID(),
        base = have && sent.find(have);
      sent.add(tag, view);
      return { sync: base ? { tag, base: have, delta: diff(base, view) } : { tag, full: view } };
    };
  }
  function receiver() {
    const received = history();
    return {
      get tag() {
        return received.tag;
      },
      clear: received.clear,
      // Renvoie null si la base a disparu. L'appelant redemande alors une vue complète.
      accept(answer) {
        const sync = answer?.sync;
        if (!sync) return answer;
        const base = sync.delta && received.find(sync.base);
        if (sync.delta && !base) return null;
        const view = sync.delta ? merge(base, sync.delta) : sync.full;
        received.add(sync.tag, view);
        // Une copie de surface : l'interface remplace ses listes sans altérer la base.
        return { ...view };
      },
    };
  }
  return { same, diff, merge, sender, receiver };
})();
if (typeof module !== 'undefined') module.exports = KumoDelta;
