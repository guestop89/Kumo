'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const markdown = require('./dist/markdown.js');
const model = require('./dist/model.js');
const delta = require('./dist/delta.js');
const { createService } = require('./service.cjs');
const { draft, clone } = require('./journal.cjs');
const { addUser, initialState, apply, snapshot, dm } = model;
const uuid = () => crypto.randomUUID();
const html = (text, options) => markdown.render(text, options);

test('Mise en forme : titres, styles imbriqués, listes, citations et code', () => {
  assert.equal(html('**a *b***'), '<strong>a <em>b</em></strong>');
  assert.equal(html('***x***'), '<strong><em>x</em></strong>');
  assert.equal(html('__u__ ~~s~~ _i_'), '<u>u</u> <s>s</s> <em>i</em>');
  assert.match(html('# T\n## U\n### V\n-# petit'), /md-h1.*T.*md-h2.*U.*md-h3.*V.*md-small">petit/);
  assert.equal(html('#### non'), '#### non');
  assert.match(html('- a\n  - b\n- c'), /^<ul><li>a<ul><li>b<\/li><\/ul><\/li><li>c<\/li><\/ul>$/);
  assert.match(html('3. a\n4. b'), /^<ol start="3">/);
  assert.match(html('> a\n> b\nc'), /^<blockquote>.*a\nb.*<\/blockquote>.*c/s);
  assert.match(html('>>> a\nb\n# c'), /^<blockquote>.*md-h1.*<\/blockquote>$/s);
  assert.equal(html('`**a**`'), '<code>**a**</code>');
  assert.match(html('```js\na < b\n**c**\n```'), /<span>js<\/span>.*<code>a &lt; b\n\*\*c\*\*<\/code>/s);
  assert.match(html('||secret||'), /data-spoiler="0".*inert>secret/);
  assert.doesNotMatch(html('||secret||', { revealed: () => true }), /inert|data-spoiler/);
});

test('Mise en forme : le texte ordinaire reste intact', () => {
  for (const text of ['2 * 3 * 4', 'snake_case_name', '**', '****', '||||', '***', 'a ** b', '``` ouvert', '#5', '5 > 3', '-1', 'a@b.fr'])
    assert.equal(html(text), markdown.esc(text), text);
  assert.equal(html('\\*non\\* \\_non\\_'), '*non* _non_');
  assert.equal(html('un\n\ndeux'), 'un\n\ndeux');
});

test('Mise en forme : liens sûrs et sortie toujours échappée', () => {
  assert.match(html('voir https://a.fr/x_(y)_z.'), /href="https:\/\/a\.fr\/x_\(y\)_z"[^>]*>https:\/\/a\.fr\/x_\(y\)_z<\/a>\.$/);
  assert.match(html('[site](https://a.fr)'), /href="https:\/\/a\.fr" title="https:\/\/a\.fr"[^>]*>site<\/a>$/);
  // Un libellé en forme d'adresse ne peut pas cacher une autre destination.
  assert.doesNotMatch(html('[https://bon.fr](https://faux.fr)'), />https:\/\/bon\.fr<\/a>\]?.*title=/);
  assert.doesNotMatch(html('[x](javascript:alert(1))'), /<a/);
  const attacks = ['<img src=x onerror=1>', '"><script>1</script>', "' onclick='1", 'https://a.fr/"onmouseover="1', '```"><b>\nx```'];
  for (const a of attacks)
    for (const wrap of ['', '**', '||', '`', '# ', '> ', '- ', '```']) {
      const out = html(wrap + a + (wrap.trim() === wrap ? wrap : ''));
      assert.doesNotMatch(out, /<(?:img|script|b)\b/);
      assert.doesNotMatch(out, /<[a-z]+[^>]*\son[a-z]+=/);
    }
});

test('Mise en forme : temps borné sur des entrées hostiles', () => {
  const bits = ['*', '_', '`', '**', '||', '[', '](', '> ', '>', '```', '*a ', '_a', '**a*', '- ', '  - a\n', '@a', '#', 'http://', '\\', '*_~|', '[a](http://', '||**__', '(', '1. a\n'];
  for (const bit of bits) {
    // Temps processeur, insensible à la charge de la machine.
    const start = process.cpuUsage();
    const text = bit.repeat(Math.ceil(4000 / bit.length));
    html(text);
    markdown.plain(text);
    markdown.mentions(text);
    assert(process.cpuUsage(start).user < 250000, bit);
  }
});

