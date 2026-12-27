'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, add, segment, summary, format, caption } = require('./dist/activity-core.js');
test('Activité · la fermeture au changement de jour répartit le temps à la milliseconde près', () => {
  const t = new Date(2026, 11, 18).getTime();
  const book = fresh(t - 16000);
  add(book, segment(t - 16000, t + 44000, 60000, { app: true, voice: true }));
  const result = summary(book, t + 44000, 7);
  assert.equal(result.count, 2);
  assert.equal(result.days.at(-2).app, 16000);
  assert.equal(result.days.at(-1).app, 44000);
  assert.equal(result.totals.voice, 60000);
  assert.equal(result.totals.stream, 0);
});
test('Activité · les sessions simultanées se recouvrent, le stream commence et finit pendant le vocal', () => {
  const t = new Date(2026, 11, 18).getTime();
  const book = fresh(t);
  const record = (a, b, flags) => add(book, segment(t + a, t + b, b - a, flags));
  record(0, 4000, { app: true, voice: true });
  record(4000, 9500, { voice: true, stream: true });
  record(1500, 7000, { app: true });
  record(7800, 12500, { app: true });
  record(9500, 17000, { voice: true });
  record(190000, 191000, { app: true, voice: true });
  const result = summary(book, t + 191000, 30);
  assert.deepEqual(result.totals, { app: 12700, voice: 18000, stream: 5500, music: 0, game: 0 });
  assert.equal(result.count, 1);
});
test('Activité · les périodes de veille et les sauts d’horloge ne sont pas cumulés', () => {
  assert.equal(segment(0, 86400000, 86400000, {}), null);
  assert.equal(segment(200000, 190000, 1000, {}), null);
  assert.equal(segment(3000, 35000, 1200, {}), null);
  assert.equal(format(10200), '10 s');
  assert.equal(format(3661000, true), '1 h 01 min 1 s');
});
test('Activité · la moyenne inclut les journées sans activité depuis le début du relevé, sur 30 jours maximum', () => {
  const t = new Date(2026, 0, 1).getTime();
  const book = fresh(t);
  const next = new Date(2026, 1, 1).getTime();
  add(book, segment(t, t + 4000, 4000, { app: true }));
  assert.equal(summary(book, t + 3 * 86400000, 7).count, 4);
  add(book, segment(next, next + 1000, 1000, { app: true }));
  assert.deepEqual(Object.keys(book.days), ['2026-02-01']);
  assert.equal(summary(book, next, 30).totals.app, 1000);
});
test('Activité · partage du vocal et des métadonnées musicales uniquement après sélection explicite', () => {
  const flags = { stream: true, voice: true };
  const media = { artist: 'Artiste', title: 'Morceau' };
  assert.equal(caption({}, flags, media), '');
  assert.equal(caption({ music: true }, flags, null), '');
  assert.equal(caption({ music: true }, flags, media), 'Écoute Morceau · Artiste');
  assert.equal(caption({ live: true }, flags, media), 'Partage son écran');
  assert.equal(
    caption({ live: true, music: true }, { voice: true }, media),
    'En vocal · Écoute Morceau · Artiste',
  );
  assert.equal(caption({ music: true }, {}, { title: 'A'.repeat(1000) }).length, 120);
});

