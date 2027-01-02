'use strict';
// Kumo comme une vraie application : icône près de l'horloge, fermeture en arrière-plan, lancement
// au démarrage, raccourcis qui marchent hors de Kumo et choix de l'écran à partager.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const words = {
  fr: ['Ouvrir Kumo', 'Couper le micro', 'Activer le micro', 'Couper le son', 'Activer le son', 'Quitter le vocal', 'Quitter Kumo', 'en vocal', 'Kumo reste ouvert ici', 'Clique sur l’icône pour revenir. « Quitter Kumo » le ferme vraiment.'],
  en: ['Open Kumo', 'Mute', 'Unmute', 'Deafen', 'Undeafen', 'Leave voice', 'Quit Kumo', 'in voice', 'Kumo is still running here', 'Click the icon to come back. “Quit Kumo” really closes it.'],
  es: ['Abrir Kumo', 'Silenciar micro', 'Activar micro', 'Silenciar sonido', 'Activar sonido', 'Salir del canal de voz', 'Salir de Kumo', 'en voz', 'Kumo sigue abierto aquí', 'Haz clic en el icono para volver. «Salir de Kumo» lo cierra de verdad.'],
  ru: ['Открыть Kumo', 'Выключить микрофон', 'Включить микрофон', 'Выключить звук', 'Включить звук', 'Выйти из голосового', 'Закрыть Kumo', 'в голосовом', 'Kumo продолжает работать', 'Нажми на значок, чтобы вернуться. «Закрыть Kumo» завершит работу.'],
  zh: ['打开 Kumo', '关闭麦克风', '开启麦克风', '关闭声音', '开启声音', '退出语音', '退出 Kumo', '语音中', 'Kumo 仍在运行', '点击图标即可返回。选择“退出 Kumo”才会真正关闭。'],
  ja: ['Kumo を開く', 'マイクをオフ', 'マイクをオン', '音声をオフ', '音声をオン', '通話から退出', 'Kumo を終了', '通話中', 'Kumo は起動したままです', 'アイコンをクリックすると戻ります。「Kumo を終了」で完全に閉じます。'],
};
// « Ctrl+Shift+M » de l'interface vers la notation d'Electron. Une touche inconnue est refusée.
function accelerator(combo) {
  if (typeof combo !== 'string' || combo.length > 40) return '';
  const parts = combo.split(/\+(?=.)/);
  const key = parts.pop();
  if (!parts.every((p) => ['Ctrl', 'Alt', 'Shift'].includes(p))) return '';
  const names = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Space: 'Space', '+': 'Plus' };
  const known = names[key] || (/^(?:[A-Z0-9]|F\d{1,2}|[,.;/\\\-=[\]'`]|Home|End|PageUp|PageDown|Insert|Delete)$/.test(key) ? key : '');
  if (!known || (!parts.length && !/^F\d/.test(known))) return '';
  return [...parts.map((p) => (p === 'Ctrl' ? 'CommandOrControl' : p)), known].join('+');
}
// Demandes venues de la ligne de commande : « kumo --micro » se lie à une touche du bureau.
const commands = { '--micro': 'mic', '--son': 'sound', '--raccrocher': 'leave', '--partager': 'share', '--overlay': 'overlay' };
const commandOf = (argv) => commands[(argv || []).find((a) => Object.hasOwn(commands, a))] || '';
const desktopEntry = (command) =>
  `[Desktop Entry]\nType=Application\nName=Kumo\nExec=${command} --discret\nIcon=kumo\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : '"' + s.replace(/(["\\$`])/g, '\\$1') + '"');