test('Crochet pour les émojis, extraits et mentions hors du code', () => {
  const hook = ({ text, index }) => (text.startsWith(':fete:', index) ? { length: 6, html: '<img alt="fete">' } : null);
  markdown.inline.push(hook);
  try {
    assert.equal(html('**:fete:** `:fete:` :non:'), '<strong><img alt="fete"></strong> <code>:fete:</code> :non:');
    assert.equal(markdown.plain(':fete: ok'), ':fete: ok');
  } finally {
    markdown.inline.pop();
  }
  assert.equal(markdown.plain('# **Titre**\n- a ||caché|| `b`'), 'Titre • a ▒▒▒▒ b');
  assert.deepEqual(markdown.mentions('@lune, **@sol.eil** `@code` a@b.fr\n```\n@bloc\n```'), ['lune', 'sol.eil']);
});

function space() {
  const state = initialState();
  for (const name of ['Lune', 'Soleil', 'Terre', 'Mars']) addUser(state, name);
  // Aucun compte n'est ici l'administrateur de l'hôte.
  const server = uuid(),
    channel = server + '-main';
  const send = (who, type, fields = {}) => apply(state, who, { type, server, channel, ...fields });
  for (const [id, name] of [[1, 'Soleil'], [2, 'Terre']]) {
    send(0, 'request', { name });
    send(id, 'accept', { member: 0 });
  }
  send(0, 'server', { id: server, name: 'Club', members: [1, 2] });
  const s = state.servers.find((x) => x.id === server);
  const post = (who, text, fields) => {
    send(who, 'post', { text, ...fields });
    return state.messages.at(-1);
  };
  return { state, server, channel, send, post, s };
}

test('Mentions : calcul côté serveur, lecteurs seulement et permission @everyone', () => {
  const { state, send, post, s } = space();
  let m = post(1, 'Salut @lune, @Mars et `@Terre` @everyone', { mentions: [3], everyone: true });
  assert.deepEqual(m.mentions, [0]);
  assert.equal(m.everyone, undefined);
  assert.equal(post(0, '@everyone').everyone, true);
  // Pour tous.
  assert.throws(() => send(1, 'space-everyone', { permissions: ['mention'] }));
  send(0, 'space-everyone', { permissions: ['write', 'mention'] });
  assert.equal(post(1, '@everyone.').everyone, true);
  send(0, 'space-everyone', { permissions: ['write'] });
  assert.equal(post(1, '@everyone').everyone, undefined);
  // Par rôle.
  send(0, 'space-role', { name: 'Voix', color: '#112233', permissions: ['mention'] });
  send(0, 'space-assign', { member: 1, roles: [s.roles[0].id] });
  assert.equal(post(1, '@everyone').everyone, true);
  m = post(2, '@everyone');
  assert.equal(m.everyone, undefined);
  send(2, 'edit', { id: m.id, text: '@everyone @soleil', everyone: true });
  assert.equal(m.everyone, undefined);
  assert.deepEqual(m.mentions, [1]);
  send(2, 'edit', { id: m.id, text: 'rien' });
  assert.equal(m.mentions, undefined);
  // Un salon privé ne mentionne que ceux qui le lisent.
  const secret = uuid();
  send(0, 'channel', { id: secret, name: 'secret', group: 1, access: [s.roles[0].id] });
  m = post(0, '@soleil @terre', { channel: secret });
  assert.deepEqual(m.mentions, [1]);
  assert(!snapshot(state, 2).messages.some((x) => x.id === m.id));
});

test('Mentions : un groupe accepte @everyone, un MP en clair n’enregistre rien', () => {
  const { state, send } = space();
  const group = uuid();
  send(0, 'group', { id: group, name: 'Trio', members: [1] });
  send(1, 'post', { channel: group + '-main', text: '@everyone' });
  assert.equal(state.messages.at(-1).everyone, true);
  const channel = dm(0, 1);
  send(0, 'dm-choice', { channel, choice: 'request' });
  const { requestId } = state.relationships[0];
  send(1, 'dm-choice', { channel, choice: 'agree', requestId });
  send(0, 'post', { channel, text: '@soleil', plainId: requestId });
  assert.equal(state.messages.at(-1).mentions, undefined);
});