test('Partage d’écran · une sélection tardive ne peut pas passer dans un autre salon', async () => {
  const { runInNewContext } = require('node:vm');
  const code = ['sounds', 'voice-quality', 'voice']
    .map((name) => require('node:fs').readFileSync(require.resolve('./dist/' + name + '.js'), 'utf8'))
    .join('\n');
  let click,
    approve,
    capture,
    requests = 0;
  const events = [];
  const dialogAction = {};
  const mediaDevices = {
    getUserMedia: async () => ({ getTracks: () => [], getAudioTracks: () => [{}] }),
    getDisplayMedia: (config) => {
      requests++;
      assert.equal(config.audio, false);
      return new Promise((resolve) => {
        capture = resolve;
      });
    },
  };
  const ctx = {
    navigator: { mediaDevices },
    window: { RTCPeerConnection: true, addEventListener() {}, dispatchEvent() {} },
    KumoStore: { on() {}, signal: (m) => events.push(m) },
    document: {
      addEventListener(type, fn) {
        if (type === 'click') click = fn;
      },
      getElementById: () => dialogAction,
    },
    dialog: { close() {} },
    modal() {},
    setInterval() {},
    clearInterval() {},
    Event,
  };
  const voice = runInNewContext(code + '\nVoice;', ctx);
  const share = () => click({ target: { closest: () => ({ dataset: { kaScreen: 'share' } }) } });
  function display() {
    const video = {
      readyState: 'live',
      stop() {
        this.readyState = 'ended';
      },
    };
    capture({ getTracks: () => [video], getVideoTracks: () => [video] });
    return video;
  }
  await voice.join('salle-1', 0);
  share();
  assert.equal(requests, 0);
  approve = dialogAction.onclick;
  approve();
  assert.equal(requests, 1);
  await voice.join('salle-2', 0);
  const first = display();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(first.readyState, 'ended');
  assert.equal(voice.streaming, false);
  assert.ok(!events.some((m) => m.streaming));
  approve();
  assert.equal(requests, 1);
  share();
  dialogAction.onclick();
  const second = display();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(voice.streaming, true);
  assert.equal(events.at(-1).room, 'salle-2');
  assert.equal(events.at(-1).streaming, true);
  second.onended();
  assert.equal(voice.streaming, false);
  assert.equal(events.at(-1).streaming, false);
  share();
  dialogAction.onclick();
  const third = display();
  await new Promise((resolve) => setImmediate(resolve));
  voice.stop();
  assert.equal(third.readyState, 'ended');
  assert.equal(voice.streaming, false);
});
test('Activité · aucune lecture du lecteur sans accord et aucune activité reçue après expiration', async () => {
  const { runInNewContext } = require('node:vm');
  const code = require('node:fs').readFileSync(require.resolve('./dist/activity.js'), 'utf8');
  const profile = { id: 0, createdAt: 123, status: 'online' },
    friend = { id: 1, status: 'online', activity: 'Libre' };
  const settings = { shareActivity: false, showOnline: true };
  const prefs = { music: true, live: true, show: true, track: true };
  const messages = [];
  let now = 1000000,
    reads = 0,
    receive,
    storage;
  const ctx = {
    KumoActivityCore: require('./dist/activity-core.js'),
    window: {
      kumoDesktop: {
        nowPlaying: async () => {
          reads++;
          return { title: 'Morceau', artist: 'Artiste' };
        },
      },
      addEventListener(type, fn) {
        if (type === 'storage') storage = fn;
      },
    },
    document: { addEventListener() {}, querySelectorAll: () => [], hasFocus: () => false },
    KumoStore: {
      desktop: true,
      signal: (msg) => messages.push(msg),
      on(fn) {
        receive = fn;
      },
    },
    localStorage: {
      getItem: (key) => (key.endsWith('.settings') ? JSON.stringify(prefs) : null),
      setItem() {},
    },
    data: { settings },
    who: 0,
    me: () => profile,
    person: () => friend,
    relation: (id) => ({ accepted: id === 1 }),
    Voice: { room: null, streaming: false },
    Date: { now: () => now },
    performance: { now: () => now },
    setInterval() {},
    clearInterval() {},
  };
  const activity = runInNewContext(code + '\nKumoActivity;', ctx);
  activity.sync();
  assert.equal(reads, 0);
  settings.shareActivity = true;
  activity.sync();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(reads, 1);
  assert.equal(messages.at(-1).text, 'Écoute Morceau · Artiste');
  settings.showOnline = false;
  now += 20000;
  activity.sync();
  assert.equal(messages.at(-1).text, '');
  assert.equal(reads, 1);
  receive({ type: 'activity', who: 1, text: 'En vocal', from: 'client' });
  assert.equal(activity.label(friend), 'En vocal');
  now += 46000;
  assert.equal(activity.label(friend), 'Libre');
  prefs.show = false;
  storage({ key: 'kumo.activity.1.0.123.settings' });
  assert.equal(activity.label(friend), '');
  activity.end();
});
test('Activité · le total conserve les durées des anciens jours mais pas leurs intervalles', () => {
  const jan = new Date(2026, 0, 1, 7).getTime(),
    mar = new Date(2026, 2, 31, 9).getTime();
  const book = fresh(jan);
  add(book, segment(jan, jan + 35000, 35000, { voice: true, game: true }));
  add(book, segment(jan + 3000, jan + 40000, 37000, { game: true, music: true }));
  assert.equal(summary(book, mar, 0).totals.game, 40000);
  add(book, segment(mar, mar + 4000, 4000, { app: true, game: true }));
  const full = summary(book, mar + 4000, 0);
  assert.equal(full.days.length, 30);
  assert.equal(full.count, 90);
  assert.deepEqual(full.totals, { app: 4000, game: 44000, music: 37000, voice: 35000, stream: 0 });
  assert.equal(summary(book, mar + 4000, 7).totals.game, 4000);
  assert.equal(Object.keys(book.days).length, 1);
  assert.equal(Object.keys(book.archive).length, 5);
});
test('Présence · aucune URL d’image distante, aucun champ inattendu, taille et teinte bornées', () => {
  const { presence } = require('./dist/activity-core.js');
  const raw = {
    game: 'Test',
    hue: '1;display:none',
    path: 'x',
    song: { title: 'Écoute', artist: 'Test', cover: 'https://example.test/x' },
  };
  assert.deepEqual(presence(raw), {
    game: 'Test',
    hue: 218,
    song: { title: 'Écoute', artist: 'Test', album: '' },
  });
  assert.equal(
    presence({ song: { title: 'ok', cover: 'data:image/jpeg;base64,/9j/' + 'a'.repeat(32000) } }).song.cover,
    undefined,
  );
  assert.equal(
    presence({ song: { title: 'ok', cover: 'data:image/jpeg;base64,/9j/AAAA' } }).song.cover,
    'data:image/jpeg;base64,/9j/AAAA',
  );
  assert.equal(caption({ game: true }, {}, null, 'Factorio'), 'Joue à Factorio');
  assert.equal(caption({ game: false }, {}, null, 'Factorio'), '');
});
test('Activité · la courbe exclut les jours sans historique et respecte le pic et les interruptions', () => {
  const { insights, wave } = require('./dist/activity-core.js');
  const days = [0, 34000, 0, 1000, 2200].map((app, i) => ({ app, tracked: i > 0 }));
  const peak = insights(days, 'app');
  assert.equal(peak.peak.app, 34000);
  assert.equal(peak.active, 3);
  assert.equal(peak.streak, 2);
  const curve = wave(days, 'app');
  assert.deepEqual(curve.points[1], [300, 8]);
  assert.match(curve.line, /^M300 8/);
  assert.match(curve.area, /Z$/);
  assert.ok(curve.points.every(([, y]) => y >= 8 && y <= 96));
  assert.equal(wave(days.slice(0, 1), 'app').line, '');
});
