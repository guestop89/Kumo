'use strict';
// Une mise à jour installée à côté (AppImage, dossier protégé) prend la place de cette version.
const newer = require('./update.cjs').overlay(__dirname);
if (newer)
  try {
    require(require('node:path').join(newer, 'main.cjs'));
    return;
  } catch (error) {
    console.error('Version ' + newer + ' ignorée :', error.message);
  }

const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const index = path.join(__dirname, 'dist', 'index.html');
const entry = pathToFileURL(index).href;

// Les fichiers joints passent par ce protocole : la page ne connaît ni le jeton ni le serveur.
const { protocol } = require('electron');
protocol.registerSchemesAsPrivileged([
  { scheme: 'kumo-fichier', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } },
]);
app.setName('Kumo');
if (process.platform === 'linux') app.setDesktopName('kumo.desktop');
if (process.platform === 'win32') app.setAppUserModelId('Kumo.Chat');

const { ipcMain } = require('electron');
const { randomUUID } = require('node:crypto');
const { networkInterfaces } = require('node:os');
const { createService } = require('./service.cjs');
const { makeServer } = require('./server.cjs');
const updates = require('./update.cjs');
const { PART } = require('./fichiers.cjs');

// Le client installé parle uniquement au serveur Kumo choisi. L'adresse vient, dans
// l'ordre, du réglage de l'utilisateur, de KUMO_SERVER ou de dist/server.json.
const { createCloudClient, normalize } = require('./cloud-client.cjs');
const { createKeeper } = require('./remember.cjs');
const cloudPages = new Set();
const siteSession = () => session.fromPartition('kumo-api');
const serverFile = () => path.join(app.getPath('userData'), 'server.json');
let cloud;
function savedServer() {
  for (const read of [
    () => JSON.parse(fs.readFileSync(serverFile(), 'utf8')).url,
    () => process.env.KUMO_SERVER,
    () => JSON.parse(fs.readFileSync(path.join(__dirname, 'dist', 'server.json'), 'utf8')).url,
  ])
    try {
      return normalize(read());
    } catch {}
  return '';
}
const connected = (id) => cloudPages.has(id) && !!cloud.profile(id);

const bureau = require('./bureau.cjs');
// Ozone sélectionne son backend avant le chargement du script principal.
// Réutiliser le même processus conserve le montage de l’AppImage.
if (bureau.forceX11(path.join(app.getPath('userData'), 'bureau.json'))) {
  const args = [...process.argv.slice(1), '--ozone-platform=x11'];
  if (typeof process.execve === 'function')
    process.execve(process.execPath, [process.execPath, ...args], { ...process.env });
  else {
    app.relaunch({ args });
    app.exit(0);
    return;
  }
}
const xwayland = process.platform === 'linux' && !!process.env.WAYLAND_DISPLAY &&
  app.commandLine.getSwitchValue('ozone-platform') === 'x11';