test('Fils : création, droits du parent, réponses et cascade', () => {
  const { state, server, channel, send, post, s } = space();
  const root = post(1, 'Idée de sortie');
  assert.throws(() => send(3, 'thread-create', { id: root.id, name: 'Intrus' }));
  assert.throws(() => send(2, 'thread-create', { id: root.id, name: '  ' }));
  send(2, 'thread-create', { id: root.id, name: 'Sortie\u202e' });
  assert.equal(state.threads[0].name, 'Sortie');
  assert.throws(() => send(1, 'thread-create', { id: root.id, name: 'Deux' }), /déjà un fil/);
  const a = post(2, 'Oui', { thread: root.id });
  const b = post(0, 'Quand ?', { thread: root.id, reply: a.id });
  assert.equal(b.thread, root.id);
  assert.equal(b.reply, a.id);
  // Une réponse ne traverse pas la limite entre le salon et le fil.
  assert.equal(post(0, 'x', { reply: a.id }).reply, undefined);
  assert.throws(() => send(1, 'thread-create', { id: a.id, name: 'Imbriqué' }));
  assert.throws(() => send(1, 'post', { text: 'x', thread: uuid() }), /supprimé/);
  assert.throws(() => send(1, 'post', { text: 'x', thread: 'x', channel: 'home-1-main' }));
  assert.throws(() => send(3, 'post', { text: 'x', thread: root.id }));
  assert.equal(snapshot(state, 1).threads.length, 1);
  assert.equal(snapshot(state, 3).threads.length, 0);
  // Renommer et supprimer : auteur du fil ou modération.
  assert.throws(() => send(1, 'thread-edit', { id: root.id, name: 'Non' }));
  send(2, 'thread-edit', { id: root.id, name: 'Balade' });
  assert.throws(() => send(1, 'thread-delete', { id: root.id }));
  send(0, 'thread-delete', { id: root.id });
  assert.equal(state.threads.length, 0);
  assert(state.messages.includes(root) && !state.messages.some((m) => m.thread));
  // Supprimer le message d'origine, puis le salon, emporte le fil.
  send(1, 'thread-create', { id: root.id, name: 'Encore' });
  post(2, 'Réponse', { thread: root.id });
  send(1, 'delete', { id: root.id });
  assert.equal(state.threads.length, 0);
  assert(!state.messages.some((m) => m.thread));
  const room = uuid();
  send(0, 'channel', { id: room, name: 'autre', group: 1 });
  const other = post(0, 'x', { channel: room });
  send(0, 'thread-create', { id: other.id, name: 'Autre' });
  post(1, 'y', { channel: room, thread: other.id });
  // Lecture seule : ni réponse ni nouveau fil.
  send(0, 'edit-channel', { id: room, name: 'autre', writers: [] });
  assert.throws(() => post(1, 'z', { channel: room, thread: other.id }));
  send(0, 'remove-channel', { id: room });
  assert.equal(state.threads.length, 0);
  assert.equal(state.messages.filter((m) => m.channel === room).length, 0);
  assert.equal(s.channels.length, 1);
  assert(server && channel);
});

const off = { enabled: () => false };
const user = (i) => ({ name: 'membre' + i, email: `m${i}@example.com`, password: 'mot-de-passe-' + i, langue: 'fr' });
async function host(t, count) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-messages-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'comptes.json');
  const service = createService(file, off);
  const events = [];
  for (let i = 0; i < count; i++) {
    await service.request(i, 'register', user(i));
    service.subscribe(i, (e) => events.push({ to: i, ...e }));
  }
  const op = async (id, op) => (await service.request(id, 'state', { op })).data;
  return { file, service, op, events };
}

test('Fils : journal, reprise après arrêt et différences', async (t) => {
  const { file, service, op } = await host(t, 1);
  const channel = 'home-0-main';
  const client = delta.receiver();
  const pull = async (o) => {
    const { data } = await service.request(0, 'state', { op: o, have: client.tag });
    return client.accept(JSON.parse(JSON.stringify(data)));
  };
  let view = await pull({ type: 'post', text: 'racine', channel });
  const root = view.messages[0].id;
  await pull({ type: 'post', text: 'autre', channel });
  await pull({ type: 'thread-create', id: root, name: 'Fil' });
  view = await pull({ type: 'post', text: 'réponse', channel, thread: root });
  assert.equal(view.threads.length, 1);
  assert.equal(view.messages[2].thread, root);
  const before = (await op(0)).messages;
  let copy = createService(file, off);
  let back = (await copy.request('x', 'login', user(0))).data;
  assert.deepEqual(back.messages, before);
  assert.deepEqual(back.threads, view.threads);
  // La suite passe par la base reprise, seule à tenir désormais le journal.
  back = (await copy.request('x', 'state', { op: { type: 'delete', id: root } })).data;
  view = back;
  assert.deepEqual([view.threads.length, view.messages.map((m) => m.text)], [0, ['autre']]);
  copy = createService(file, off);
  back = (await copy.request('x', 'login', user(0))).data;
  assert.deepEqual([back.threads.length, back.messages.map((m) => m.text)], [0, ['autre']]);
});

