'use strict';
// Petites fenêtres au-dessus des autres logiciels : messages en haut à droite, et affichage en jeu.
// Elles sont ouvertes par la page de Kumo, sans accès au système ni à Internet.
// « kumo-jeu » se regarde : les clics la traversent et le jeu garde le clavier.
// « kumo-jeu-actif » se manipule : elle prend le clavier et libère la souris du jeu, puis les lui rend.
const names = { 'kumo-avis': { click: true }, 'kumo-jeu': { click: false, whole: true }, 'kumo-jeu-actif': { click: true, whole: true, keys: true } };
function create({ screen, app }, platform = process.platform) {
  const open = new Map();
  const mine = new WeakSet();
  const handler = ({ url, frameName }) => {
    if (url !== 'about:blank' || !Object.hasOwn(names, frameName)) return null;
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        title: 'Kumo', width: 380, height: 120, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
        resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true,
        // Hors du gestionnaire de fenêtres : reste au-dessus, même d'un jeu en plein écran sans bordure.
        focusable: !!names[frameName].keys,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
      },
    };
  };
  function adopt(view, { frameName }) {
    if (!Object.hasOwn(names, frameName)) return;
    mine.add(view);
    open.get(frameName)?.destroy?.();
    open.set(frameName, view);
    view.on('closed', () => open.get(frameName) === view && open.delete(frameName));
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    view.webContents.on('will-navigate', (e) => e.preventDefault());
    if (!names[frameName].click) view.setIgnoreMouseEvents(true);
    view.setAlwaysOnTop(true, 'screen-saver');
    // Windows et Mac : ces fenêtres n'apparaissent pas dans un partage d'écran.
    view.setContentProtection?.(true);
    try {
      view.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    } catch {}
  }
  // Sans compositeur (fréquent en jeu sous Linux), le transparent devient noir : la fenêtre est découpée
  // autour de ce qu'elle montre. Ailleurs, la transparence suffit.
  function cut(view, shape) {
    if (platform !== 'linux' || !Array.isArray(shape)) return;
    const list = shape
      .slice(0, 600)
      .filter((r) => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite))
      .map(([x, y, width, height]) => ({ x: Math.round(x), y: Math.round(y), width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) }));
    view.setShape(list.length ? list : [{ x: 0, y: 0, width: 1, height: 1 }]);
  }
  // `near` : point de l'écran où se trouve le jeu. Sinon, l'écran de la souris.
  function place(name, on, { height = 120, shape, near } = {}) {
    const view = open.get(name);
    if (!view || view.isDestroyed()) return false;
    if (!on) {
      view.hide();
      return true;
    }
    const at = screen.getDisplayNearestPoint(near && Number.isFinite(near.x) ? { x: near.x, y: near.y } : screen.getCursorScreenPoint());
    const h = Math.max(60, Math.min(480, Math.round(Number(height) || 120)));
    const box = names[name].whole ? at.bounds : { x: at.workArea.x + at.workArea.width - 392, y: at.workArea.y + 12, width: 380, height: h };
    const now = view.getBounds();
    if (['x', 'y', 'width', 'height'].some((k) => now[k] !== box[k])) view.setBounds(box);
    if (!names[name].keys) cut(view, name === 'kumo-jeu' ? shape : null);
    if (names[name].keys) {
      view.show();
      app?.focus?.({ steal: true });
      view.focus();
      view.webContents.focus();
    } else if (!view.isVisible()) view.showInactive();
    if (!view.isAlwaysOnTop()) view.setAlwaysOnTop(true, 'screen-saver');
    view.moveTop?.();
    return true;
  }
  // Sans elles, une fenêtre cachée empêcherait Kumo de se fermer.
  const clear = () => {
    for (const view of [...open.values()]) if (!view.isDestroyed()) view.destroy();
    open.clear();
  };
  return { handler, adopt, place, clear, held: () => !!open.get('kumo-jeu-actif')?.isFocused?.(), has: (view) => mine.has(view) };
}
module.exports = { create };