let small;
// Les petites fenêtres (messages, vocal par-dessus les jeux) ne comptent pas comme des fenêtres de Kumo.
const mains = () => BrowserWindow.getAllWindows().filter((w) => !small?.has(w));
// Toutes les fenêtres de Kumo reçoivent la demande ; seule celle qui est en vocal y répond.
const tell = (event) => {
  for (const w of BrowserWindow.getAllWindows())
    if (!w.isDestroyed() && w.webContents.getURL() === entry) w.webContents.send('kumo:event', event);
};
function reveal() {
  const view = mains()[0];
  if (!view) return newWindow();
  if (view.isMinimized()) view.restore();
  view.show();
  view.focus();
}
let desk;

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
  const keeper = createKeeper({
    safeStorage: require('electron').safeStorage,
    file: path.join(app.getPath('userData'), 'appareils.bin'),
  });
  cloud = createCloudClient({
    keeper,
    fetch: (...args) => siteSession().fetch(...args),
    version: require('./package.json').version,
    origin: savedServer(),
    send: (id, event) => {
      const page = require('electron').webContents.fromId(id);
      if (page && !page.isDestroyed()) page.send('kumo:event', event);
    },
  });
  const mail = require('./mail.cjs').mailer({
    safeStorage: require('electron').safeStorage,
    file: path.join(app.getPath('userData'), 'sender.bin'),
  });
  await mail.ready;
  service = createService(path.join(app.getPath('userData'), 'kumo-accounts.json'), mail);
  // Les paquets signés viennent du site de Kumo, sauf adresse imposée par KUMO_UPDATE_URL.
  const source = process.env.KUMO_UPDATE_URL;
  const gate = updates.guard(
    __dirname,
    () => (source?.startsWith('https://') ? source : 'https://kumo-entre-amis.topsiren2.chatgpt.site/updates/kumo-desktop.json'),
    undefined,
    (release) => {
      if (gate.locked()) stopSharing();
      for (const w of BrowserWindow.getAllWindows())
        if (!w.isDestroyed() && w.webContents.getURL() === entry)
          w.webContents.send('kumo:event', { type: release.mandatory ? 'upgrade' : 'update-ready', release });
    },
  );
  const firstScan = gate.inspect().catch(() => {});
  setInterval(() => gate.inspect().catch(() => {}), 60000).unref();
  const checked = (e) => e.senderFrame === e.sender.mainFrame && e.senderFrame.url === entry;
  const auth = siteSession();
  auth.setPermissionCheckHandler(() => false);
  auth.setPermissionRequestHandler((_page, _permission, done) => done(false));
  auth.on('will-download', (event) => event.preventDefault());
  ipcMain.handle('kumo:mode', (event) => {
    if (!checked(event) || gate.locked()) return;
    const source = BrowserWindow.fromWebContents(event.sender);
    const local = cloudPages.has(event.sender.id);
    newWindow(local);
    if (!connected(event.sender.id) && !service.has(event.sender.id)) source.close();
  });
  // Un clic sur une notification ramène la fenêtre qui l'a émise au premier plan.
  ipcMain.handle('kumo:focus', (event) => {
    const view = checked(event) && BrowserWindow.fromWebContents(event.sender);
    if (!view) return;
    if (view.isMinimized()) view.restore();
    view.show();
    view.focus();
  });
  ipcMain.handle('kumo:server', async (event, url) => {
    if (gate.locked() || !checked(event)) return { error: 'Fenêtre inconnue.' };
    if (url === undefined) return { url: cloud.origin() };
    try {
      const origin = await cloud.connect(url);
      fs.writeFileSync(serverFile(), JSON.stringify({ url: origin }), { mode: 0o600 });
      return { url: origin };
    } catch (e) {
      return { error: e.code ? 'Impossible d’enregistrer l’adresse.' : e.message };
    }
  });
  const media = require('./media.cjs');
  for (const [type, read] of Object.entries({
    'now-playing': (art) =>
      media.nowPlaying(process.platform, undefined, art ? require('electron').nativeImage : null),
    'current-game': (custom) => media.currentGame(process.platform, undefined, custom),
  })) {
    const polls = new Map();
    ipcMain.handle('kumo:' + type, async (event, art = false) => {
      const id = event.sender.id;
      if (!checked(event) || gate.locked() || !(cloud.profile(id)?.activity || service.canShareActivity(id)))
        return null;
      const owner = cloud.profile(id)?.who ?? service.user(id);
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
      return owner === (cloud.profile(id)?.who ?? service.user(id)) &&
        (cloud.profile(id)?.activity || service.canShareActivity(id))
        ? value
        : null;
    });
  }
  // Jeu en cours, pour le profil et pour l'affichage par-dessus les jeux. Rien ne quitte l'appareil d'ici.
  let gamePoll = { time: 0 };
  ipcMain.handle('kumo:game', async (event, titles, art) => {
    if (!checked(event) || gate.locked() || !(connected(event.sender.id) || service.has(event.sender.id))) return null;
    const custom = Array.isArray(titles) ? titles.slice(0, 12) : [],
      config = JSON.stringify(custom);
    if (gamePoll.config !== config || Date.now() - gamePoll.time > 4000) gamePoll = { time: Date.now(), config, result: media.gameInfo(process.platform, undefined, custom) };
    const info = await gamePoll.result;
    return info?.title ? { title: info.title, art: art === true ? await media.gameArt(info, require('electron').nativeImage) : '' } : null;
  });
  ipcMain.handle('kumo:smtp', async (event, operation, config) => {
    if (gate.locked() || !checked(event) || !service.isFounder(event.sender.id))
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
    if (gate.locked() && action !== 'logout')
      return { error: 'Mise à jour requise.', upgrade: gate.locked() };
    if (cloudPages.has(event.sender.id))
      return cloud.request(event.sender.id, action, input, () => !event.sender.isDestroyed());
    const sender = event.sender,
      key = sender.id;
    try {
      // Comptes de cet ordinateur : même règle qu'en ligne, le jeton reste dans ce processus.
      const saved = action === 'state' && !input?.op && !service.has(key) && keeper.get('local');
      if (input?.remember === true && !keeper.available()) input = { ...input, remember: false };
      let answer;
      try {
        answer = await service.request(
          key,
          saved ? 'resume' : action,
          saved ? { have: input?.have, device: saved } : input,
        );
      } catch (error) {
        if (saved && error.cause === 'expired') keeper.drop('local', saved);
        throw error;
      }
      if (action === 'register' || action === 'login') {
        if (answer.device) answer.remembered = keeper.set('local', answer.device);
        else keeper.drop('local');
        delete answer.device;
      }
      if (action === 'logout' && input?.keep !== true) keeper.drop('local');
      if (action === 'register' || action === 'login' || saved) {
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
  ipcMain.handle('kumo:part', async (event, file, offset, bytes) => {
    if (!checked(event) || gate.locked()) return { error: 'Fenêtre inconnue.' };
    if (!(bytes instanceof Uint8Array) || bytes.length > PART) return { error: 'Fichier trop lourd.' };
    if (cloudPages.has(event.sender.id)) return cloud.part(event.sender.id, file, offset, bytes);
    try {
      return { data: await service.filePart(event.sender.id, file, offset, [Buffer.from(bytes)]) };
    } catch (e) {
      return { error: e.code ? 'Impossible d’enregistrer les données.' : e.message };
    }
  });
  // L'adresse est signée et liée à la session. Le protocole n'ajoute aucun droit.
  const serve = (local) => async (request) => {
    const url = new URL(request.url);
    const route = url.pathname.slice(1);
    if (request.method !== 'GET' || url.host !== 'kumo' || !/^(?:fichiers|gifs)\/[\w-]+$/.test(route))
      return new Response(null, { status: 404 });
    const range = request.headers.get('range');
    try {
      const source = local
        ? service.files.response(await service.readFile(route, url.searchParams, range))
        : await cloud.read(route + url.search, range);
      const headers = new Headers({ 'Access-Control-Allow-Origin': '*' });
      for (const name of [
        'content-type',
        'content-length',
        'content-range',
        'content-disposition',
        'accept-ranges',
        'x-content-type-options',
        'content-security-policy',
      ])
        if (source.headers.has(name)) headers.set(name, source.headers.get(name));
      return new Response(source.body, { status: source.status, headers });
    } catch {
      return new Response(null, { status: 502 });
    }
  };
  session.defaultSession.protocol.handle('kumo-fichier', serve(true));
  session.fromPartition('persist:kumo-online').protocol.handle('kumo-fichier', serve(false));
  ipcMain.handle('kumo:network', async (event, action) => {
    if (gate.locked() || !checked(event) || !service.isFounder(event.sender.id))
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
  ipcMain.handle('kumo:shell', async (event, action, value) => {
    if (!checked(event)) return { error: 'Fenêtre inconnue.' };
    try {
      return await desk.handle(action, value, event.sender);
    } catch (error) {
      return { error: error.code ? 'Impossible d’enregistrer ce réglage.' : error.message };
    }
  });
  ipcMain.handle('kumo:update', async (event, apply) => {
    if (!checked(event)) return { error: 'Fenêtre inconnue.' };
    try {
      const result = await (apply === true ? gate.apply() : gate.inspect());
      if (apply === true && result.available) {
        stopSharing();
        // Le fichier d'une AppImage reste, son dossier temporaire disparaît avec elle.
        if (process.env.APPIMAGE && process.env.KUMO_RESTART_DIR)
          fs.writeFileSync(path.join(process.env.KUMO_RESTART_DIR, 'restart'), '', { flag: 'wx' });
        else app.relaunch(process.env.APPIMAGE ? { execPath: process.env.APPIMAGE, args: [] } : undefined);
        setTimeout(() => app.quit(), 150);
      }
      return result;
    } catch (error) {
      return { error: error.code ? 'Impossible d’ouvrir la publication.' : error.message };
    }
  });
  app.on('before-quit', stopSharing);
  app.on('will-quit', () => service.close());
}

function newWindow(local = false) {
  const view = new BrowserWindow({
    title: 'Kumo',
    icon: path.join(__dirname, 'kumo.png'),
    width: 1400,
    height: 900,
    ...(mains().length ? {} : desk.bounds()),
    minWidth: 375,
    minHeight: 460,
    show: false,
    backgroundColor: '#0b1533',
    webPreferences: {
      backgroundThrottling: false,
      session: local ? session.defaultSession : session.fromPartition('persist:kumo-online'),
      additionalArguments: [local ? '--kumo-local' : '--kumo-online'],
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      navigateOnDragDrop: false,
    },
  });
  desk.attach(view);
  view.once('closed', () => mains().some((w) => w !== view) || small.clear());
  const page = view.webContents;
  const sessionId = page.id;
  if (!local) cloudPages.add(sessionId);
  page.once('destroyed', () => {
    cloudPages.delete(sessionId);
    cloud.close(sessionId);
    service.logout(sessionId);
    if (sessionId === hostWindow) stopSharing();
  });
  page.setWindowOpenHandler((details) => {
    const { url } = details;
    const allowed = page.getURL() === entry && small.handler(details);
    if (allowed) return allowed;
    try {
      const link = new URL(url);
      if (['https:', 'http:'].includes(link.protocol)) {
        shell.openExternal(link.href).catch(() => {});
      }
    } catch {}
    return { action: 'deny' };
  });
  page.on('did-create-window', (child, details) => small.adopt(child, details));
  page.on('will-navigate', (event, url) => {
    if (url !== entry) event.preventDefault();
  });
  page.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !input.control || input.alt || input.isAutoRepeat) return;
    if (['+', '=', '-', '0'].includes(input.key)) {
      event.preventDefault();
      page.setZoomLevel(input.key === '0' ? 0 : Math.max(-3, Math.min(5, page.getZoomLevel() + (input.key === '-' ? -0.5 : 0.5))));
    } else if (input.key.toLowerCase() === 'n') {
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
  // Lancé avec l'ordinateur : Kumo démarre rangé près de l'horloge.
  const discreet = desk.hidden(process.argv) && mains().length === 1;
  view.once('ready-to-show', () => !discreet && view.show());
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
    const action = bureau.commandOf(argv);
    // Un partage demande un geste dans la page : la commande tapée par la personne en tient lieu.
    if (action === 'share') return void mains().filter((w) => w.webContents.getURL() === entry).forEach((w) => bureau.share(w.webContents));
    if (action) return tell({ type: 'shell', action });
    if (argv.includes('--discret')) return;
    if (argv.includes('--new-window')) return newWindow();
    reveal();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    small = require('./fenetres.cjs').create(require('electron'));
    desk = bureau.create({ electron: require('electron'), root: __dirname, send: tell, reveal, windows: mains, small, xwayland });
    desk.start();
    await installBridge();
    Menu.setApplicationMenu(null);
    for (const ses of [session.defaultSession, session.fromPartition('persist:kumo-online')]) {
      const trusted = (page) =>
        !!page &&
        !page.isDestroyed() &&
        page.getURL() === entry &&
        (service.has(page.id) || connected(page.id));
      // Le partage ne part que d'un clic dans un vocal, et Kumo l'affiche tant qu'il dure.
      ses.setDisplayMediaRequestHandler(async (request, done) => {
        const view = BrowserWindow.getAllWindows().find((w) => w.webContents.mainFrame === request.frame);
        if (
          !view ||
          !trusted(view.webContents) ||
          !request.userGesture ||
          !request.videoRequested
        )
          return done(null);
        // Un seul clic : l'écran où se trouve Kumo, ou la source choisie dans l'application.
        const selected = await desk.source(view).catch(() => null);
        done(selected && !view.isDestroyed() && trusted(view.webContents) ? { video: selected, ...(request.audioRequested && process.platform !== 'linux' ? { audio: 'loopback' } : {}) } : null);
      });
      ses.setPermissionCheckHandler(
        (page, permission, origin, details) =>
          trusted(page) &&
          (['display-capture', 'fullscreen', 'notifications'].includes(permission) || (permission === 'media' && ['audio', 'video'].includes(details.mediaType))),
      );
      ses.setPermissionRequestHandler((page, permission, done, details) => {
        // Notifications : réservées à la page de Kumo, connectée. Le réglage est dans Kumo.
        if (['display-capture', 'fullscreen', 'notifications'].includes(permission)) return done(trusted(page));
        if (
          !trusted(page) ||
          permission !== 'media' ||
          details.mediaTypes?.length !== 1 ||
          !['audio', 'video'].includes(details.mediaTypes[0])
        ) {
          return done(false);
        }
        // Micro et caméra sont accordés d'office à la page de Kumo connectée, et à elle seule. La caméra
        // ne s'ouvre que sur un clic dans un vocal. Le micro :
        // il ne s'ouvre que quand la personne entre en vocal, enregistre ou teste son micro.
        done(true);
      });
    }
    newWindow();
  });
}
