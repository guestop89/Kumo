'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const rules = require('./dist/progression-model.js');
const { createProgress } = require('./progression.cjs');
const { createService } = require('./service.cjs');
const community = require('./dist/community.js');
const { MIN, HOUR, DAY } = rules;
const T0 = Date.parse('2026-12-10T09:00:00Z');

function engine(t, start = T0, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-prog-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'p.json');
  const env = { now: start, events: [], file };
  const make = () =>
    createProgress(file, {
      clock: () => env.now,
      born: (who) => 100 + who,
      notify: (who, e) => env.events.push({ who, ...e }) > 0,
      ...options,
    });
  env.p = make();
  env.reopen = () => (env.p.flush(), (env.p = make()));
  env.p.zone(1, 'Europe/Paris');
  return env;
}

test('Niveaux · la courbe est croissante, bornée et conforme aux repères documentés', () => {
  assert.equal(rules.levelOf(0), 1);
  for (let n = 1; n < rules.maxLevel; n++) {
    assert.equal(rules.levelOf(rules.floors[n]), n);
    assert.equal(rules.levelOf(rules.floors[n + 1] - 1), n);
    assert.ok(n === 1 || rules.cost(n) > rules.cost(n - 1));
  }
  assert.deepEqual([5, 10, 20, 50, 100].map((n) => rules.floors[n]), [1350, 6345, 35910, 443205, 3264030]);
  assert.equal(rules.levelOf(1e12), 100);
  assert.equal(rules.gauge(1e12).ratio, 1);
  assert.ok(rules.tiers.length >= 8);
  assert.equal(rules.tierOf(1), 0);
  assert.equal(rules.tierOf(100), rules.tiers.length - 1);
});

test('XP · un message par minute, plafond quotidien, aucune rafale', (t) => {
  const env = engine(t);
  for (let i = 0; i < 20; i++) {
    env.p.posted(1, { channel: 'a' });
    env.now += 1000;
  }
  let d = env.p.details(1);
  assert.equal(d.today.msg, 15);
  assert.equal(d.total.msg, 4, 'un message compté toutes les cinq secondes');
  for (let i = 0; i < 100; i++) {
    env.now += MIN;
    env.p.posted(1, { channel: 'a' });
  }
  d = env.p.details(1);
  assert.equal(d.today.msg, rules.gains.messageCap);
  assert.equal(d.days['2026-12-10'][4], d.xp);
});

test('XP · une réaction retirée puis remise ne compte qu’une fois', (t) => {
  const env = engine(t);
  for (let i = 0; i < 10; i++) {
    env.p.reacted(1, 'm1');
    env.now += MIN;
  }
  assert.equal(env.p.details(1).total.react, 1);
  assert.equal(env.p.details(1).today.react, 3);
});

test('Vocal · seul le temps écoulé au serveur compte, à deux et sans sourdine', (t) => {
  const env = engine(t);
  const on = { counted: true, streaming: true };
  for (let i = 0; i < 500; i++) env.p.voice(1, on);
  assert.equal(env.p.details(1).total.voice, 0, 'des signaux répétés ne créent aucun temps');
  for (let i = 0; i < 100; i++) {
    env.now += 6000;
    env.p.voice(1, on);
  }
  let d = env.p.details(1);
  assert.equal(d.total.voice, 600000);
  assert.equal(d.total.stream, 600000);
  assert.equal(d.today.voice, 40);
  for (let i = 0; i < 100; i++) {
    env.now += 6000;
    env.p.voice(1, { counted: false, streaming: true });
  }
  env.now += HOUR;
  env.p.voice(1, on);
  assert.equal(env.p.details(1).total.voice, 600000, 'ni seul, ni après une coupure');
});

test('Quêtes · trois mesures différentes, tirage stable, récompense unique', (t) => {
  const seen = new Set();
  for (let who = 0; who < 30; who++)
    for (let n = 0; n < 40; n++) {
      const day = rules.dayFrom(20000 + n),
        list = rules.questsOf(who, day);
      assert.equal(list.length, 3);
      assert.equal(new Set(list.map((q) => q.key)).size, 3);
      assert.deepEqual(list, rules.questsOf(who, day));
      seen.add(list.map((q) => q.id).join());
    }
  assert.ok(seen.size > 20);
  const env = engine(t);
  for (let i = 0; i < 60; i++) {
    env.p.posted(1, { channel: 'c' + i, reply: true });
    env.p.reacted(1, 'm' + i);
    env.p.tick(new Set([1]));
    env.now += MIN;
  }
  const won = env.events.filter((e) => e.kind === 'quest');
  assert.equal(new Set(won.map((e) => e.id)).size, won.length);
  assert.ok(won.length >= 2);
  assert.equal(env.p.details(1).total.quests, won.length);
});

