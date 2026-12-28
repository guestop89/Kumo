'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { create, accelerator, commandOf, quote, words } = require('./bureau.cjs');

function world(env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-bureau-'));
  const saved = {};
  for (const [k, v] of Object.entries({ XDG_SESSION_TYPE: 'x11', WAYLAND_DISPLAY: '', XDG_CONFIG_HOME: dir, APPIMAGE: '/tmp/Kumo 1.AppImage', ...env })) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  const keys = new Map(),
    sent = [],
    on = {};
  const electron = {
    app: { getPath: () => dir, isPackaged: true, on: (e, f) => ((on[e] ||= []).push(f)), quit: () => on['before-quit'].forEach((f) => f()), setBadgeCount() {}, setLoginItemSettings() {} },
    Tray: class { setToolTip(t) { this.tip = t; } setContextMenu(m) { this.menu = m; } on() {} },
    Menu: { buildFromTemplate: (t) => t },
    nativeImage: { createFromPath: () => ({ resize: () => ({}) }) },
    globalShortcut: { register: (k, f) => (k === 'CommandOrControl+Shift+D' ? false : !!keys.set(k, f)), unregisterAll: () => keys.clear() },
    screen: { getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }], getDisplayMatching: () => ({ id: 7 }) },
    desktopCapturer: { getSources: async ({ types }) => [{ id: 'screen:1:0', display_id: '3' }, { id: 'screen:2:0', display_id: '7' }, { id: 'window:9:0', display_id: '' }].filter((s) => types.some((t) => s.id.startsWith(t))) },
    Notification: class { show() {} },
  };
  const views = [];
  const desk = create({ electron, root: dir, send: (e) => sent.push(e.action), reveal() {}, windows: () => views });
  desk.start();
  const restore = () => { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  return { dir, desk, keys, sent, views, restore };
}
test('Raccourcis : conversion vérifiée, touches libres hors vocal, conflit signalé', async () => {
  assert.equal(accelerator('Ctrl+Shift+M'), 'CommandOrControl+Shift+M');
  assert.equal(accelerator('Alt+ArrowUp'), 'Alt+Up');
  assert.equal(accelerator('F9'), 'F9');
  for (const bad of ['M', 'Ctrl+', 'Super+M', 'Ctrl+Evil()', '', null]) assert.equal(accelerator(bad), '');
  const w = world();
  await w.desk.handle('keys', { enabled: true, mic: 'Ctrl+Shift+M', sound: 'Ctrl+Shift+D' });
  assert.equal(w.keys.size, 0);
  await w.desk.handle('status', { voice: true });
  w.keys.get('CommandOrControl+Shift+M')();
  assert.deepEqual(w.sent, ['mic']);
  assert.deepEqual((await w.desk.handle('state')).failed, ['sound']);
  await w.desk.handle('status', { voice: false });
  assert.equal(w.keys.size, 0);
  w.restore();
});
test('Arrière-plan : fermer range la dernière fenêtre, « Quitter » ferme vraiment', async () => {
  const w = world();
  let close, hidden = 0, stopped = 0;
  const view = { on: (_, f) => (close = f), isMinimized: () => false, isMaximized: () => false, isFullScreen: () => false, isDestroyed: () => false, getBounds: () => ({ x: 9000, y: 0, width: 900, height: 700 }), hide: () => hidden++ };
  w.views.push(view);
  w.desk.attach(view);
  const event = { preventDefault: () => stopped++ };
  close(event);
  assert.deepEqual([hidden, stopped], [1, 1]);
  assert.deepEqual(world({ XDG_CONFIG_HOME: w.dir }).desk.bounds(), {});
  await w.desk.handle('set', { key: 'background', on: false });
  close(event);
  assert.equal(hidden, 1);
  await w.desk.handle('set', { key: 'background', on: true });
  w.desk.quit();
  close(event);
  assert.equal(hidden, 1);
  w.restore();
});
test('Démarrage, commandes et source partagée', async () => {
  assert.equal(commandOf(['kumo', '--micro']), 'mic');
  assert.equal(commandOf(['kumo', '--constructor']), '');
  assert.equal(quote('/a b/$x'), '"/a b/\\$x"');
  const w = world();
  await w.desk.handle('set', { key: 'startup', on: true });
  const file = path.join(w.dir, 'autostart', 'kumo.desktop');
  assert.match(fs.readFileSync(file, 'utf8'), /Exec="\/tmp\/Kumo 1\.AppImage" --discret/);
  await w.desk.handle('set', { key: 'startup', on: false });
  assert(!fs.existsSync(file));
  const view = { getBounds: () => ({}) };
  assert.equal((await w.desk.source(view)).id, 'screen:2:0');
  await w.desk.handle('share', { mode: 'pick', id: 'window:9:0' });
  assert.equal((await w.desk.source(view)).id, 'window:9:0');
  // Le choix ne vaut que pour un partage.
  assert.equal((await w.desk.source(view)).id, 'screen:2:0');
  await assert.rejects(w.desk.handle('rm', {}));
  for (const list of Object.values(words)) assert.equal(list.length, words.fr.length);
  w.restore();
});
