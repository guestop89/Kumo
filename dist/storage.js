'use strict';
const cryptoDM = KumoDM.create();
const KumoStore = (() => {
  const desktop = window.kumoDesktop;
  // Serveur public, par opposition au partage local et au compte sur cet ordinateur.
  const online = !!desktop?.online || document.documentElement.hasAttribute('data-public');
  const shared = document.documentElement.hasAttribute('data-shared');
  const uuid = () =>
    crypto.randomUUID?.() ||
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const b = crypto.getRandomValues(new Uint8Array(1))[0];
      return (c === 'x' ? b % 16 : 8 + (b % 4)).toString(16);
    });
  let id = uuid(),
    bus,
    token = '',
    stream,
    db,
    who = null;
  const listeners = new Set();
  const views = KumoDelta.receiver();
  const receive = (event) => {
    if (event && event.from !== id) for (const fn of listeners) fn(event);
  };
  desktop?.onEvent(receive);
  // « Rester connecté ». Sur le Web, jeton de l'appareil. Au bureau, simple témoin : le vrai jeton
  // reste dans le processus principal, protégé par le trousseau du système.
  const DEVICE = 'kumo.device';
  let refused = false,
    unreachable = false;
  const device = (value) => {
    try {
      if (value === undefined) return localStorage.getItem(DEVICE) || '';
      if (value) localStorage.setItem(DEVICE, value);
      else localStorage.removeItem(DEVICE);
    } catch {}
    return '';
  };

  // L'aperçu autonome a son propre stockage local. Les clients connectés utilisent le serveur.
  function open() {
    return new Promise((ok, fail) => {
      const req = indexedDB.open('kumo-v2', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kumo');
      req.onerror = () => fail(Error('Stockage local indisponible.'));
      req.onsuccess = () => ok(req.result);
    });
  }
  async function local(action, input) {
    if (action === 'mail-status') return { enabled: false };
    db ||= await open();
    const run = async () => {
      const store = (mode) => db.transaction('kumo', mode).objectStore('kumo');
      const state = await new Promise((ok, fail) => {
        const req = store('readonly').get('data');
        req.onsuccess = () => ok(req.result || KumoAccounts.fresh());
        req.onerror = () => fail(req.error);
      });
      const migrated = KumoAccounts.migrate(state);
      const auth = action === 'login' || action === 'register';
      const recovery = action === 'reset-key';
      if (action === 'prelogin')
        return KumoAccounts.parameters(state, KumoAccounts.find(state, input.name), Array(16).fill(0));
      if (action === 'recovery-open') return KumoAccounts.openRecovery(state, input);
      const current = auth ? await KumoAccounts.authenticate(state, action, input) : who;
      if (current === null && !recovery) throw Error('Connexion requise.');
      if (!recovery) {
        KumoAccounts.allowed(state, current);
        if (action === 'auth-params') return KumoAccounts.parameters(state, current);
        if (!state.credentials[current].email && !['email-change', 'auth-upgrade'].includes(action)) {
          if (auth || (action === 'state' && !input?.op)) {
            who = current;
            return { who, needsEmail: true, account: KumoAccounts.privateInfo(state, current) };
          }
          throw Error('Adresse e-mail requise.');
        }
      }
      let key, revoked;
      if (action === 'password-change') await KumoAccounts.changePassword(state, current, input);
      if (action === 'auth-upgrade') await KumoAccounts.upgrade(state, current, input);
      if (action === 'password-change' || action === 'sessions-close')
        bus?.postMessage({ type: 'revoke', who: current });
      if (action === 'sessions-close') return { done: true };
      if (action === 'staff-read') return KumoAdminModel.read(state.state, current, input);
      if (action === 'vault-change') await KumoAccounts.changeVault(state, current, input);
      if (action === 'email-change') await KumoAccounts.changeEmail(state, current, input);
      if (action === 'recovery-key') key = await KumoAccounts.makeRecovery(state, current, input);
      if (recovery) revoked = await KumoAccounts.recover(state, input);
      if (action === 'state' && input?.op) KumoModel.apply(state.state, current, input.op);
      if (
        migrated ||
        [
          'register',
          'password-change',
          'auth-upgrade',
          'vault-change',
          'email-change',
          'recovery-key',
          'reset-key',
        ].includes(action) ||
        input?.op
      ) {
        await new Promise((ok, fail) => {
          const s = store('readwrite');
          s.transaction.oncomplete = ok;
          s.transaction.onabort = () => fail(Error('Enregistrement impossible.'));
          s.put(state, 'data');
        });
        if (recovery) {
          if (window.BroadcastChannel) {
            const revoke = new BroadcastChannel('kumo-v2');
            revoke.postMessage({ type: 'revoke', who: revoked });
            revoke.close();
          }
          return { changed: true };
        }
        if (input?.op?.type === 'moderate' && ['ban', 'kick'].includes(input.op.action))
          bus?.postMessage({ type: 'revoke', who: input.op.member });
        bus?.postMessage({ type: 'refresh', from: id });
      }
      who = current;
      const account = KumoAccounts.privateInfo(state, current);
      if (['email-change', 'password-change', 'recovery-key', 'auth-upgrade'].includes(action)) return { account, key };
      return { ...KumoModel.snapshot(state.state, who, new Set([who, ...presence.values()])), account };
    };
    return navigator.locks ? navigator.locks.request('kumo-v2-write', run) : run();
  }
  const presence = new Map();
  function openChannel() {
    if (bus || !window.BroadcastChannel) return;
    bus = new BroadcastChannel('kumo-v2');
    bus.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'revoke') {
        if (msg.who === who) receive({ type: 'signed-out' });
        return;
      }
      if (msg.type === 'online' || msg.type === 'offline') {
        if (msg.type === 'online') {
          if (!presence.has(msg.from)) bus.postMessage({ type: 'online', from: id, who });
          presence.set(msg.from, msg.who);
        } else presence.delete(msg.from);
        receive({ type: 'refresh', presence: true });
      } else receive(msg);
    };
    bus.postMessage({ type: 'online', from: id, who });
    window.addEventListener('pagehide', () => bus.postMessage({ type: 'offline', from: id, who }));
  }
  function options(input) {
    return {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Kumo-Version': currentRelease,
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify(input || {}),
    };
  }
  // Session perdue (redémarrage, longue veille) : l'appareil mémorisé en rouvre une.
  // Rend false s'il faut le mot de passe. Une panne réseau lève une erreur et n'efface rien.
  let renewing;
  function renew() {
    return (renewing ||= (async () => {
      const saved = device();
      if (!saved || desktop) return false;
      const res = await fetch('api/resume', {
        ...options({ device: saved }),
        signal: AbortSignal.timeout(25000),
      }).catch(() => {
        throw Error('Connexion au serveur impossible.');
      });
      if (res.status === 401) {
        if (device() === saved) device('');
        return false;
      }
      const answer = await res.json();
      if (answer.upgrade) KumoRelease.requireUpdate(answer.upgrade);
      if (!answer.token) throw Error(answer.error || 'Connexion au serveur impossible.');
      if (Voice.room) Voice.stop();
      token = answer.token;
      sessionStorage.setItem('kumo.token', token);
      id = answer.client;
      views.clear();
      return true;
    })().finally(() => {
      renewing = null;
    }));
  }
  async function request(action, input) {
    if (!desktop && !shared) return local(action, input);
    let response;
    const viewing = ['login', 'register', 'state'].includes(action);
    if (viewing) input = { ...input, have: views.tag };
    if (desktop) response = await desktop.request(action, input);
    else {
      const res = await fetch('api/' + action, {
        ...options(input),
        signal: AbortSignal.timeout(input?.op?.image || input?.op?.box ? 90000 : 25000),
      }).catch(() => {
        throw Error('Connexion au serveur impossible.');
      });
      if (res.status === 401 && token) {
        if (await renew()) return request(action, input);
        sessionStorage.removeItem('kumo.token');
        location.reload();
      }
      response = await res.json();
    }
    if (response.expired && data) receive({ type: 'signed-out' });
    if (response.upgrade) KumoRelease.requireUpdate(response.upgrade);
    if (response.error) throw Error(response.error);
    if (response.token) {
      token = response.token;
      sessionStorage.setItem('kumo.token', token);
    }
    if (response.client) id = response.client;
    if (action === 'login' || action === 'register') {
      device(response.device || (response.remembered ? '1' : ''));
      refused = !!desktop && input.remember === true && !response.remembered;
    }
    if (!viewing) return response.data;
    const next = views.accept(response.data);
    if (next || !response.data) return next;
    // Base inconnue : repartir d'une vue complète, sans rejouer l'opération.
    views.clear();
    return request('state');
  }
  // Une partie de fichier, en binaire. Une erreur « network » peut être retentée.
  async function part(file, offset, bytes, signal) {
    const lost = () => Object.assign(Error('Connexion au serveur impossible.'), { network: true });
    let response;
    if (desktop) {
      response = await desktop.part(file, offset, bytes);
      if (response.error?.startsWith('Connexion au serveur impossible')) throw lost();
    } else {
      const res = await fetch('api/file-part', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Kumo-Version': currentRelease,
          'X-Kumo-File': file,
          'X-Kumo-Offset': String(offset),
          Authorization: 'Bearer ' + token,
        },
        body: bytes,
        signal: AbortSignal.any([AbortSignal.timeout(180000), ...(signal ? [signal] : [])]),
      }).catch(() => {
        throw lost();
      });
      response = await res.json().catch(() => {
        throw lost();
      });
    }
    if (response.error) throw Error(response.error);
    return response.data;
  }
  let retries = 0,
    retryTimer;
  async function subscribe() {
    clearTimeout(retryTimer);
    stream?.abort();
    const abort = new AbortController();
    stream = abort;
    // Le serveur envoie un battement toutes les 20 s. Un silence prolongé signale
    // une coupure que le navigateur n'a pas vue (veille, changement de réseau).
    let watchdog;
    const alive = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (stream === abort) subscribe();
      }, 50000);
    };
    alive();
    try {
      const res = await fetch('api/events', { ...options(), signal: abort.signal });
      if (res.status === 401) {
        if (await renew()) {
          subscribe();
          receive({ type: 'refresh', presence: true });
          return;
        }
        sessionStorage.removeItem('kumo.token');
        return location.reload();
      }
      if (res.status === 426) {
        KumoRelease.requireUpdate((await res.json()).upgrade);
        return;
      }
      if (!res.ok) throw Error();
      const reader = res.body.getReader(),
        decoder = new TextDecoder();
      let part = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        alive();
        if (retries > 1) receive({ type: 'reconnected' });
        retries = 0;
        part += decoder.decode(value, { stream: true });
        const lines = part.split('\n');
        part = lines.pop();
        for (const line of lines) if (line) receive(JSON.parse(line));
      }
    } catch {}
    clearTimeout(watchdog);
    if (!abort.signal.aborted && token) {
      // Une brève coupure reste invisible. L'alerte attend l'échec du premier essai.
      if (++retries === 2) receive({ type: 'disconnected' });
      const delay = retries === 1 ? 250 : Math.min(15000, 500 * 2 ** (retries - 1));
      retryTimer = setTimeout(
        () => {
          if (token) subscribe();
        },
        delay * (0.7 + Math.random() * 0.6),
      );
    }
  }
  if (shared)
    window.addEventListener('online', () => {
      if (token && retries) subscribe();
    });
  async function login(action, input) {
    const data = await request(action, input);
    who = data.who;
    if (shared) subscribe();
    else if (!desktop) openChannel();
    return data.needsEmail ? data : cryptoDM.open(data);
  }
  async function resume() {
    if (shared) token = sessionStorage.getItem('kumo.token') || '';
    unreachable = false;
    try {
      if (!token && !desktop && !(shared && (await renew()))) return null;
      return await login('state');
    } catch (error) {
      unreachable = !!device() && /^Connexion au serveur impossible/.test(error.message);
      return null;
    }
  }
  async function logout() {
    stream?.abort();
    try {
      if (desktop || shared) await request('logout');
    } catch (error) {
      // Le processus principal a déjà oublié le jeton : quitter reste possible hors ligne.
      if (!desktop) throw error;
    }
    clearTimeout(retryTimer);
    device('');
    views.clear();
    cryptoDM.lock();
    await KumoCompte.forget();
    who = null;
    token = '';
    sessionStorage.removeItem('kumo.token');
  }
  function signal(msg) {
    if (desktop || shared) request('signal', msg).catch(() => {});
    else bus?.postMessage({ ...msg, from: id });
  }
  return {
    get id() {
      return id;
    },
    uuid,
    shared,
    online,
    desktop,
    // Un lien de partage local est temporaire : la case n'y est pas proposée.
    canRemember: !!desktop || document.documentElement.hasAttribute('data-remember'),
    get remembered() {
      return !!device();
    },
    get refused() {
      return refused;
    },
    get unreachable() {
      return unreachable;
    },
    signal,
    login,
    logout,
    resume,
    account: request,
    part,
    on: (fn) => listeners.add(fn),
    state: async (_, op, nonce) =>
      cryptoDM.open(await request('state', { op: await cryptoDM.seal(op), nonce })),
  };
})();