test('Flamme · jours consécutifs, remise à zéro, record conservé après redémarrage', (t) => {
  const env = engine(t);
  env.p.seen(1);
  for (let i = 1; i < 5; i++) {
    env.now += DAY;
    env.p.seen(1);
    env.p.seen(1);
  }
  assert.equal(env.p.details(1).flame, 5);
  env.reopen();
  assert.equal(env.p.details(1).flame, 5);
  env.now += 2 * DAY;
  const d = env.p.details(1);
  assert.equal(d.flame, 1);
  assert.equal(d.best, 5);
  assert.ok(d.feats.find((f) => f.id === 'flame3').at > 0);
});

test('Flamme · changer de fuseau ne fabrique aucun jour et ne casse pas un vrai voyage', (t) => {
  const env = engine(t);
  env.p.seen(1);
  const zones = ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Tokyo', 'America/New_York'];
  for (let i = 0; i < 200; i++) env.p.zone(1, zones[i % 4]);
  assert.equal(env.p.details(1).flame, 1);
  assert.equal(env.p.details(1).zone, 'Europe/Paris');
  // Vingt semaines à alterner les fuseaux extrêmes, une connexion par heure.
  const from = env.now;
  for (let h = 0; h < 140 * 24; h++) {
    env.now += HOUR;
    env.p.zone(1, zones[Math.floor(h / 168) % 2]);
    env.p.seen(1);
  }
  const real = (env.now - from) / DAY;
  assert.ok(env.p.details(1).flame <= real + 2, 'jamais plus que les jours réels, à un décalage près');
  // Voyage Paris vers Tokyo, connecté chaque jour civil.
  const trip = engine(t, Date.parse('2026-12-10T10:00:00Z'));
  trip.p.seen(1);
  trip.now = Date.parse('2026-12-18T10:00:00Z') - 7 * DAY;
  for (; trip.now <= Date.parse('2026-12-18T10:00:00Z'); trip.now += DAY) trip.p.seen(1);
  trip.now -= DAY;
  const before = trip.p.details(1).flame;
  trip.now = Date.parse('2026-12-19T18:00:00Z');
  trip.p.zone(1, 'Asia/Tokyo');
  assert.equal(trip.p.details(1).flame, before + 2);
  for (const bad of ['', 'Mars/Base', '+14:00', 'x'.repeat(80), null, {}, '../etc']) assert.equal(rules.validZone(bad), false);
});

test('Nouvel An 2027 · attribué de 00:00:00 à 00:10:00 à Paris, jamais avant ni après', (t) => {
  const at = (iso) => Date.parse(iso);
  assert.equal(rules.newYear.start, at('2027-01-01T00:00:00+01:00'));
  assert.equal(rules.newYear.end, at('2027-01-01T00:10:00+01:00'));
  const env = engine(t, rules.newYear.start - 1);
  const has = (who) => env.p.decorate({ people: [{ id: who }] }).people[0].newYear;
  env.p.seen(1);
  assert.equal(has(1), undefined);
  env.now = rules.newYear.start;
  env.p.tick(new Set([1]));
  assert.equal(has(1), rules.newYear.start);
  env.now = rules.newYear.end;
  env.p.seen(2);
  assert.ok(has(2));
  env.now = rules.newYear.end + 1;
  env.p.seen(3);
  env.p.tick(new Set([3]));
  assert.equal(has(3), undefined);
  env.reopen();
  assert.equal(has(1), rules.newYear.start, 'conservé après un redémarrage');
});

