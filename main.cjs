'use strict';

const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const index = path.join(__dirname, 'dist', 'index.html');
const entry = pathToFileURL(index).href;

app.setName('Kumo');
if (process.platform === 'linux') app.setDesktopName('kumo.desktop');
if (process.platform === 'win32') app.setAppUserModelId('Kumo.Chat');

const { ipcMain } = require('electron');
const { randomUUID } = require('node:crypto');
const { networkInterfaces } = require('node:os');
const { createService } = require('./service.cjs');
const { makeServer } = require('./server.cjs');
const updates = require('./update.cjs');

let service,
  network,
  url = '',
  hostWindow;
function privateAddress() {
  const available = Object.entries(networkInterfaces()).flatMap(([name, entries]) =>
    entries
      .filter(
        (a) =>
          a.family === 'IPv4' &&
          !a.internal &&
          /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a.address),
      )
      .map((a) => ({ name, ip: a.address })),
  );
  return available.find((a) => /^(en|wl|eth)/.test(a.name))?.ip || available[0]?.ip;
}
function stopSharing() {
  if (!network) return;
  network.close();
  network.closeAllConnections();
  network = null;
  url = '';
  hostWindow = null;
}
async function installBridge() {
  const mail = require('./mail.cjs').mailer({
    safeStorage: require('electron').safeStorage,
    file: path.join(app.getPath('userData'), 'sender.bin'),
  });
  await mail.ready;
  service = createService(path.join(app.getPath('userData'), 'kumo-accounts.json'), mail);
  const source = process.env.KUMO_UPDATE_URL;
  const gate = updates.guard(
    __dirname,
    source?.startsWith('https://') ? source : undefined,
    undefined,
    (release) => {
      stopSharing();
      for (const w of BrowserWindow.getAllWindows())
        if (!w.isDestroyed()) w.webContents.send('kumo:event', { type: 'upgrade', release });
    },
  );
  const firstScan = gate.inspect().catch(() => {});
  setInterval(() => gate.inspect().catch(() => {}), 60000).unref();
  const checked = (e) => e.senderFrame === e.sender.mainFrame && e.senderFrame.url === entry;
  const media = require('./media.cjs');
  for (const [type, read] of Object.entries({
    'now-playing': (art) =>
      media.nowPlaying(process.platform, undefined, art ? require('electron').nativeImage : null),
    'current-game': (custom) => media.currentGame(process.platform, undefined, custom),
  })) {
    const polls = new Map();
    ipcMain.handle('kumo:' + type, async (event, art = false) => {
      const id = event.sender.id;
      if (!checked(event) || gate.required() || !service.canShareActivity(id)) return null;
      const owner = service.user(id);
      const covers = type === 'now-playing' && art === true;
      const custom = type === 'current-game' && Array.isArray(art) ? art.slice(0, 12) : null;
      const config = JSON.stringify(custom);
      const current = polls.get(covers);
      if (
        !current ||
        current.owner !== owner ||
        current.config !== config ||
        Date.now() - current.time > 4000
      )
        polls.set(covers, { owner, config, time: Date.now(), result: read(custom || covers) });
      const value = await polls.get(covers).result;
      return owner === service.user(id) && service.canShareActivity(id) ? value : null;
    });
  }
  ipcMain.handle('kumo:smtp', async (event, operation, config) => {
    if (gate.required() || !checked(event) || !service.isFounder(event.sender.id))
      return { error: 'Réservé au fondateur.' };
    try {
      return await mail.configure(operation, config);
    } catch (e) {
      return { error: e.code ? 'Configuration indisponible.' : e.message };
    }
  });
  ipcMain.handle('kumo:request', async (event, action, input) => {
    if (!checked(event)) return { error: 'Fenêtre inconnue.' };
    await firstScan;
    if (gate.required() && action !== 'logout')
      return { error: 'Mise à jour requise.', upgrade: gate.required() };
    const sender = event.sender,
      key = sender.id;
    try {
      const answer = await service.request(key, action, input);
      if (action === 'register' || action === 'login') {
        if (sender.isDestroyed()) {
          service.logout(key);
          return {};
        }
        service.subscribe(key, (msg) => {
          if (msg.type === 'signed-out' && hostWindow === key) stopSharing();
          if (!sender.isDestroyed()) sender.send('kumo:event', msg);
        });
      }
      if (action === 'logout' && hostWindow === key) stopSharing();
      return answer;
    } catch (e) {
      return { error: e.code ? 'Impossible d’enregistrer les données.' : e.message };
    }
  });
  ipcMain.handle('kumo:network', async (event, action) => {
    if (gate.required() || !checked(event) || !service.isFounder(event.sender.id))
      return { error: 'Seul le fondateur peut activer le partage.' };
    if (action === 'stop') stopSharing();
    if (action === 'start' && !network) {
      const host = privateAddress(),
        invite = randomUUID();
      if (!host) return { error: 'Connecte cet ordinateur à ton réseau local.' };
      let srv;
      try {
        srv = makeServer(service, host, invite);
        network = srv;
        hostWindow = event.sender.id;
        await new Promise((ok, fail) => {
          srv.once('error', fail);
          srv.listen(0, host, ok);
        });
        if (network !== srv) {
          srv.close();
          return { url: '' };
        }
        url = 'https://' + host + ':' + srv.address().port + '/' + invite + '/';
        const timer = setTimeout(() => {
          if (network === srv) stopSharing();
        }, 24 * 3600000);
        timer.unref();
        srv.on('close', () => clearTimeout(timer));
      } catch (error) {
        if (srv && network === srv) stopSharing();
        return { error: error.cause === 'tls' ? error.message : 'Le partage HTTPS n’a pas pu démarrer.' };
      }
    }
    return { url, fingerprint: network?.fingerprint };
  });
  ipcMain.handle('kumo:update', async (event, apply) => {
    if (!checked(event)) return { error: 'Fenêtre inconnue.' };
    try {
      const result = await (apply === true ? gate.apply() : gate.inspect());
      if (apply === true && result.available) {
        stopSharing();
        app.relaunch();
        setTimeout(() => app.quit(), 150);
      }
      return result;
    } catch (error) {
      return { error: error.code ? 'Impossible d’ouvrir la publication.' : error.message };
    }
  });
  app.on('before-quit', stopSharing);
}

