'use strict';
// « Rester connecté » dans l'application de bureau. Les jetons sont chiffrés par le trousseau du
// système (safeStorage d'Electron). Sans trousseau réel, rien n'est écrit : pas de repli en clair.
const fs = require('node:fs');
function createKeeper({ safeStorage, file, platform = process.platform }) {
  let tokens = {};
  function secure() {
    try {
      if (!safeStorage?.isEncryptionAvailable()) return false;
      // Sous Linux sans trousseau, Chromium « chiffre » avec une clé publique connue.
      return (
        platform !== 'linux' ||
        ['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6'].includes(safeStorage.getSelectedStorageBackend())
      );
    } catch {
      return false;
    }
  }
  try {
    if (secure()) {
      const saved = JSON.parse(safeStorage.decryptString(fs.readFileSync(file)));
      for (const [place, token] of Object.entries(saved)) if (typeof token === 'string') tokens[place] = token;
    }
  } catch {
    /* Trousseau verrouillé, changé ou fichier absent : une connexion sera demandée. */
  }
  function store(next) {
    if (!Object.keys(next).length) fs.rmSync(file, { force: true });
    else {
      fs.writeFileSync(file + '.tmp', safeStorage.encryptString(JSON.stringify(next)), { mode: 0o600 });
      fs.renameSync(file + '.tmp', file);
    }
    tokens = next;
  }
  return {
    available: secure,
    get: (place) => (Object.hasOwn(tokens, place) ? tokens[place] : ''),
    set(place, token) {
      if (!secure()) return false;
      try {
        store({ ...tokens, [place]: token });
        return true;
      } catch {
        return false;
      }
    },
    // « expected » évite d'effacer le jeton plus récent d'une autre fenêtre.
    drop(place, expected) {
      if (!Object.hasOwn(tokens, place) || (expected && tokens[place] !== expected)) return;
      const { [place]: _, ...rest } = tokens;
      tokens = rest;
      try {
        store(rest);
      } catch {}
    },
  };
}
module.exports = { createKeeper };
