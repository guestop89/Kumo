'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { createService } = require('./service.cjs');
const { nowPlaying } = require('./media.cjs');
test('Musique · seul un lecteur actif fournit le titre et l’artiste', async () => {
  const linux = async () => 'Paused\tAncien\tCiel\nPlaying\tLumière\tÉté\n';
  assert.deepEqual(await nowPlaying('linux', linux), { title: 'Lumière', artist: 'Été' });
  assert.equal(await nowPlaying('linux', async () => 'Paused\tLune\tJazz'), null);
  const win = async () => JSON.stringify({ title: ' A\nB ', artist: 'Été', path: 'exclu' });
  assert.deepEqual(await nowPlaying('win32', win), { title: 'A B', artist: 'Été' });
  assert.equal(await nowPlaying('win32', async () => ''), null);
  assert.equal(
    await nowPlaying('linux', async () => {
      throw Error();
    }),
    null,
  );
});
test('Musique · lecture MPRIS sans playerctl', async () => {
  const bus = async (cmd, args) => {
    if (cmd.endsWith('playerctl')) throw Error();
    if (args.at(-1) === 'list') return '[{"name":"org.mpris.MediaPlayer2.test"}]';
    if (args.at(-1) === 'PlaybackStatus') return '{"data":"Playing"}';
    return '{"data":{"xesam:artist":{"data":["A","B"]},"xesam:title":{"data":"Mix"}}}';
  };
  assert.deepEqual(await nowPlaying('linux', bus), { title: 'Mix', artist: 'A, B' });
});
test('Présence · consentement, identité serveur, aucun historique et diffusion aux amis uniquement', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo5-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'test.json');
  const service = createService(file, { enabled: () => false });
  const events = [[], [], []];
  for (const [i, name] of ['Verte', 'Bleu', 'Rose'].entries()) {
    await service.request(i, 'register', {
      name,
      langue: 'fr',
      email: name + '@example.test',
      password: randomUUID(),
    });
    service.subscribe(i, (m) => {
      if (m.type === 'activity') events[i].push(m);
    });
  }
  const op = (id, op) => service.request(id, 'state', { op });
  const signal = (text) => service.request(1, 'signal', { type: 'activity', who: 0, from: 'inventé', text });
  await op(0, { type: 'request', name: 'Bleu' });
  await op(1, { type: 'accept', member: 0 });
  assert.equal(service.canShareActivity(1), false);
  await assert.rejects(signal('Jazz'), /désactivé/);
  await op(1, { type: 'preferences', values: { shareActivity: true } });
  await op(1, { type: 'request', name: 'Rose' });
  assert.equal(service.canShareActivity(1), true);
  await signal('Jazz');
  assert.equal(events[0].at(-1).who, 1);
  assert.notEqual(events[0].at(-1).from, 'inventé');
  assert.equal(events[0].at(-1).text, 'Jazz');
  assert.equal(events[2].length, 0);
  assert(!fs.readFileSync(file, 'utf8').includes('Jazz'));
  await assert.rejects(signal('a'.repeat(121)), /invalide/);
  await op(1, { type: 'preferences', values: { showOnline: false } });
  assert.equal(events[0].at(-1).text, '');
  await assert.rejects(signal('Jazz'), /désactivé/);
  await op(1, { type: 'preferences', values: { showOnline: true } });
  await op(0, { type: 'unfriend', member: 1 });
  await signal('Privé');
  assert.equal(events[0].at(-1).text, '');
  service.logout(1);
  assert(!service.canShareActivity(1));
});