function create({ electron, root, send, reveal, windows, small, xwayland = false }) {
  const { app, Tray, Menu, nativeImage, globalShortcut, screen, desktopCapturer, Notification } = electron;
  const wayland = process.platform === 'linux' && (process.env.XDG_SESSION_TYPE === 'wayland' || !!process.env.WAYLAND_DISPLAY);
  const file = path.join(app.getPath('userData'), 'bureau.json');
  const settings = { background: true, startup: false, explained: false, dehors: true, bounds: null };
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const k of ['background', 'startup', 'explained', 'dehors']) if (typeof saved[k] === 'boolean') settings[k] = saved[k];
    const b = saved.bounds;
    if (b && [b.x, b.y, b.width, b.height].every(Number.isInteger)) settings.bounds = b;
  } catch {}
  const save = () => {
    try {
      fs.writeFileSync(file, JSON.stringify(settings), { mode: 0o600 });
    } catch {}
  };
  // Commande qui relance cette application : AppImage, programme installé ou Electron de développement.
  const launcher = () => {
    if (process.env.APPIMAGE) return quote(process.env.APPIMAGE);
    const wrapper = process.env.KUMO_COMMAND;
    if (wrapper && path.isAbsolute(wrapper) && fs.existsSync(wrapper)) return quote(wrapper);
    return app.isPackaged ? quote(process.execPath) : quote(process.execPath) + ' ' + quote(root);
  };

  let tray,
    quitting = false,
    status = { voice: false, muted: false, deaf: false, unread: 0, locale: 'fr' },
    keys = { enabled: false, mic: '', sound: '', leave: '' },
    failed = [],
    share = { mode: 'screen', id: '' },
    overlay = { on: false, key: '' };
  const front = require('./devant.cjs').create({
    screen,
    folderGame: require('./media.cjs').folderGame,
    changed: (now) => send({ type: 'shell', action: 'devant', now }),
  });
  const sound = require('./son.cjs').create({ mine: () => app.getAppMetrics().map((m) => m.pid) });
  const say = (i) => (words[status.locale] || words.fr)[i];

  function menu() {
    if (!tray) return;
    const item = (label, action) => ({ label, click: () => send({ type: 'shell', action }) });
    tray.setToolTip('Kumo' + (status.voice ? ' · ' + say(7) : '') + (status.unread ? ' · ' + status.unread : ''));
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: say(0), click: reveal },
        { type: 'separator' },
        item(say(status.muted ? 2 : 1), 'mic'),
        item(say(status.deaf ? 4 : 3), 'sound'),
        ...(status.voice ? [item(say(5), 'leave')] : []),
        { type: 'separator' },
        { label: say(6), click: quit },
      ]),
    );
  }
  function start() {
    try {
      const picture = nativeImage.createFromPath(path.join(root, 'kumo.png'));
      tray = new Tray(picture.resize({ width: process.platform === 'win32' ? 16 : 22, height: process.platform === 'win32' ? 16 : 22 }));
      tray.on('click', reveal);
      menu();
    } catch {
      tray = null; // Bureau sans zone d'icônes : relancer Kumo ramène la fenêtre.
    }
  }
  function quit() {
    quitting = true;
    app.quit();
  }

  function bind() {
    globalShortcut.unregisterAll();
    failed = [];
    // L'affichage en jeu a sa touche dès qu'un jeu ou un vocal est en cours.
    if (overlay.on && overlay.key) take('overlay', overlay.key);
    if (!keys.enabled) return;
    // Hors Wayland, les touches ne sont prises que pendant un vocal : elles restent libres pour les autres logiciels.
    if ((!wayland || xwayland) && !status.voice) return;
    for (const action of ['mic', 'sound', 'leave']) {
      if (keys[action]) take(action, keys[action]);
    }
  }
  function take(action, key) {
    const combo = accelerator(key);
    let ok = false;
    try {
      ok = !!combo && globalShortcut.register(combo, () => send({ type: 'shell', action }));
    } catch {}
    if (!ok) failed.push(action);
  }

  function startup(on) {
    if (process.platform === 'linux') {
      const place = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'kumo.desktop');
      if (on) {
        fs.mkdirSync(path.dirname(place), { recursive: true });
        fs.writeFileSync(place, desktopEntry(launcher()));
      } else fs.rmSync(place, { force: true });
    } else app.setLoginItemSettings({ openAtLogin: on, args: ['--discret'] });
  }

  // Une seule fenêtre : la fermer la range. Les autres se ferment normalement.
  function attach(view) {
    view.on('close', (event) => {
      if (!view.isMinimized() && !view.isMaximized() && !view.isFullScreen()) {
        settings.bounds = view.getBounds();
        save();
      }
      if (quitting || !settings.background || windows().filter((w) => w !== view && !w.isDestroyed()).length) return;
      event.preventDefault();
      view.hide();
      if (!settings.explained) {
        settings.explained = true;
        save();
        try {
          new Notification({ title: say(8), body: say(9), icon: path.join(root, 'kumo.png') }).show();
        } catch {}
      }
    });
  }
  function bounds() {
    const b = settings.bounds;
    if (!b || b.width < 375 || b.height < 460) return {};
    // Un écran débranché ne doit pas emporter la fenêtre avec lui.
    const seen = screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 80 && b.x < a.x + a.width - 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80);
    return seen ? b : { width: b.width, height: b.height };
  }

  // Écran partagé : celui où se trouve Kumo, sauf si la personne a choisi une source précise.
  async function source(view) {
    const wanted = share;
    share = { mode: 'screen', id: '' };
    const list = await desktopCapturer.getSources({
      types: wanted.mode === 'pick' && wayland ? ['screen', 'window'] : wanted.id.startsWith('window:') ? ['window'] : ['screen'],
      thumbnailSize: { width: 0, height: 0 },
    });
    // Sous Wayland, le bureau a déjà posé la question : il ne renvoie que la source acceptée.
    if (wayland) return list[0] || null;
    if (wanted.id) return list.find((s) => s.id === wanted.id) || null;
    const here = screen.getDisplayMatching(view.getBounds()).id;
    return list.find((s) => s.display_id === String(here)) || list[0] || null;
  }
  async function sources() {
    if (wayland) return { system: true, list: [] };
    const list = await desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false });
    return {
      system: false,
      list: list.slice(0, 40).map((s) => ({ id: s.id, name: s.name.slice(0, 100), screen: s.id.startsWith('screen:'), image: s.thumbnail.isEmpty() ? '' : s.thumbnail.toDataURL() })),
    };
  }

  const state = () => ({
    background: settings.background,
    startup: settings.startup,
    tray: !!tray,
    wayland,
    failed,
    dehors: settings.dehors,
    command: launcher(),
  });
  async function handle(action, value, page) {
    if (action === 'state') return state();
    if (action === 'set' && value && typeof value.on === 'boolean' && ['background', 'startup', 'dehors'].includes(value.key)) {
      if (value.key === 'startup') startup(value.on);
      settings[value.key] = value.on;
      save();
      return state();
    }
    if (action === 'keys' && value) {
      keys = { enabled: value.enabled === true, mic: String(value.mic || ''), sound: String(value.sound || ''), leave: String(value.leave || '') };
      bind();
      return state();
    }
    if (action === 'status' && value) {
      const before = status.voice;
      status = {
        voice: value.voice === true,
        muted: value.muted === true,
        deaf: value.deaf === true,
        unread: Math.max(0, Math.min(999, Number(value.unread) || 0)),
        locale: Object.hasOwn(words, value.locale) ? value.locale : 'fr',
      };
      if (before !== status.voice && (!wayland || xwayland)) bind();
      menu();
      try {
        app.setBadgeCount(status.unread);
      } catch {}
      return state();
    }
    // Bouton de l'affichage en jeu : le clic a eu lieu dans l'autre fenêtre, qui doit être devant.
    if (action === 'partager') {
      if (small?.held()) await shareFrom(page);
      return {};
    }
    if (action === 'son') return sound.set(value?.on === true);
    if (action === 'sources') return sources();
    if (action === 'petite' && value)
      return { shown: !!small?.place({ jeu: 'kumo-jeu', actif: 'kumo-jeu-actif' }[value.name] || 'kumo-avis', value.on === true, { height: value.height, shape: value.shape, near: front.now?.game ? front.now : null }) };
    if (action === 'overlay' && value) {
      const next = { on: value.on === true, key: String(value.key || '').slice(0, 40) };
      if (next.on !== overlay.on || next.key !== overlay.key) {
        overlay = next;
        bind();
      }
      front.watch(next.on);
      return { ...state(), now: front.now };
    }
    if (action === 'montrer') {
      reveal();
      return {};
    }
    if (action === 'steam') return require('./comptes.cjs').steam((url) => electron.shell.openExternal(url));
    if (action === 'share' && value) {
      share = { mode: value.mode === 'pick' ? 'pick' : 'screen', id: typeof value.id === 'string' && /^(?:screen|window):[\w:-]{1,60}$/.test(value.id) ? value.id : '' };
      return {};
    }
    throw Error('Action indisponible.');
  }
  app.on('before-quit', () => (quitting = true));
  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    front.watch(false);
    sound.set(false);
  });
  return { start, attach, bounds, source, handle, quit, hidden: (argv) => argv.includes('--discret') && settings.background && !!tray };
}
const shareFrom = (page) => page.executeJavaScript('typeof Voice !== "undefined" && Voice.room && void KumoBureau.toggleShare(false)', true).catch(() => {});
// Sous Wayland, seule la couche X11 laisse une fenêtre se placer elle-même au-dessus des jeux.
function forceX11(file, env = process.env, argv = process.argv, platform = process.platform) {
  if (platform !== 'linux' || !env.WAYLAND_DISPLAY || !env.DISPLAY || argv.some((a) => a.startsWith('--ozone-platform'))) return false;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')).dehors !== false;
  } catch {
    return true;
  }
}
module.exports = { create, share: shareFrom, forceX11, accelerator, commandOf, desktopEntry, words, quote };