test('Mémoire · agrégats bornés, compte remplacé remis à zéro, fichier illisible mis de côté', (t) => {
  const env = engine(t);
  for (let d = 0; d < 400; d++) {
    for (let i = 0; i < 80; i++) {
      env.p.reacted(1, 'm' + d + '-' + i);
      env.p.posted(1, { channel: 'c' + i });
      env.now += 6000;
    }
    env.now += DAY - 480000;
  }
  env.p.flush();
  assert.equal(Object.keys(env.p.details(1).days).length, 30);
  assert.ok(fs.statSync(env.file).size < 6000, 'taille : ' + fs.statSync(env.file).size);
  const other = createProgress(env.file, { clock: () => env.now, born: () => 999 });
  assert.equal(other.details(1).xp, 0);
  fs.writeFileSync(env.file, '{cassé');
  assert.equal(createProgress(env.file, { clock: () => env.now }).details(1).xp, 0);
  assert.ok(fs.existsSync(env.file + '.illisible'));
});

test('Temps passé · une veille ne compte pas, plusieurs fenêtres comptent une fois', (t) => {
  const env = engine(t);
  env.p.tick(new Set([1]));
  for (let i = 0; i < 4; i++) {
    env.now += 30000;
    env.p.tick(new Set([1]));
  }
  env.now += 6 * HOUR;
  env.p.tick(new Set([1]));
  assert.equal(env.p.details(1).total.active, 120000);
});

test('Le fondateur vérifié garde trois cœurs, sans pouvoir en donner par le profil', () => {
  const s = { people: [{ id: 0, name: 'A', langue: 'fr', hearts: 0 }, { id: 1, name: 'B', langue: 'fr', hearts: 1, moderator: true, grants: ['entraide', 4] }], founderVerified: true };
  const look = (id) => community.visible(s, id, s.people[id], new Set([id]));
  assert.equal(look(0).hearts, 3);
  assert.equal(look(1).hearts, 1);
  assert.equal(look(1).moderator, true);
  assert.deepEqual(look(1).grants, ['entraide']);
  s.founderVerified = false;
  assert.equal(look(0).hearts, 0);
});

test('Service · mesures réelles, fiche privée, journal des messages inchangé', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-prog-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'base.json');
  let now = T0;
  const service = createService(file, { enabled: () => false }, () => true, { clock: () => now });
  const events = [[], []];
  for (const i of [0, 1]) {
    await service.request('s' + i, 'register', { name: 'membre' + i, email: `m${i}@exemple.fr`, password: 'mot-de-passe', langue: 'fr' });
    service.subscribe('s' + i, (e) => events[i].push(e));
  }
  const op = (i, o) => service.request('s' + i, 'state', { op: o });
  const sheet = async (i) => (await service.request('s' + i, 'signal', { type: 'progress', zone: 'Europe/Paris' })).data;
  await sheet(0);
  await sheet(1);
  await op(0, { type: 'post', channel: 'home-0-main', text: 'seul' });
  assert.equal((await sheet(0)).total.msg, 0, 'écrire seul chez soi ne rapporte rien');
  await op(0, { type: 'request', name: 'membre1' });
  await op(1, { type: 'accept', member: 0 });
  await op(0, { type: 'member', server: 'home-0', members: [1] });
  const before = fs.statSync(file + '.log').size;
  const { data } = await op(0, { type: 'post', channel: 'home-0-main', text: 'bonjour' });
  const added = fs.readFileSync(file + '.log', 'utf8').slice(before);
  assert.ok(added.length < 700, 'ligne de journal : ' + added.length);
  assert.ok(!/progress|flame|"xp"/.test(added));
  assert.ok(!JSON.stringify(data).includes('flame'));
  assert.ok(data.people.every((p) => p.level >= 1));
  let own = await sheet(0);
  assert.equal(own.today.msg, 15);
  assert.ok(own.feats.find((f) => f.id === 'hello').at && own.feats.find((f) => f.id === 'friend').at);
  assert.ok(events[0].some((e) => e.type === 'progress' && e.id === 'hello'));
  assert.ok(!events[1].some((e) => e.type === 'progress' && e.id === 'hello'), 'les succès ne sont annoncés qu’à leur propriétaire');
  const id = data.messages.at(-1).id;
  await op(0, { type: 'react', id, emoji: '🎉' });
  await op(1, { type: 'react', id, emoji: '🎉' });
  assert.equal((await sheet(0)).total.react, 0);
  assert.equal((await sheet(1)).total.react, 1);
  // Vocal : seul, puis à deux, puis en sourdine.
  const ping = (i, more) => service.request('s' + i, 'signal', { type: 'voice', kind: 'ping', room: 'home-0-lounge', ...more });
  for (let k = 0; k < 5; k++) (now += 6000), await ping(0);
  assert.equal((await sheet(0)).total.voice, 0);
  for (let k = 0; k < 11; k++) (now += 6000), await ping(1), await ping(0);
  const talked = (await sheet(0)).total.voice;
  assert.ok(talked >= 60000 && talked <= 66000, String(talked));
  for (let k = 0; k < 10; k++) (now += 6000), await ping(1, { muted: true }), await ping(0);
  assert.ok((await sheet(0)).total.voice <= talked + 6000);
  service.close();
  const again = createService(file, { enabled: () => false }, () => true, { clock: () => now });
  await again.request('x', 'login', { name: 'membre0', password: 'mot-de-passe' });
  assert.equal((await again.request('x', 'signal', { type: 'progress' })).data.total.msg, 1);
  assert.ok(!('progress' in JSON.parse(fs.readFileSync(file)).state));
});

