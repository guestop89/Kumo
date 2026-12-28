'use strict';
// Connexion et coffre des messages privés, côté appareil. Le mot de passe ne quitte pas cette page :
// keys.js en tire une preuve (envoyée) et une clé de coffre (gardée). Voir CHIFFREMENT.md.
const KumoCompte = (() => {
  const call = (action, input) => KumoStore.account(action, input);
  // Secrets de la dernière connexion, en mémoire, seulement tant qu'un ancien coffre attend sa phrase.
  let pending = null;

  // Clé privée non exportable des sessions mémorisées. Une seule entrée : le compte de cet appareil.
  const shelf = (() => {
    let opening;
    const open = () =>
      (opening ||= new Promise((ok, fail) => {
        const req = indexedDB.open('kumo-cles', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('cles');
        req.onerror = () => fail(req.error);
        req.onsuccess = () => ok(req.result);
      }));
    async function use(mode, action) {
      try {
        const db = await open();
        return await new Promise((ok, fail) => {
          const tx = db.transaction('cles', mode);
          const req = action(tx.objectStore('cles'));
          tx.oncomplete = () => ok(req.result);
          tx.onabort = tx.onerror = () => fail(tx.error);
        });
      } catch {
        return null; // Navigation privée ou stockage refusé : le mot de passe sera redemandé.
      }
    }
    return {
      get: () => use('readonly', (s) => s.get('actif')),
      set: (value) => use('readwrite', (s) => s.put(value, 'actif')),
      clear: () => use('readwrite', (s) => s.clear()),
    };
  })();
  async function keepKey() {
    const key = cryptoDM.keep();
    if (!key) return;
    if (KumoStore.remembered) return shelf.set(key);
    // Session non mémorisée : la clé ne ressert qu'à cet onglet, pour qu'une actualisation ne redemande rien.
    const tab = KumoStore.uuid();
    try {
      sessionStorage.setItem('kumo.onglet', tab);
      await shelf.set({ ...key, tab });
    } catch {
      /* Stockage refusé : le mot de passe sera redemandé après une actualisation. */
    }
  }

  // Preuve du mot de passe pour un compte déjà connecté.
  async function prove(password) {
    return KumoKeys.derive(password, await call('auth-params'));
  }
  // Ouvre le coffre, ou le crée au premier passage. Un échec laisse les MP verrouillés, jamais perdus.
  async function prepare(next, secret = pending) {
    if (!next || next.needsEmail) {
      pending = secret;
      return next;
    }
    const state = cryptoDM.status();
    if (state.insecure || !state.locked) return next;
    if (!secret?.vaultKey) return next;
    if (next.vault?.v === 1) {
      // Coffre de Kumo 0.7.4 : sa phrase se recalcule depuis le mot de passe. Sinon, la demander une fois.
      if (secret.legacy)
        try {
          const vault = await cryptoDM.rewrap(next, secret.legacy, secret.vaultKey);
          await call('vault-change', { proof: secret.proof, vault, expected: next.vault.wrapped });
          next = await KumoStore.state();
        } catch {
          next = await KumoStore.state().catch(() => next);
        }
      if (next.vault?.v === 1) {
        pending = { proof: secret.proof, vaultKey: secret.vaultKey };
        return next;
      }
    }
    try {
      const made = await cryptoDM.unlock(next, secret.vaultKey);
      if (made)
        try {
          next = await KumoStore.state(next.who, { type: 'publish-keys', vault: made });
        } catch {
          // Un autre appareil vient de créer le coffre avec le même mot de passe.
          cryptoDM.lock();
          next = await KumoStore.state();
          await cryptoDM.unlock(next, secret.vaultKey);
          next = await cryptoDM.open(next);
        }
      else next = await cryptoDM.open(next);
      pending = null;
      await keepKey();
    } catch {
      cryptoDM.lock();
      next = await KumoStore.state().catch(() => next);
    }
    return next;
  }
  async function signIn(action, { password, ...input }) {
    if (action === 'register') {
      const made = await KumoKeys.fresh(password);
      const next = await KumoStore.login('register', { ...input, auth: made.auth });
      return prepare(next, { proof: made.auth.proof, vaultKey: made.vaultKey });
    }
    let secret = await KumoKeys.derive(password, await call('prelogin', { name: input.name }));
    let next = await KumoStore.login('login', { name: input.name, remember: input.remember, proof: secret.proof });
    if (secret.scheme === 1) {
      // Compte antérieur : nouveau sel, preuve séparée du coffre. Un échec sera repris plus tard.
      const old = secret;
      secret = null;
      try {
        const made = await KumoKeys.fresh(password);
        await call('auth-upgrade', { proof: old.proof, auth: made.auth });
        secret = { proof: made.auth.proof, vaultKey: made.vaultKey };
      } catch {
        // Réponse perdue ou autre appareil plus rapide : relire les paramètres réellement enregistrés.
        const again = await prove(password).catch(() => null);
        if (again?.scheme === 2) secret = again;
      }
    }
    if (secret) secret.legacy = await cryptoDM.accountPhrase(password).catch(() => null);
    return prepare(next, secret);
  }
  function arrive(next) {
    auth.reset();
    enter(next);
    KumoAlpha.start(next);
    if (next.needsEmail) return;
    if (KumoStore.refused)
      notify(t('Trousseau du système indisponible. Kumo redemandera ton mot de passe à la prochaine ouverture.'), 7000);
    if (next.vault?.v === 1 && pending && !dialog.open) privateSettings();
  }
  // Ouverture de Kumo : session mémorisée, puis clé conservée si elle correspond au coffre.
  async function resume() {
    let next = await KumoStore.resume();
    if (!next) {
      if (!KumoStore.unreachable) await shelf.clear();
      return next;
    }
    if (next.needsEmail || !next.vault) return next;
    let saved = await shelf.get();
    if (saved?.tab)
      try {
        if (sessionStorage.getItem('kumo.onglet') !== saved.tab) saved = { stale: true };
        else delete saved.tab;
      } catch {
        saved = { stale: true };
      }
    if (cryptoDM.restore(next, saved)) return cryptoDM.open(next);
    if (saved) await shelf.clear();
    return next;
  }
  // Au démarrage de l'ordinateur, le réseau arrive parfois après Kumo.
  function retry(ready) {
    if (!KumoStore.unreachable) return;
    const timer = setInterval(async () => {
      if ($('#gate').hidden || handle.value || secret.value || dialog.open || KumoRelease.blocked()) return;
      const next = await resume();
      if (!next && KumoStore.unreachable) return;
      clearInterval(timer);
      if (next && !$('#gate').hidden) ready(next);
    }, 8000);
  }

  async function changePassword(current, password) {
    const old = await prove(current),
      made = await KumoKeys.fresh(password);
    const body = { proof: old.proof, auth: made.auth };
    if (data.vault?.v === 2) {
      try {
        body.vault = await cryptoDM.rewrap(data, old.vaultKey, made.vaultKey);
      } catch {
        throw Error('Mot de passe actuel incorrect.');
      }
      body.expected = data.vault.wrapped;
    }
    const { account } = await call('password-change', body);
    data = await KumoStore.state();
    data.account = account;
    pending = null;
    data = await prepare(data, { proof: made.auth.proof, vaultKey: made.vaultKey });
    render();
  }
  // Déverrouiller après une session non mémorisée, ou activer un coffre manquant.
  async function unlock(password) {
    const secret = await prove(password);
    if (secret.scheme === 1) {
      const made = await KumoKeys.fresh(password);
      await call('auth-upgrade', { proof: secret.proof, auth: made.auth });
      Object.assign(secret, { proof: made.auth.proof, vaultKey: made.vaultKey });
    }
    secret.legacy = await cryptoDM.accountPhrase(password).catch(() => null);
    data = await prepare(await KumoStore.state(), secret);
    if (cryptoDM.status().locked) throw Error('Ce mot de passe n’ouvre pas tes messages privés.');
    render(true);
  }
  // Ancienne phrase : une dernière saisie, puis la même clé est protégée par le mot de passe.
  async function leavePhrase(phrase, password) {
    const secret = password ? await prove(password) : pending;
    if (!secret?.vaultKey) throw Error('Saisis aussi ton mot de passe.');
    const vault = await cryptoDM.rewrap(data, phrase, secret.vaultKey);
    await call('vault-change', { proof: secret.proof, vault, expected: data.vault.wrapped });
    cryptoDM.lock();
    data = await prepare(await KumoStore.state(), secret);
    if (cryptoDM.status().locked) throw Error('Clé indisponible. Réessaie.');
    render(true);
  }
  // Nouvelles clés : les anciens messages chiffrés deviennent illisibles sur ce compte.
  async function replaceKeys(password) {
    const secret = await prove(password);
    if (!secret.vaultKey) throw Error('Reconnecte-toi puis réessaie.');
    const expected = data.vault?.wrapped;
    const maker = KumoDM.create();
    const vault = await maker.unlock({ who, vault: null }, secret.vaultKey);
    if (expected) await call('vault-change', { proof: secret.proof, vault, expected, reset: true });
    cryptoDM.lock();
    await shelf.clear();
    data = await prepare(await KumoStore.state(), secret);
    render(true);
  }
  // Clé de secours créée ici. La copie du coffre qu'elle ouvre part chiffrée au serveur.
  async function rescueKey(password) {
    const secret = await prove(password),
      made = await KumoKeys.newRescue();
    const recovery = { proof: made.proof };
    if (data.vault?.v === 2)
      try {
        recovery.vault = await cryptoDM.rewrap(data, secret.vaultKey, made.vaultKey);
      } catch {
        throw Error('Identifiant ou mot de passe incorrect.');
      }
    const { account } = await call('recovery-key', { proof: secret.proof, recovery });
    data.account = account;
    return { key: made.key, messages: !!recovery.vault };
  }
  // Rend true si les messages privés ont été restaurés, « lost » s'il faut d'abord prévenir.
  async function rescue(name, key, password, accepted) {
    const opened = await KumoKeys.rescue(key);
    const current = await call('recovery-open', { name, proof: opened.proof });
    if (current.lost && !accepted) return 'lost';
    const made = await KumoKeys.fresh(password);
    const vault =
      current.vault &&
      (await cryptoDM.rewrap({ who: current.who, vault: current.vault }, opened.vaultKey, made.vaultKey));
    await call('reset-key', { name, proof: opened.proof, auth: made.auth, ...(vault ? { vault } : {}) });
    return !!vault;
  }
  function forget() {
    pending = null;
    return shelf.clear();
  }
  const t = (text) => KumoI18n.t(text);
  return {
    arrive,
    changePassword,
    forget,
    leavePhrase,
    prepare,
    prove,
    replaceKeys,
    rescue,
    rescueKey,
    resume,
    retry,
    signIn,
    unlock,
    get waiting() {
      return !!pending;
    },
  };
})();