test('Fils : une ancienne base sans la clé et les messages immuables', () => {
  const { state, channel } = space();
  apply(state, 0, { type: 'post', text: 'ancien', channel });
  delete state.threads;
  const root = state.messages[0];
  assert.deepEqual(snapshot(state, 0).threads, []);
  const frozen = JSON.stringify(state.messages);
  const next = draft({ state: Object.freeze(state) }, root.id);
  apply(next.state, 0, { type: 'thread-create', id: root.id, name: 'Fil' });
  const after = draft(next, root.id);
  apply(after.state, 0, { type: 'delete', id: root.id });
  assert.equal(JSON.stringify(state.messages), frozen);
  assert.equal(next.state.threads.length, 1);
  assert.equal(after.state.threads.length, 0);
  assert(clone);
});

test('Saisie : vue des seuls lecteurs du salon ou du correspondant', async (t) => {
  const { service, op, events } = await host(t, 4);
  for (const i of [1, 2]) {
    await op(0, { type: 'request', name: 'membre' + i });
    await op(i, { type: 'accept', member: 0 });
  }
  await op(0, { type: 'member', server: 'home-0', members: [1, 2] });
  await op(0, { type: 'space-role', server: 'home-0', name: 'Cercle', color: '#112233', permissions: [] });
  const role = (await op(0)).servers.find((s) => s.id === 'home-0').roles[0].id;
  await op(0, { type: 'space-assign', server: 'home-0', member: 1, roles: [role] });
  const secret = uuid();
  await op(0, { type: 'channel', server: 'home-0', id: secret, name: 'secret', group: 1, access: [role] });
  const typing = async (from, cid, extra) => {
    events.length = 0;
    await service.request(from, 'signal', { type: 'typing', cid, active: true, ...extra });
    return events.filter((e) => e.type === 'typing');
  };
  assert.deepEqual((await typing(0, 'home-0-main')).map((e) => e.to), [1, 2]);
  assert.deepEqual((await typing(0, secret)).map((e) => e.to), [1]);
  const [event, ...rest] = await typing(1, dm(0, 1), { text: 'brouillon', who: 3, thread: 'x' });
  assert.equal(rest.length, 0);
  assert.equal(event.to, 0);
  assert.equal(event.who, 1);
  assert.equal(event.text, undefined);
  await assert.rejects(typing(2, secret));
  await assert.rejects(typing(3, dm(0, 1)));
  await op(1, { type: 'preferences', values: { typing: false } });
  assert.equal((await typing(1, dm(0, 1))).length, 0);
});

test('Traductions : six langues, sans doublon, et tous les textes des nouveaux fichiers', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, 'dist', f), 'utf8');
  const rows = read('lang/messages.js').split('`')[1].trim().split('\n').map((l) => l.split('|'));
  for (const row of rows) {
    assert.equal(row.length, 6, row[0]);
    assert(row.every((v) => v.trim()), row[0]);
    const holes = (v) => (v.match(/\{\w+\}/g) || []).sort().join();
    for (const v of row) assert.equal(holes(v), holes(row[0]), row[0]);
  }
  const known = new Set([...rows, ...read('i18n.js').split('\n').map((l) => l.split('|'))].map((r) => r[0]));
  for (const f of ['messages.js', 'mentions.js', 'threads.js', 'alerts.js', 'shortcuts.js', 'celebrate.js'])
    for (const [, key] of read(f).matchAll(/(?:\bt|fill|KumoI18n\.t)\(\s*'([^']+)'/g)) assert(known.has(key), key);
});

test('Surprise : dessins originaux autonomes, sans photo ni hôte externe', () => {
  const context = require('node:vm').createContext({ encodeURIComponent });
  const art = require('node:vm').runInContext(
    fs.readFileSync(path.join(__dirname, 'dist/festival-art.js'), 'utf8') + ';KumoFestivalArt',
    context,
  );
  assert(Object.keys(art.images).length >= 16);
  for (const key of [...art.heroes, ...art.sky]) {
    const svg = decodeURIComponent(art.images[key]);
    assert.match(svg, /^data:image\/svg\+xml,<svg /);
    assert.doesNotMatch(svg, /<image|<script|url\((?!#)|href/);
  }
});
