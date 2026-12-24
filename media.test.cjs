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
  const service = createService(file, { enabled: () => false }, () => true);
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
  await service.request(1, 'signal', {
    type: 'activity',
    text: 'Test de jeu',
    game: 'Factorio',
    hue: 140,
    song: { title: 'Ballade', cover: 'file:///private' },
    secret: 'x',
  });
  assert.equal(events[0].at(-1).game, 'Factorio');
  assert.equal(events[0].at(-1).song.title, 'Ballade');
  assert.equal(events[0].at(-1).song.cover, undefined);
  assert.equal(events[0].at(-1).secret, undefined);
  assert.equal(events[2].length, 0);
  const allow = (value) =>
    op(0, { type: 'moderate', action: 'permission', key: 'activity', member: 1, value });
  await allow(false);
  assert.equal(events[0].at(-1).text, '');
  assert.equal(service.canShareActivity(1), false);
  await assert.rejects(signal('Jazz'), /désactivé/);
  await allow(true);
  assert.equal(service.canShareActivity(1), true);
  assert(!fs.readFileSync(file, 'utf8').includes('Ballade'));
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
test('Jeux · seuls les noms reconnus sont émis et aucune ligne de commande ne sert à la détection', async () => {
  const { currentGame } = require('./media.cjs');
  if (process.getuid) {
    assert.equal(
      await currentGame('linux', async (cmd, args) => {
        assert.deepEqual(args.slice(-2), ['comm=', '--sort=-start_time']);
        return 'ps\nsteam\ncs2\n';
      }),
      'Counter-Strike 2',
    );
    assert.equal(await currentGame('linux', async () => 'firefox\njava\nnode\n'), '');
  }
  assert.equal(
    await currentGame('win32', async () => '"explorer.exe","1"\r\n"RocketLeague.EXE","2"\r\n'),
    'Rocket League',
  );
  assert.equal(
    await currentGame('win32', async () => {
      throw Error('Indisponible');
    }),
    '',
  );
});
test('Pochettes · le lecteur ne transmet jamais une URL, une liste de processus ni un chemin au client', async () => {
  const { albumURL } = require('./media.cjs');
  const id = 'a'.repeat(40);
  assert.equal(albumURL('https://open.spotify.com/image/' + id), 'https://i.scdn.co/image/' + id);
  for (const url of [
    'file:///tmp/x',
    'https://i.scdn.co.example.test/image/' + id,
    'http://127.0.0.1/',
    'https://i.scdn.co/image/' + id + '?q=x',
  ])
    assert.equal(albumURL(url), '');
  assert.deepEqual(
    await nowPlaying('linux', async () => 'Playing\tTitre\tArtiste\tDémo\tfile:///private\n', {}),
    { title: 'Titre', artist: 'Artiste', album: 'Démo' },
  );
});
test('Jeux personnalisés · une association locale ne modifie pas le catalogue commun', async () => {
  const { currentGame } = require('./media.cjs');
  const call = async () => '"demo.exe","42"';
  assert.equal(await currentGame('win32', call, [{ executable: 'DEMO.exe', title: 'Démo' }]), 'Démo');
  assert.equal(await currentGame('win32', call, [{ executable: 'folder/demo.exe', title: 'Démo' }]), '');
  assert.equal(await currentGame('win32', call), '');
});
test('Jeux · un jeu Steam hors catalogue n’expose que le titre de son manifeste actif', async () => {
  const { currentGame } = require('./media.cjs');
  const probe = async (exe, args) => {
    if (exe.endsWith('tasklist.exe')) return '"untitled.exe","42"';
    if (args.at(-1) === 'RunningAppID') return 'RunningAppID REG_DWORD 0x7b';
    if (args.at(-1) === 'SteamPath') return 'SteamPath REG_SZ C:/Games/Steam';
    throw Error('Appel inattendu');
  };
  const lookup = async (file) => {
    if (file.endsWith('libraryfolders.vdf')) return '"path"  "D:/Jeux"';
    if (file.startsWith('D:') && file.endsWith('appmanifest_123.acf'))
      return '"appid" "123"\n"name" "Étoiles"\n"installdir" "secret"';
    return '';
  };
  assert.equal(await currentGame('win32', probe, [], lookup), 'Étoiles');
  assert.equal(await currentGame('win32', probe, [], async () => '"appid" "999"\n"name" "Autre jeu"'), '');
  assert.equal(
    await currentGame('win32', probe, [], async () => '"appid" "123"\n"name" "C:/users/privé"'),
    '',
  );
});