test('Dessins et traductions · une icône unique par élément, six langues partout', () => {
  const art = require('./dist/badge-art.js');
  const badges = require('./dist/badges.js');
  assert.deepEqual(Object.keys(community.languages).filter((c) => !art.known.flags.includes(c)), []);
  assert.equal(art.known.emblems, rules.tiers.length);
  assert.equal(new Set(art.known.flags.map((c) => art.flag(c))).size, art.known.flags.length);
  assert.equal(new Set(rules.feats.map((f) => art.feat(f.id))).size, rules.feats.length);
  assert.ok(rules.feats.length >= 12 && rules.feats.every((f) => art.known.feats.includes(f.id)));
  const list = badges.catalog({ langue: 'fr', createdAt: 1 }, null, community.languages);
  assert.ok(list.every((b) => b.how && (b.id === 'language' || art.known.badges.includes(b.id))));
  const node = { addEventListener() {}, querySelectorAll: () => [], matches: () => false, closest: () => null };
  const ctx = vm.createContext({
    localStorage: { getItem: () => 'en', setItem() {} },
    document: { ...node, documentElement: {}, body: { ...node, nodeType: 1, isConnected: true } },
    Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
    MutationObserver: class { observe() {} disconnect() {} },
  });
  const read = (name) => fs.readFileSync(path.join(__dirname, 'dist', name), 'utf8');
  const i18n = vm.runInContext(read('i18n.js') + ';KumoI18n', ctx);
  const source = read('lang/progression.js');
  vm.runInContext(source, ctx);
  const rows = source.split('`')[1].trim().split('\n');
  for (const row of rows) {
    const parts = row.split('|');
    assert.equal(parts.length, 6, row);
    assert.ok(parts.every((p) => p.trim()), row);
    const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    assert.ok(parts.every((p) => holes(p) === holes(parts[0])), row);
  }
  const base = new Set([...read('i18n.js').matchAll(/^([^|\n]+)\|[^|\n]+\|[^|\n]+\|[^|\n]+\|[^|\n]+\|[^|\n]+$/gm)].map((m) => m[1]));
  const known = new Set([...rows.map((r) => r.split('|')[0]), ...base]);
  const used = new Set([
    ...rules.tiers.map((x) => x.name),
    ...rules.feats.flatMap((x) => [x.name, x.text]),
    ...rules.pools.flat().map((x) => x.text),
    ...Object.values(badges.grantable).flatMap((x) => [x.name, x.text]),
    ...Object.values(community.languages),
  ]);
  for (const name of ['progress.js', 'stats.js', 'badges.js', 'activity.js']) {
    const code = read(name);
    for (const m of code.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(m[1]);
    for (const m of code.matchAll(/\bt\([^'()]*\? '([^']+)' : '([^']+)'/g)) used.add(m[1]), used.add(m[2]);
    for (const m of code.matchAll(/toggle\('\w+', '([^']+)', (?:\w+ \? )?'([^']+)'(?: : '([^']+)')?/g)) for (const s of m.slice(1)) s && used.add(s);
  }
  assert.ok(used.size > 150);
  assert.deepEqual([...used].filter((key) => !known.has(key)), []);
  assert.equal(i18n.t('Succès'), 'Achievements');
});
