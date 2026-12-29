'use strict';
// Petites fenêtres au-dessus des autres logiciels : messages en haut à droite, et vocal par-dessus les jeux.
// Elles sont ouvertes par la page de Kumo, sans accès au système ni à Internet, et ne prennent jamais le clavier.
const names = { 'kumo-avis': { click: true }, 'kumo-jeu': { click: false } };
function create({ screen }) {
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
        focusable: false,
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
    try {
      view.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    } catch {}
  }
  // Écran où se trouve la souris : c'est là que la personne joue ou travaille.
  function place(name, on, height = 120) {
    const view = open.get(name);
    if (!view || view.isDestroyed()) return false;
    if (!on) {
      view.hide();
      return true;
    }
    const at = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const h = Math.max(60, Math.min(480, Math.round(Number(height) || 120)));
    view.setBounds(name === 'kumo-jeu' ? at.bounds : { x: at.workArea.x + at.workArea.width - 392, y: at.workArea.y + 12, width: 380, height: h });
    if (!view.isVisible()) view.showInactive();
    view.moveTop?.();
    return true;
  }
  // Sans elles, une fenêtre cachée empêcherait Kumo de se fermer.
  const clear = () => {
    for (const view of [...open.values()]) if (!view.isDestroyed()) view.destroy();
    open.clear();
  };
  return { handler, adopt, place, clear, has: (view) => mine.has(view) };
}
module.exports = { create };
