'use strict';
// Traduction des messages d'erreur au moment de l'affichage, y compris ceux qui contiennent une valeur.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const community = require('./dist/community.js');
const read = (name) => fs.readFileSync(path.join(__dirname, 'dist', name), 'utf8');
const files = ['vocaux','pratique','space-settings','spaces-model', 'spaces', 'model', 'groups', 'soundboard', 'soundboard-model', 'community', 'medias-model', 'profile-model', 'messages-model'];

function load(code) {
  const body = { matches: () => false, closest: () => true, isConnected: false };
  const context = {
    localStorage: { getItem: () => code, setItem() {} },
    document: { documentElement: {}, body, querySelectorAll: () => [] },
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    Node: {},
    WeakMap,
  };
  vm.runInNewContext(read('i18n.js') + ';globalThis.KumoI18n = KumoI18n', context);
  for (const name of fs.readdirSync(path.join(__dirname, 'dist/lang'))) vm.runInNewContext(read('lang/' + name), context);
  return context.KumoI18n;
}
const error = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.message;
  }
  assert.fail('Refus attendu');
};

test('Erreurs du serveur : les valeurs sont reprises, les libellés traduits', () => {
  const [fr, en, ru] = ['fr', 'en', 'ru'].map(load);
  const state = {
    people: [{ id: 0, name: 'a' }, { id: 1, name: 'b' }],
    servers: [{ id: 's', members: [1], channels: [{ id: 'c' }], slow: 30 }],
    messages: [],
    spacePosts: { s: { 1: Date.now() } },
    timeouts: {},
    policy: {},
  };
  const post = () => error(() => community.guard(state, 1, { type: 'post', channel: 'c' }));
  const local = post();
  assert.match(local, /^Mode lent de cet espace · réessaie dans (30|29) s\.$/);
  assert.equal(fr.message(local), local);
  assert.match(en.message(local), /^Slow mode in this space · try again in (30|29) s\.$/);
  state.timeouts[1] = Date.now() + 600000;
  assert.equal(en.message(post()), 'You can’t send messages for now. Try again in 10 min.');
  state.timeouts = {};
  for (const [key, label] of Object.entries(community.rules)) {
    const text = '{libelle} · option désactivée par l’administration.'.replace('{libelle}', label);
    for (const i18n of [en, ru]) {
      assert(i18n.message(text).startsWith(i18n.t(label) + ' · '), key);
      assert.doesNotMatch(i18n.message(text), /désactivée/);
    }
  }
  assert.equal(en.message('Limite de 16 sons atteinte.'), 'Limit of 16 sounds reached.');
  assert.match(en.message(error(() => community.command({ members: [] }, '/lent 3', 0))), /^Duration in seconds · 0, 5/);
});

test('Un texte de membre n’est jamais reconnu comme un message à valeur', () => {
  const en = load('en');
  for (const text of ['Alice · option désactivée par l’administration.', 'Limite de <b>3</b> sons atteinte.', 'Mode lent · réessaie dans Alice s.', 'Bob : Limite de 3 sons atteinte.', '{n}', ''])
    assert.equal(en.message(text), text);
});

test('Chaque texte à valeur existe dans les six langues et garde ses emplacements', () => {
  const rows = new Map();
  for (const source of [read('i18n.js'), ...fs.readdirSync(path.join(__dirname, 'dist/lang')).map((n) => read('lang/' + n))])
    for (const line of source.split('\n')) {
      const row = line.trim().split('|');
      if (row.length === 6) rows.set(row[0], row);
    }
  const used = new Set();
  for (const name of files)
    for (const [, text] of read(name + '.js').matchAll(/'([^'\n]*\{(?:n|name|date|liste|libelle)\}[^'\n]*)'/g))
      if (!/^\{\w+\}$/.test(text)) used.add(text);
  assert(used.size > 30);
  for (const text of used) {
    assert(rows.has(text), text);
    for (const [slot] of text.matchAll(/\{\w+\}/g)) assert(rows.get(text).every((cell) => cell.includes(slot)), text);
  }
});
