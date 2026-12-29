'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { folderGame, gameArt } = require('./media.cjs');
const { presence } = require('./dist/activity-core.js');

test('Jeux hors de Steam : le nom du dossier, jamais un lanceur ni un chemin quelconque', () => {
  assert.equal(folderGame('/home/a/Games/Hollow_Knight/hk.x86_64'), 'Hollow Knight');
  assert.equal(folderGame('/home/a/Games/Heroic/Celeste/Celeste'), 'Celeste');
  assert.equal(folderGame('D:\\Epic Games\\RocketLeague\\Binaries\\Win64\\RocketLeague.exe'), 'Rocket League');
  for (const p of ['/home/a/Games/heroic', '/usr/bin/firefox', '/home/a/Documents/secret/x', 'C:\\Epic Games\\Launcher\\Portal\\x.exe', '/snap/apps/truc/bin', '', null]) assert.equal(folderGame(p), '', String(p));
});
test('Jaquette : lue dans le cache local de Steam, petite, refusée si trop lourde', async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-')), dir = path.join(home, '.local/share/Steam/appcache/librarycache/42/abc');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'library_600x900.jpg'), 'x');
  let cut;
  const image = (n) => ({ createFromPath: () => ({ getSize: () => ({ width: 600, height: 900 }), crop: (r) => ((cut = r), { resize: () => ({ toJPEG: () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(n)]) }) }) }) });
  const art = await gameArt({ appid: 42 }, image(900), home);
  assert.deepEqual(cut, { x: 0, y: 0, width: 600, height: 600 });
  assert.equal(presence({ game: 'Essai', art }).art, art);
  assert.equal(presence({ game: 'Essai', art: 'https://exemple.fr/a.jpg' }).art, undefined);
  assert.equal(await gameArt({ appid: 43 }, image(900), home), '');
  assert.equal(await gameArt({ title: 'x' }, image(900), home), '');
});
test('Petites fenêtres : deux noms connus, une page vide, jamais d’accès au système', () => {
  const small = require('./fenetres.cjs').create({ screen: {} });
  assert.equal(small.handler({ url: 'https://exemple.fr', frameName: 'kumo-avis' }), null);
  assert.equal(small.handler({ url: 'about:blank', frameName: 'autre' }), null);
  const { action, overrideBrowserWindowOptions: o } = small.handler({ url: 'about:blank', frameName: 'kumo-jeu' });
  assert(action === 'allow' && o.webPreferences.sandbox && !o.webPreferences.nodeIntegration && !o.focusable);
  // La dernière fenêtre de Kumo emporte les petites : sinon l'application resterait ouverte, invisible.
  let gone = 0;
  const view = { on() {}, setIgnoreMouseEvents() {}, setAlwaysOnTop() {}, setVisibleOnAllWorkspaces() {}, isDestroyed: () => false, destroy: () => gone++, webContents: { on() {}, setWindowOpenHandler() {} } };
  small.adopt(view, { frameName: 'kumo-jeu' });
  small.clear();
  assert.equal(gone, 1);
});
test('Steam : une réponse falsifiée ou non confirmée est refusée', async () => {
  const { verify } = require('./comptes.cjs');
  const home = 'http://127.0.0.1:5000/abc', id = '76561198000000000';
  const good = { 'openid.mode': 'id_res', 'openid.op_endpoint': 'https://steamcommunity.com/openid/login', 'openid.claimed_id': 'https://steamcommunity.com/openid/id/' + id, 'openid.identity': 'https://steamcommunity.com/openid/id/' + id, 'openid.return_to': home, 'openid.signed': 'signed,op_endpoint,claimed_id,identity,return_to,response_nonce' };
  const call = (valid) => async (url) => ({ text: async () => (/xml/.test(url) ? '<profile><steamID><![CDATA[Azu <b>]]></steamID></profile>' : 'ns:x\nis_valid:' + valid + '\n') });
  assert.deepEqual(await verify(new URLSearchParams(good), home, call(true)), { id, name: 'Azu b' });
  await assert.rejects(verify(new URLSearchParams(good), home, call(false)));
  for (const change of [{ 'openid.claimed_id': 'https://mechant.fr/openid/id/' + id }, { 'openid.return_to': 'http://127.0.0.1:1/' }, { 'openid.mode': 'cancel' }, { 'openid.signed': 'claimed_id' }, { 'openid.op_endpoint': 'https://mechant.fr' }])
    await assert.rejects(verify(new URLSearchParams({ ...good, ...change }), home, call(true)));
});
test('Wayland : la couche X11 seulement si elle existe et si le réglage est allumé', () => {
  const { forceX11 } = require('./bureau.cjs');
  const env = { WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' };
  assert.equal(forceX11('/absent', env, [], 'linux'), true);
  assert.equal(forceX11('/absent', { WAYLAND_DISPLAY: 'w' }, [], 'linux'), false);
  assert.equal(forceX11('/absent', env, ['--ozone-platform=wayland'], 'linux'), false);
  assert.equal(forceX11('/absent', env, [], 'win32'), false);
});

test('Le paquet signé emporte chaque fichier que le bureau demande', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const listed = new Set([...fs.readFileSync(path.join(__dirname, 'update.cjs'), 'utf8').matchAll(/^    '([\w-]+\.cjs)',$/gm)].map((m) => m[1]));
  const seen = new Set();
  const follow = (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    assert(listed.has(name), name + ' manque dans la liste de update.cjs');
    for (const m of fs.readFileSync(path.join(__dirname, name), 'utf8').matchAll(/require\('\.\/([\w-]+\.cjs)'\)/g)) follow(m[1]);
  };
  follow('main.cjs');
});