function newWindow() {
  const view = new BrowserWindow({
    title: 'Kumo',
    icon: path.join(__dirname, 'kumo.png'),
    width: 1400,
    height: 900,
    minWidth: 375,
    minHeight: 460,
    show: false,
    backgroundColor: '#0b1533',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      navigateOnDragDrop: false,
    },
  });
  const page = view.webContents;
  const sessionId = page.id;
  page.once('destroyed', () => {
    service.logout(sessionId);
    if (sessionId === hostWindow) stopSharing();
  });
  page.setWindowOpenHandler(({ url }) => {
    try {
      const link = new URL(url);
      if (['https:', 'http:'].includes(link.protocol)) {
        shell.openExternal(link.href).catch(() => {});
      }
    } catch {}
    return { action: 'deny' };
  });
  page.on('will-navigate', (event, url) => {
    if (url !== entry) event.preventDefault();
  });
  page.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !input.control || input.alt || input.isAutoRepeat) return;
    if (input.key.toLowerCase() === 'n') {
      event.preventDefault();
      newWindow();
    } else if (input.key.toLowerCase() === 'w') {
      event.preventDefault();
      view.close();
    } else if (input.key.toLowerCase() === 'q') {
      event.preventDefault();
      app.quit();
    }
  });
  view.once('ready-to-show', () => view.show());
  view.loadFile(index).catch((err) => {
    dialog.showErrorBox('Kumo', 'Impossible de charger la conversation.\n' + err.message);
    view.close();
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (!service) return;
    const view = BrowserWindow.getAllWindows()[0];
    if (!view || argv.includes('--new-window')) return newWindow();
    if (view.isMinimized()) view.restore();
    view.show();
    view.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    await installBridge();
    Menu.setApplicationMenu(null);
    const ses = session.defaultSession;
    const trusted = (page) =>
      !!page && !page.isDestroyed() && page.getURL() === entry && service.has(page.id);
    // Une source explicite par partage. Ne jamais sélectionner le premier écran automatiquement.
    ses.setDisplayMediaRequestHandler(async (request, done) => {
      const view = BrowserWindow.getAllWindows().find((w) => w.webContents.mainFrame === request.frame);
      if (
        !view ||
        !trusted(view.webContents) ||
        !request.userGesture ||
        !request.videoRequested ||
        request.audioRequested
      )
        return done(null);
      let selected = null;
      try {
        const sources = await require('electron').desktopCapturer.getSources({
          types: ['window', 'screen'],
          thumbnailSize: { width: 0, height: 0 },
        });
        let page = 0;
        while (sources.length && !view.isDestroyed() && trusted(view.webContents)) {
          const batch = sources.slice(page, page + 6);
          const { response } = await dialog.showMessageBox(view, {
            title: 'Kumo · Partage d’écran',
            message: 'Que veux-tu diffuser aux participants du salon ?',
            detail: batch
              .map((s, i) => i + 1 + '  ·  ' + s.name.replace(/[\r\n]+/g, ' ').slice(0, 100))
              .join('\n'),
            buttons: [
              'Annuler',
              ...batch.map((_, i) => String(i + 1)),
              ...(sources.length > 6 ? ['Suite'] : []),
            ],
            defaultId: 0,
            cancelId: 0,
            noLink: true,
          });
          if (response <= 0) break;
          if (response <= batch.length) {
            selected = batch[response - 1];
            break;
          }
          page = page + 6 >= sources.length ? 0 : page + 6;
        }
      } catch {}
      done(selected && !view.isDestroyed() && trusted(view.webContents) ? { video: selected } : null);
    });
    ses.setPermissionCheckHandler(
      (page, permission, origin, details) =>
        trusted(page) &&
        (permission === 'display-capture' || (permission === 'media' && details.mediaType === 'audio')),
    );
    ses.setPermissionRequestHandler(async (page, permission, done, details) => {
      if (permission === 'display-capture') return done(trusted(page));
      if (
        !trusted(page) ||
        permission !== 'media' ||
        details.mediaTypes?.length !== 1 ||
        details.mediaTypes[0] !== 'audio'
      ) {
        return done(false);
      }
      const { response } = await dialog.showMessageBox(BrowserWindow.fromWebContents(page), {
        type: 'question',
        buttons: ['Autoriser', 'Annuler'],
        cancelId: 1,
        title: 'Kumo',
        message: 'Autoriser Kumo à utiliser le micro pour cet appel ?',
      });
      done(response === 0);
    });
    newWindow();
  });
}
